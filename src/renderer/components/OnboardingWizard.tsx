import React, { useState } from 'react'
import type { Thema, ZielEntry, FullWidgetConfig, ParseResult } from '../../shared/types'
import { localToday } from '../lib/date'

interface OnboardingWizardProps {
  themen: Thema[]
  config: FullWidgetConfig
  dataPaths: { dataDir: string; todosPath: string } | null
  // Persist config (with onboarded:true) and close.
  onComplete: (cfg: FullWidgetConfig) => void
  // Skip/close without completing the remaining steps, but still mark onboarded.
  onClose: () => void
  // Push a fresh ParseResult up when themen/tasks were created mid-wizard.
  onDataUpdate: (d: ParseResult) => void
  // Same speaking-error wrapper the shell uses, so wizard failures surface too.
  safeApi: <T,>(fn: () => Promise<T>, label: string) => Promise<T | undefined>
}

const TODAY = localToday()

function generateId(): string {
  return 'custom-' + Math.random().toString(36).slice(2, 9)
}

// Extract the first JSON array from a free-form Claude reply (it may wrap the
// array in prose or a ```json fence). Returns [] if nothing parseable is found.
function extractZieleFromReply(reply: string): { name: string; weight: number; notes: string }[] {
  const start = reply.indexOf('[')
  const end = reply.lastIndexOf(']')
  if (start === -1 || end === -1 || end <= start) return []
  try {
    const arr = JSON.parse(reply.slice(start, end + 1))
    if (!Array.isArray(arr)) return []
    return arr
      .filter((e): e is Record<string, unknown> => !!e && typeof e === 'object')
      .map(e => ({
        name: typeof e.name === 'string' ? e.name : '',
        weight: typeof e.weight === 'number' ? e.weight : Number(e.weight) || 0,
        notes: typeof e.notes === 'string' ? e.notes : '',
      }))
      .filter(z => z.name.trim().length > 0)
  } catch {
    return []
  }
}

type StepId = 'welcome' | 'themen' | 'ziele' | 'tasks' | 'calendar' | 'features'
const STEPS: StepId[] = ['welcome', 'themen', 'ziele', 'tasks', 'calendar', 'features']

interface FeatureInfo {
  icon: string
  title: string
  desc: string
  req: string  // "Voraussetzung" line — empty string means none
}

const FEATURES: FeatureInfo[] = [
  { icon: '✓', title: 'Aufgaben & Abhaken', req: '',
    desc: 'Heutige Aufgaben, Fälligkeiten und Overdue auf einen Blick. Abhaken schreibt sofort in todos.md; erledigte Heute-Aufgaben wandern in ihre Projekt-Sektion.' },
  { icon: '⏱', title: 'Zeiterfassung pro Thema', req: '',
    desc: 'Stoppuhr je Thema (nur ein Timer aktiv). Gebuchte Zeit steht als Hinweis an der Themen-Überschrift; Reset per ↺.' },
  { icon: '📅', title: 'Kalender-Blocker (Outlook)', req: 'MS_CLIENT_ID und MS_TENANT_ID in der .env im Datenordner — am einfachsten über den Assistenten im Schritt „Kalender-Blocker". Ohne bleibt die Zeiterfassung nutzbar, nur der Outlook-Termin entfällt.',
    desc: 'Der 📅-Button legt aus der gebuchten Zeit einen Outlook-Termin an (Anmeldung per Device Flow beim ersten Klick).' },
  { icon: '🗓', title: 'Arbeitszeit-Tracker', req: '',
    desc: 'Arbeitstag-Timer im Streifen unter dem Header. Start/Stopp per Button oder Doppel-Leertaste (space space). Wochensaldo & Überstunden inklusive.' },
  { icon: '📓', title: 'Journal (zielbasiert)', req: 'claude CLI muss im PATH sein (claude --version). Fehlt sie, schreibt das Journal nur die Achievements ohne Ziel-Zuordnung.',
    desc: 'journal today / yesterday / YYYY-MM-DD ordnet erledigte Aufgaben deinen Zielen zu und schreibt einen Journal-Eintrag.' },
  { icon: '⌨', title: 'Shortcuts', req: '',
    desc: 'Ctrl+K fokussiert den Chat, Ctrl+N öffnet Quick-Add, Doppel-Leertaste startet/stoppt die Arbeitszeit.' },
]

const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  themen, config, dataPaths, onComplete, onClose, onDataUpdate, safeApi,
}) => {
  const [stepIdx, setStepIdx] = useState(0)
  const step = STEPS[stepIdx]

  // Step 2: themen created so far (live from ParseResult so numbering/sections match).
  const [localThemen, setLocalThemen] = useState<Thema[]>(themen)
  const [newThema, setNewThema] = useState('')

  // Step 3: goals collected locally, persisted only on finish.
  const [ziele, setZiele] = useState<ZielEntry[]>(config.ziele ?? [])
  const [aiText, setAiText] = useState('')
  const [aiBusy, setAiBusy] = useState(false)
  const [aiNote, setAiNote] = useState('')

  // Step 4: initial tasks (text + optional thema section + optional due).
  const [taskRows, setTaskRows] = useState<{ text: string; section: string; due: string }[]>([
    { text: '', section: '', due: '' },
  ])
  const [tasksBusy, setTasksBusy] = useState(false)

  // Step 5: calendar / Azure app setup (all optional).
  const [msClientId, setMsClientId] = useState('')
  const [msTenantId, setMsTenantId] = useState('')
  const [azureChat, setAzureChat] = useState<{ role: 'user' | 'ai'; text: string }[]>([])
  const [azureInput, setAzureInput] = useState('')
  const [azureBusy, setAzureBusy] = useState(false)
  const [envNote, setEnvNote] = useState('')

  const goNext = () => setStepIdx(i => Math.min(i + 1, STEPS.length - 1))
  const goBack = () => setStepIdx(i => Math.max(i - 1, 0))

  const finish = () => onComplete({ ...config, ziele, onboarded: true })

  // ── Step 2: Themen ──
  const addThema = async () => {
    const name = newThema.trim()
    if (!name) return
    // Thema and its task section share the same name (same as SettingsPanel).
    const result = await safeApi(() => window.api.addThema(name, name), 'Thema anlegen')
    if (result) {
      onDataUpdate(result)
      setLocalThemen(result.themen)
      setNewThema('')
    }
  }

  // ── Step 3: Ziele ──
  const addManualZiel = () => setZiele(prev => [...prev, {
    id: generateId(), system: 'Custom', name: '', weight: 0, linkedThemen: [], notes: '',
  }])
  const changeZiel = (id: string, patch: Partial<ZielEntry>) =>
    setZiele(prev => prev.map(z => z.id === id ? { ...z, ...patch } : z))
  const deleteZiel = (id: string) => setZiele(prev => prev.filter(z => z.id !== id))
  const toggleZielThema = (id: string, thema: string) =>
    setZiele(prev => prev.map(z => z.id === id
      ? { ...z, linkedThemen: z.linkedThemen.includes(thema)
          ? z.linkedThemen.filter(t => t !== thema)
          : [...z.linkedThemen, thema] }
      : z))

  const generateZieleFromText = async () => {
    const text = aiText.trim()
    if (!text) return
    setAiBusy(true)
    setAiNote('')
    const prompt =
      'Extrahiere aus der folgenden Beschreibung eine Liste von Arbeitszielen. ' +
      'Antworte AUSSCHLIESSLICH mit einem JSON-Array, ohne weiteren Text, im Format ' +
      '[{"name": "...", "weight": <Zahl 0-100>, "notes": "..."}]. ' +
      'weight ist die prozentuale Gewichtung (0 wenn unbekannt), notes eine kurze Erläuterung.\n\n' +
      'Beschreibung:\n' + text
    const res = await safeApi(() => window.api.sendClaude(prompt), 'Ziele aus Text erzeugen')
    setAiBusy(false)
    if (!res) return  // safeApi already surfaced the error strip
    const parsed = extractZieleFromReply(res.message)
    if (parsed.length === 0) {
      setAiNote('Konnte keine Ziele aus der Antwort lesen — bitte manuell anlegen.')
      return
    }
    setZiele(prev => [
      ...prev,
      ...parsed.map(p => ({
        id: generateId(), system: 'Custom' as const, name: p.name,
        weight: p.weight, linkedThemen: [], notes: p.notes,
      })),
    ])
    setAiText('')
    setAiNote(`${parsed.length} Ziel(e) übernommen — du kannst sie unten anpassen.`)
  }

  // ── Step 4: Tasks ──
  const changeTaskRow = (i: number, patch: Partial<{ text: string; section: string; due: string }>) =>
    setTaskRows(prev => prev.map((r, idx) => idx === i ? { ...r, ...patch } : r))
  const addTaskRow = () => setTaskRows(prev => [...prev, { text: '', section: '', due: '' }])
  const removeTaskRow = (i: number) =>
    setTaskRows(prev => prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev)

  const submitTasks = async () => {
    const rows = taskRows.filter(r => r.text.trim())
    if (rows.length === 0) { goNext(); return }
    setTasksBusy(true)
    // Sequential so section auto-creation and numbering stay consistent.
    let result: ParseResult | undefined
    for (const r of rows) {
      result = await safeApi(() => window.api.addTask({
        text: r.text.trim(),
        section: r.section || undefined,
        dueDate: r.due || undefined,
      }), 'Aufgabe anlegen')
    }
    setTasksBusy(false)
    if (result) onDataUpdate(result)
    goNext()
  }

  // ── Step 5: Calendar / Azure ──
  const askAzure = async () => {
    const q = azureInput.trim()
    if (!q || azureBusy) return
    setAzureBusy(true)
    setAzureChat(prev => [...prev, { role: 'user', text: q }])
    setAzureInput('')
    const prompt =
      'Du hilfst einem Nutzer, eine eigene Azure App Registration einzurichten, damit ein ' +
      'Desktop-Widget über Microsoft Graph Outlook-Kalendertermine anlegen kann. ' +
      'Rahmenbedingungen: Delegated Scope Calendars.ReadWrite, Authentifizierung per ' +
      'OAuth Device Code Flow (also unter „Authentication" muss „Allow public client flows" ' +
      'aktiviert sein), kein Client-Secret nötig. Am Ende braucht der Nutzer die ' +
      '„Application (client) ID" und die „Directory (tenant) ID" von der Übersichtsseite. ' +
      'Antworte knapp, schrittweise und auf Deutsch.\n\nFrage des Nutzers:\n' + q
    const res = await safeApi(() => window.api.sendClaude(prompt), 'Azure-Hilfe')
    setAzureBusy(false)
    if (res) setAzureChat(prev => [...prev, { role: 'ai', text: res.message ?? '' }])
  }

  const saveEnv = async () => {
    const client = msClientId.trim()
    if (!client) { setEnvNote('Bitte zuerst die Client-ID eintragen.'); return }
    const tenant = msTenantId.trim()
    const values: Record<string, string> = { MS_CLIENT_ID: client }
    if (tenant) values.MS_TENANT_ID = tenant
    const res = await safeApi(() => window.api.writeEnv(values), '.env speichern')
    if (!res) return  // safeApi surfaced the failure
    if (res.ok) {
      const where = dataPaths ? `${dataPaths.dataDir}\\.env` : '.env'
      setEnvNote(`Gespeichert in ${where} — nach einem Neustart des Widgets aktiv.`)
    } else {
      setEnvNote(`Fehler beim Speichern: ${res.error ?? 'unbekannt'}`)
    }
  }

  return (
    <div className="sp-overlay">
      <div className="sp-panel">
        <div className="sp-panel-header">
          <span className="sp-panel-title">🚀 Einrichtung</span>
          <button className="sp-close-btn" onClick={onClose} type="button" title="Überspringen">✕</button>
        </div>

        {/* Progress dots */}
        <div className="ob-steps">
          {STEPS.map((s, i) => (
            <span key={s} className={`ob-step-dot${i === stepIdx ? ' ob-step-dot--active' : ''}${i < stepIdx ? ' ob-step-dot--done' : ''}`} />
          ))}
        </div>

        <div className="sp-tab-content">
          <div className="ob-step-body">

            {step === 'welcome' && (
              <>
                <div className="ob-h">Willkommen 👋</div>
                <p className="ob-p">
                  Dieses Widget liest und schreibt eine <code>todos.md</code> als einzige
                  Datenquelle und zeigt heutige Aufgaben, Fälligkeiten, Themen mit
                  Zeiterfassung und einen Arbeitszeit-Tracker.
                </p>
                <p className="ob-p">
                  In wenigen Schritten legen wir deine <strong>Themen</strong>, deine
                  <strong> Ziele</strong> und ein paar <strong>erste Aufgaben</strong> an.
                  Am Ende gibt es eine kurze Feature-Tour. Du kannst jeden Schritt
                  überspringen.
                </p>
                {dataPaths && (
                  <p className="ob-p ob-muted">Datenordner: <code>{dataPaths.dataDir}</code></p>
                )}
              </>
            )}

            {step === 'themen' && (
              <>
                <div className="ob-h">Themen / Projekte</div>
                <p className="ob-p">
                  Ein Thema wird zu einer Sektion in deiner <code>todos.md</code>. Aufgaben
                  lassen sich einem Thema zuordnen und im Themen-Panel gruppieren.
                </p>
                <div className="ob-add-row">
                  <input className="sp-input sp-input--full" placeholder="Thema-Name (z.B. Projekt Alpha)"
                    value={newThema} autoFocus
                    onChange={e => setNewThema(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') addThema() }} />
                  <button type="button" className="sp-btn sp-btn--add" onClick={addThema}>+ Anlegen</button>
                </div>
                {localThemen.length === 0
                  ? <div className="ob-muted">Noch keine Themen — überspringbar.</div>
                  : (
                    <ul className="ob-list">
                      {localThemen.map(t => <li key={t.thema}>{t.thema}</li>)}
                    </ul>
                  )}
              </>
            )}

            {step === 'ziele' && (
              <>
                <div className="ob-h">Ziele</div>
                <p className="ob-p">
                  Ziele mit Gewichtung dienen dem zielbasierten Journaling — jede erledigte
                  Aufgabe wird beim <code>journal</code>-Befehl einem Ziel zugeordnet.
                </p>

                <div className="ob-ai-box">
                  <label className="sp-label">Aus Text erzeugen (optional, nutzt Claude)</label>
                  <textarea className="sp-textarea" rows={3} value={aiText}
                    onChange={e => setAiText(e.target.value)}
                    placeholder="Beschreibe deine Ziele in eigenen Worten…" />
                  <button type="button" className="sp-btn sp-btn--ghost" disabled={aiBusy || !aiText.trim()}
                    onClick={generateZieleFromText}>
                    {aiBusy ? 'Erzeuge…' : 'Aus Text erzeugen'}
                  </button>
                  {aiNote && <div className="ob-muted" style={{ marginTop: 6 }}>{aiNote}</div>}
                </div>

                {ziele.length === 0
                  ? <div className="ob-muted">Noch keine Ziele — überspringbar.</div>
                  : ziele.map(z => (
                    <div key={z.id} className="ob-ziel-card">
                      <div className="ob-add-row">
                        <input className="sp-input sp-input--full" placeholder="Ziel-Name"
                          value={z.name} onChange={e => changeZiel(z.id, { name: e.target.value })} />
                        <input className="sp-input sp-input--small" type="number" min={0} max={100}
                          value={z.weight} title="Gewichtung %"
                          onChange={e => changeZiel(z.id, { weight: Number(e.target.value) })} />
                        <span className="sp-unit">%</span>
                        <button type="button" className="sp-ziel-delete" title="Löschen"
                          onClick={() => deleteZiel(z.id)}>✕</button>
                      </div>
                      {localThemen.length > 0 && (
                        <div className="sp-themen-checks">
                          {localThemen.map(t => (
                            <label key={t.thema} className="sp-check-label">
                              <input type="checkbox" checked={z.linkedThemen.includes(t.thema)}
                                onChange={() => toggleZielThema(z.id, t.thema)} />
                              {t.thema}
                            </label>
                          ))}
                        </div>
                      )}
                      <textarea className="sp-textarea" rows={2} value={z.notes}
                        onChange={e => changeZiel(z.id, { notes: e.target.value })}
                        placeholder="Notizen (optional)…" />
                    </div>
                  ))}
                <button type="button" className="sp-btn sp-btn--add" style={{ marginTop: 8 }}
                  onClick={addManualZiel}>+ Ziel manuell hinzufügen</button>
              </>
            )}

            {step === 'tasks' && (
              <>
                <div className="ob-h">Erste Aufgaben</div>
                <p className="ob-p">Lege ein paar Aufgaben an — optional mit Thema und Fälligkeit.</p>
                {taskRows.map((r, i) => (
                  <div key={i} className="ob-task-row">
                    <input className="sp-input sp-input--full" placeholder="Was muss getan werden?"
                      value={r.text} onChange={e => changeTaskRow(i, { text: e.target.value })} />
                    <select className="quickadd-select" value={r.section}
                      onChange={e => changeTaskRow(i, { section: e.target.value })}>
                      <option value="">— (kein Thema)</option>
                      {localThemen.map(t => <option key={t.thema} value={t.projekt}>{t.thema}</option>)}
                    </select>
                    <div className="quickadd-due-row">
                      <input className="sp-input" type="date" value={r.due}
                        onChange={e => changeTaskRow(i, { due: e.target.value })} />
                      <button type="button" className={`due-today-btn ${r.due === TODAY ? 'active' : ''}`}
                        onClick={() => changeTaskRow(i, { due: r.due === TODAY ? '' : TODAY })}>Heute</button>
                    </div>
                    {taskRows.length > 1 && (
                      <button type="button" className="quickadd-remove-task" title="Entfernen"
                        onClick={() => removeTaskRow(i)}>✕</button>
                    )}
                  </div>
                ))}
                <button type="button" className="sp-btn sp-btn--add" onClick={addTaskRow}>+ weitere Aufgabe</button>
              </>
            )}

            {step === 'calendar' && (
              <>
                <div className="ob-h">Kalender-Blocker (optional)</div>
                <p className="ob-p">
                  Der Kalender-Blocker legt aus deiner erfassten Themen-Zeit einen
                  Outlook-Termin an. Microsoft Graph verlangt dafür eine <strong>eigene
                  Azure App Registration</strong> — du brauchst daraus die
                  <strong> Client-ID</strong> und die <strong>Tenant-ID</strong>. Ohne das
                  bleibt alles andere (inkl. der Themen-Zeiterfassung) voll nutzbar; nur der
                  automatische Termin entfällt.
                </p>

                <div className="ob-azure-chat">
                  <label className="sp-label">Assistent: durch die Azure-Einrichtung führen (nutzt Claude)</label>
                  {azureChat.length > 0 && (
                    <div className="ob-azure-log">
                      {azureChat.map((m, i) => (
                        <div key={i} className={`ob-azure-msg ob-azure-msg--${m.role}`}>{m.text}</div>
                      ))}
                    </div>
                  )}
                  <div className="ob-add-row">
                    <input className="sp-input sp-input--full"
                      placeholder='z.B. "Wie lege ich die App an?" oder "Wo finde ich die Tenant-ID?"'
                      value={azureInput}
                      onChange={e => setAzureInput(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') askAzure() }} />
                    <button type="button" className="sp-btn sp-btn--ghost" disabled={azureBusy || !azureInput.trim()}
                      onClick={askAzure}>{azureBusy ? 'Frage…' : 'Fragen'}</button>
                  </div>
                </div>

                <div className="ob-add-row" style={{ marginTop: 10 }}>
                  <input className="sp-input sp-input--full" placeholder="Application (client) ID"
                    value={msClientId} onChange={e => setMsClientId(e.target.value)} />
                </div>
                <div className="ob-add-row">
                  <input className="sp-input sp-input--full" placeholder="Directory (tenant) ID — leer = common"
                    value={msTenantId} onChange={e => setMsTenantId(e.target.value)} />
                  <button type="button" className="sp-btn sp-btn--add" onClick={saveEnv}>In .env speichern</button>
                </div>
                {envNote && <div className="ob-muted" style={{ marginTop: 6 }}>{envNote}</div>}
                {dataPaths && (
                  <p className="ob-p ob-muted">Die <code>.env</code> liegt im Datenordner: <code>{dataPaths.dataDir}</code></p>
                )}
              </>
            )}

            {step === 'features' && (
              <>
                <div className="ob-h">Was das Widget kann</div>
                {FEATURES.map(f => (
                  <div key={f.title} className="ob-feature-card">
                    <div className="ob-feature-title">{f.icon} {f.title}</div>
                    <div className="ob-feature-desc">{f.desc}</div>
                    <div className={`ob-feature-req${f.req ? '' : ' ob-feature-req--none'}`}>
                      Voraussetzung: {f.req || 'keine'}
                    </div>
                  </div>
                ))}
                {dataPaths && (
                  <p className="ob-p ob-muted">
                    Deine <code>.env</code> (für den Kalender-Blocker) gehört in den Datenordner:<br />
                    <code>{dataPaths.dataDir}</code>
                  </p>
                )}
              </>
            )}

          </div>
        </div>

        <div className="sp-footer">
          <button type="button" className="sp-btn sp-btn--ghost ob-skip" onClick={onClose}>
            Überspringen
          </button>
          {stepIdx > 0 && (
            <button type="button" className="sp-btn sp-btn--ghost" onClick={goBack}>Zurück</button>
          )}
          {step === 'tasks' ? (
            <button type="button" className="sp-btn sp-btn--primary" disabled={tasksBusy} onClick={submitTasks}>
              {tasksBusy ? 'Speichere…' : 'Weiter'}
            </button>
          ) : step === 'features' ? (
            <button type="button" className="sp-btn sp-btn--primary" onClick={finish}>Fertig</button>
          ) : (
            <button type="button" className="sp-btn sp-btn--primary" onClick={goNext}>Weiter</button>
          )}
        </div>
      </div>
    </div>
  )
}

export default OnboardingWizard

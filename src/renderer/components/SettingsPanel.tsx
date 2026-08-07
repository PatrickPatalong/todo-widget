import React, { useState, useCallback } from 'react'
import type { Thema, ThemaConfig, ZielEntry, FullWidgetConfig, ParseResult } from '../../shared/types'

interface RawExcelRow { [key: string]: unknown }
interface RowAssignment { name: string; system: 'Performance' | 'T2' | 'Custom' | 'Skip'; weight: number; notes: string }

interface SettingsPanelProps {
  themen: Thema[]
  config: FullWidgetConfig
  onSave: (cfg: FullWidgetConfig) => void
  onClose: () => void
  onThemenUpdate: (newData: ParseResult) => void
}

const DEFAULT_PERF_ZIELE: ZielEntry[] = [
  { id: 'perf-1', system: 'Performance', name: 'G1: Drive SAP Services Portfolio', weight: 50, linkedThemen: [], notes: '' },
  { id: 'perf-2', system: 'Performance', name: 'G2: Drive Innovation Adoption',    weight: 15, linkedThemen: [], notes: '' },
  { id: 'perf-3', system: 'Performance', name: 'G3: Learning & Knowledge Sharing', weight: 35, linkedThemen: [], notes: '' },
]

const DEFAULT_T2_ZIELE: ZielEntry[] = [
  { id: 't2-1',  system: 'T2', name: 'Teilprojekt-Ergebnisverantwortung übernehmen',     weight: 0, linkedThemen: [], notes: '' },
  { id: 't2-2',  system: 'T2', name: 'Eigenständig ohne ständige Rücksprachen arbeiten', weight: 0, linkedThemen: [], notes: '' },
  { id: 't2-3',  system: 'T2', name: 'Regelmäßige Projektstatusupdates liefern',         weight: 0, linkedThemen: [], notes: '' },
  { id: 't2-4',  system: 'T2', name: 'Kundenanforderung in Lösungsansatz übersetzen',    weight: 0, linkedThemen: [], notes: '' },
  { id: 't2-5',  system: 'T2', name: 'Prozessverbesserung vorschlagen und umsetzen',     weight: 0, linkedThemen: [], notes: '' },
  { id: 't2-6',  system: 'T2', name: 'Kollaborative Beziehungen aufbauen',               weight: 0, linkedThemen: [], notes: '' },
  { id: 't2-7',  system: 'T2', name: 'Konstruktives Feedback kommunizieren und annehmen',weight: 0, linkedThemen: [], notes: '' },
  { id: 't2-8',  system: 'T2', name: 'Kundenseitiges Element eigenständig liefern',      weight: 0, linkedThemen: [], notes: '' },
  { id: 't2-9',  system: 'T2', name: 'Tool-Kompetenz vertiefen (MANDI, FELIPE, BTM)',   weight: 0, linkedThemen: [], notes: '' },
  { id: 't2-10', system: 'T2', name: 'Branchen-/Technologietrends zeigen',               weight: 0, linkedThemen: [], notes: '' },
  { id: 't2-11', system: 'T2', name: 'AI-/Procurement-AI-Lernpfade + BTM nutzen',        weight: 0, linkedThemen: [], notes: '' },
  { id: 't2-12', system: 'T2', name: 'Zertifizierung aufrechterhalten',                  weight: 0, linkedThemen: [], notes: '' },
  { id: 't2-13', system: 'T2', name: 'Interne Knowledge-Sharing-Session halten',         weight: 0, linkedThemen: [], notes: '' },
  { id: 't2-14', system: 'T2', name: 'Angrenzendes Themengebiet erlernen',               weight: 0, linkedThemen: [], notes: '' },
  { id: 't2-15', system: 'T2', name: 'Onboarding-/interne Dokumentation verbessern',     weight: 0, linkedThemen: [], notes: '' },
]

const ACCENT_SWATCHES = ['#5599FF', '#FF6B6B', '#4ECDC4', '#7B68EE', '#66BB6A', '#FFD93D', '#FF4444']

function generateId(): string {
  return 'custom-' + Math.random().toString(36).slice(2, 9)
}

function mergeZiele(stored: ZielEntry[]): ZielEntry[] {
  const allDefaults = [...DEFAULT_PERF_ZIELE, ...DEFAULT_T2_ZIELE]
  const result = allDefaults.map(def => {
    const found = stored.find(z => z.id === def.id)
    return found ? { ...def, ...found } : { ...def }
  })
  const custom = stored.filter(z => z.system === 'Custom')
  return [...result, ...custom]
}

// ---- ZielCard ----

interface ZielCardProps {
  ziel: ZielEntry
  themen: Thema[]
  onChange: (updated: ZielEntry) => void
  onDelete?: () => void
}

function ZielCard({ ziel, themen, onChange, onDelete }: ZielCardProps) {
  const [expanded, setExpanded] = useState(false)

  const badgeClass = ziel.system === 'Performance' ? 'sp-badge sp-badge--perf'
    : ziel.system === 'T2' ? 'sp-badge sp-badge--t2'
    : 'sp-badge sp-badge--custom'
  const badgeLabel = ziel.system === 'Performance' ? 'PERF' : ziel.system === 'T2' ? 'T2' : 'EIGENE'

  const toggleThema = (themaName: string) => {
    const linked = ziel.linkedThemen.includes(themaName)
      ? ziel.linkedThemen.filter(t => t !== themaName)
      : [...ziel.linkedThemen, themaName]
    onChange({ ...ziel, linkedThemen: linked })
  }

  return (
    <div className="sp-ziel-card">
      <button className="sp-ziel-header" onClick={() => setExpanded(e => !e)} type="button">
        <span className={badgeClass}>{badgeLabel}</span>
        <span className="sp-ziel-name">{ziel.name}</span>
        <span className="sp-ziel-chevron">{expanded ? '▲' : '▼'}</span>
        {onDelete && (
          <button className="sp-ziel-delete" onClick={e => { e.stopPropagation(); onDelete() }} type="button" title="Löschen">✕</button>
        )}
      </button>
      {expanded && (
        <div className="sp-ziel-body">
          {ziel.system === 'Performance' && (
            <div className="sp-ziel-row">
              <label className="sp-label">Gewichtung</label>
              <input className="sp-input sp-input--small" type="number" min={0} max={100}
                value={ziel.weight} onChange={e => onChange({ ...ziel, weight: Number(e.target.value) })} />
              <span className="sp-unit">%</span>
            </div>
          )}
          {ziel.system === 'Custom' && (
            <div className="sp-ziel-row">
              <label className="sp-label">Name</label>
              <input className="sp-input sp-input--full" type="text"
                value={ziel.name} onChange={e => onChange({ ...ziel, name: e.target.value })} />
            </div>
          )}
          {themen.length > 0 && (
            <div className="sp-ziel-section">
              <span className="sp-label">Verknüpfte Themen</span>
              <div className="sp-themen-checks">
                {themen.map(t => (
                  <label key={t.thema} className="sp-check-label">
                    <input type="checkbox"
                      checked={ziel.linkedThemen.includes(t.thema)}
                      onChange={() => toggleThema(t.thema)} />
                    {t.thema}
                  </label>
                ))}
              </div>
            </div>
          )}
          <div className="sp-ziel-section">
            <label className="sp-label">Notizen</label>
            <textarea className="sp-textarea" rows={3} value={ziel.notes}
              onChange={e => onChange({ ...ziel, notes: e.target.value })}
              placeholder="Eigene Notizen..." />
          </div>
        </div>
      )}
    </div>
  )
}

function ZielSection({ title, headerClass, ziele, themen, onChangeZiel, onDeleteZiel }: {
  title: string; headerClass: string; ziele: ZielEntry[]; themen: Thema[]
  onChangeZiel: (z: ZielEntry) => void; onDeleteZiel?: (id: string) => void
}) {
  return (
    <div className="sp-ziel-section-group">
      <div className={`sp-section-header ${headerClass}`}>{title}</div>
      {ziele.map(z => (
        <ZielCard key={z.id} ziel={z} themen={themen} onChange={onChangeZiel}
          onDelete={onDeleteZiel ? () => onDeleteZiel(z.id) : undefined} />
      ))}
    </div>
  )
}

// ---- ExcelImportModal ----

interface ExcelImportModalProps {
  themen: Thema[]
  onImport: (entries: ZielEntry[]) => void
  onClose: () => void
}

function ExcelImportModal({ onImport, onClose }: ExcelImportModalProps) {
  type Step = 'idle' | 'loading' | 'sorting'
  const [step, setStep] = useState<Step>('idle')
  const [assignments, setAssignments] = useState<RowAssignment[]>([])
  const [error, setError] = useState('')

  // Column name mapping helper
  function findCol(row: RawExcelRow, candidates: string[]): string {
    for (const key of Object.keys(row)) {
      if (candidates.some(c => key.toLowerCase().includes(c.toLowerCase()))) {
        return String(row[key] ?? '')
      }
    }
    return ''
  }

  function detectSystem(raw: string): RowAssignment['system'] {
    if (/performance/i.test(raw)) return 'Performance'
    if (/t2/i.test(raw)) return 'T2'
    if (/custom|eigen/i.test(raw)) return 'Custom'
    return 'Skip'
  }

  async function handlePickFile() {
    setError('')
    setStep('loading')
    const filePath = await (window as any).api.openFileDialog([
      { name: 'Excel / CSV', extensions: ['xlsx', 'xls', 'csv'] }
    ])
    if (!filePath) { setStep('idle'); return }
    const result = await (window as any).api.parseExcel(filePath)
    if (!result.ok || !result.rows) {
      setError(result.error ?? 'Fehler beim Lesen der Datei.')
      setStep('idle')
      return
    }
    const mapped: RowAssignment[] = result.rows.map((row: unknown) => {
      const rawRow = row as RawExcelRow
      const name   = findCol(rawRow, ['name','bezeichnung','ziel','titel'])
      const sysRaw = findCol(rawRow, ['system','typ','kategorie','art'])
      const wRaw   = findCol(rawRow, ['gewicht','gewichtung','weight'])
      const notes  = findCol(rawRow, ['notiz','notes','anmerkung','beschreibung'])
      return {
        name:   name || '(leer)',
        system: detectSystem(sysRaw),
        weight: parseFloat(wRaw) || 0,
        notes,
      }
    })
    setAssignments(mapped)
    setStep('sorting')
  }

  async function handleDownloadTemplate() {
    const savePath = await (window as any).api.saveFileDialog('Ziele-Import-Vorlage.xlsx', [
      { name: 'Excel', extensions: ['xlsx'] }
    ])
    if (!savePath) return
    const result = await (window as any).api.parseExcel('__generate_template__:' + savePath)
    if (result && !result.ok && result.error) setError(result.error)
  }

  function handleImport() {
    const entries: ZielEntry[] = assignments
      .filter(a => a.system !== 'Skip')
      .map(a => ({
        id: 'excel-' + Math.random().toString(36).slice(2, 9),
        system: a.system as 'Performance' | 'T2' | 'Custom',
        name: a.name,
        weight: a.weight,
        linkedThemen: [],
        notes: a.notes,
      }))
    onImport(entries)
  }

  function updateRow(idx: number, patch: Partial<RowAssignment>) {
    setAssignments(prev => prev.map((r, i) => i === idx ? { ...r, ...patch } : r))
  }

  return (
    <div className="sp-excel-overlay">
      <div className="sp-excel-modal">
        <div className="sp-excel-header">
          <span className="sp-excel-title">
            {step === 'idle' || step === 'loading' ? 'Ziele aus Excel importieren' : 'Zeilen sortieren'}
          </span>
          <button className="sp-close-btn" onClick={onClose} type="button">✕</button>
        </div>
        <div className="sp-excel-body">
          {error && <div className="sp-excel-error">{error}</div>}

          {(step === 'idle' || step === 'loading') && (
            <>
              <p className="sp-excel-info">
                Lade eine Excel- oder CSV-Datei. Die erste Zeile muss Spaltenköpfe enthalten.<br />
                Erkannte Spalten: <strong>Name</strong>, <strong>System</strong> (Performance / T2 / Custom),
                <strong> Gewichtung</strong>, <strong>Notizen</strong>.
              </p>
              <p className="sp-excel-info">
                Noch keine Vorlage? Lade sie hier herunter und fülle sie aus.
              </p>
            </>
          )}

          {step === 'sorting' && (
            <div className="sp-excel-table-wrap">
              <table className="sp-excel-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>System</th>
                    <th>Gew.%</th>
                    <th>Notizen</th>
                  </tr>
                </thead>
                <tbody>
                  {assignments.map((row, idx) => (
                    <tr key={idx}>
                      <td>
                        <input className="sp-excel-input" value={row.name}
                          onChange={e => updateRow(idx, { name: e.target.value })} />
                      </td>
                      <td>
                        <select className="sp-excel-select" value={row.system}
                          onChange={e => updateRow(idx, { system: e.target.value as RowAssignment['system'] })}>
                          <option value="Performance">Performance</option>
                          <option value="T2">T2</option>
                          <option value="Custom">Eigene</option>
                          <option value="Skip">Überspringen</option>
                        </select>
                      </td>
                      <td>
                        <input className="sp-excel-input" style={{ width: 50 }} type="number"
                          value={row.weight} onChange={e => updateRow(idx, { weight: parseFloat(e.target.value) || 0 })} />
                      </td>
                      <td>
                        <input className="sp-excel-input" value={row.notes}
                          onChange={e => updateRow(idx, { notes: e.target.value })} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="sp-excel-footer">
          {(step === 'idle' || step === 'loading') && (
            <>
              <button type="button" className="sp-btn sp-btn--ghost" onClick={handleDownloadTemplate}>
                Vorlage herunterladen
              </button>
              <button type="button" className="sp-btn sp-btn--ghost" onClick={onClose}>Abbrechen</button>
              <button type="button" className="sp-btn sp-btn--primary" onClick={handlePickFile}
                disabled={step === 'loading'}>
                {step === 'loading' ? 'Lädt...' : 'Datei auswählen'}
              </button>
            </>
          )}
          {step === 'sorting' && (
            <>
              <button type="button" className="sp-btn sp-btn--ghost"
                onClick={() => setAssignments(prev => prev.map(r => ({ ...r, system: 'Skip' as const })))}>
                Alle überspringen
              </button>
              <button type="button" className="sp-btn sp-btn--ghost" onClick={onClose}>Abbrechen</button>
              <button type="button" className="sp-btn sp-btn--primary" onClick={handleImport}>
                Importieren ({assignments.filter(a => a.system !== 'Skip').length})
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// ---- Main Component ----

const SettingsPanel: React.FC<SettingsPanelProps> = ({ themen, config, onSave, onClose, onThemenUpdate }) => {
  type Tab = 'farbe' | 'themen' | 'ziele'
  const [activeTab, setActiveTab] = useState<Tab>('farbe')

  const [accentColor, setAccentColor] = useState(config.accentColor || '#5599FF')
  const [hexInput, setHexInput] = useState(config.accentColor || '#5599FF')

  const [themenOrder, setThemenOrder] = useState<Thema[]>(themen)

  const [themenConfig, setThemenConfig] = useState<Record<string, ThemaConfig>>(() => {
    const result: Record<string, ThemaConfig> = {}
    themen.forEach(t => {
      result[t.thema] = config.themenConfig?.[t.thema] ?? { visible: true, color: '' }
    })
    return result
  })

  const [colorInputOpenFor, setColorInputOpenFor] = useState<string | null>(null)
  const [themaColorInput, setThemaColorInput] = useState('')

  const [ziele, setZiele] = useState<ZielEntry[]>(() => mergeZiele(config.ziele ?? []))

  // New state for thema management
  const [renamingThema, setRenamingThema] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [showAddThema, setShowAddThema] = useState(false)
  const [newThemaName, setNewThemaName] = useState('')
  const [newThemaProjekt, setNewThemaProjekt] = useState('')
  const [showExcelImport, setShowExcelImport] = useState(false)

  // Farbe handlers
  const handleSwatchClick = (color: string) => { setAccentColor(color); setHexInput(color) }
  const handleHexChange = (val: string) => {
    setHexInput(val)
    if (/^#[0-9a-fA-F]{6}$/.test(val)) setAccentColor(val)
  }

  // Themen handlers
  const moveThema = (index: number, dir: 'up' | 'down') => {
    const next = [...themenOrder]
    const swap = dir === 'up' ? index - 1 : index + 1
    if (swap < 0 || swap >= next.length) return
    ;[next[index], next[swap]] = [next[swap], next[index]]
    setThemenOrder(next)
  }
  const toggleVisible = (name: string) =>
    setThemenConfig(prev => ({ ...prev, [name]: { ...prev[name], visible: !prev[name].visible } }))
  const openColorEdit = (name: string) => {
    setColorInputOpenFor(name)
    setThemaColorInput(themenConfig[name]?.color ?? '')
  }
  const applyColor = (name: string) => {
    if (/^#[0-9a-fA-F]{6}$/.test(themaColorInput))
      setThemenConfig(prev => ({ ...prev, [name]: { ...prev[name], color: themaColorInput } }))
    setColorInputOpenFor(null)
  }

  // New themen handlers
  async function handleAddThema() {
    const name = newThemaName.trim()
    if (!name) return
    // Thema and its task section share the same name.
    const newData = await (window as any).api.addThema(name, name)
    onThemenUpdate(newData)
    setThemenOrder(newData.themen)
    setThemenConfig(prev => ({ ...prev, [name]: { visible: true, color: '' } }))
    setNewThemaName('')
    setNewThemaProjekt('')
    setShowAddThema(false)
  }

  async function handleDeleteThema(thema: string) {
    const newData = await (window as any).api.deleteThema(thema)
    onThemenUpdate(newData)
    setThemenOrder(newData.themen)
    setThemenConfig(prev => { const copy = { ...prev }; delete copy[thema]; return copy })
  }

  async function handleRenameThema(oldName: string) {
    if (!renameValue.trim() || renameValue.trim() === oldName) { setRenamingThema(null); return }
    const newData = await (window as any).api.renameThema(oldName, renameValue.trim())
    onThemenUpdate(newData)
    setThemenOrder(newData.themen)
    setThemenConfig(prev => {
      const copy = { ...prev }
      copy[renameValue.trim()] = copy[oldName] ?? { visible: true, color: '' }
      delete copy[oldName]
      return copy
    })
    setRenamingThema(null)
  }

  // Ziele handlers
  const handleChangeZiel = useCallback((z: ZielEntry) =>
    setZiele(prev => prev.map(e => e.id === z.id ? z : e)), [])
  const handleDeleteZiel = useCallback((id: string) =>
    setZiele(prev => prev.filter(e => e.id !== id)), [])
  const handleAddCustom = () => setZiele(prev => [...prev, {
    id: generateId(), system: 'Custom', name: 'Neues Ziel', weight: 0, linkedThemen: [], notes: ''
  }])

  const handleSave = () => {
    const updatedThemenConfig: Record<string, ThemaConfig> = {}
    themenOrder.forEach(t => { updatedThemenConfig[t.thema] = themenConfig[t.thema] ?? { visible: true, color: '' } })
    onSave({ ...config, accentColor, themenConfig: updatedThemenConfig, ziele })
  }

  const perfZiele   = ziele.filter(z => z.system === 'Performance')
  const t2Stufe1    = ziele.filter(z => z.system === 'T2' && ['t2-1','t2-2','t2-3','t2-4','t2-5'].includes(z.id))
  const t2Stufe2    = ziele.filter(z => z.system === 'T2' && ['t2-6','t2-7','t2-8','t2-9','t2-10'].includes(z.id))
  const t2Stufe3    = ziele.filter(z => z.system === 'T2' && ['t2-11','t2-12','t2-13','t2-14','t2-15'].includes(z.id))
  const customZiele = ziele.filter(z => z.system === 'Custom')

  return (
    <div className="sp-overlay">
      <div className="sp-panel">
        <div className="sp-panel-header">
          <span className="sp-panel-title">⚙ Einstellungen</span>
          <button className="sp-close-btn" onClick={onClose} type="button">✕</button>
        </div>

        <div className="sp-tabs">
          {(['farbe', 'themen', 'ziele'] as Tab[]).map(tab => (
            <button key={tab} type="button"
              className={`sp-tab${activeTab === tab ? ' sp-tab--active' : ''}`}
              onClick={() => setActiveTab(tab)}>
              {tab === 'farbe' ? 'Farbe' : tab === 'themen' ? 'Themen' : 'Ziele'}
            </button>
          ))}
        </div>

        <div className="sp-tab-content">
          {activeTab === 'farbe' && (
            <div className="sp-tab-pane">
              <div className="sp-section-label">Akzentfarbe</div>
              <div className="sp-swatches">
                {ACCENT_SWATCHES.map(c => (
                  <button key={c} type="button"
                    className={`sp-swatch${accentColor === c ? ' sp-swatch--selected' : ''}`}
                    style={{ backgroundColor: c }} onClick={() => handleSwatchClick(c)} title={c} />
                ))}
              </div>
              <div className="sp-color-row">
                <label className="sp-label">Hex</label>
                <input className="sp-input sp-input--hex" type="text" value={hexInput}
                  onChange={e => handleHexChange(e.target.value)} maxLength={7} placeholder="#RRGGBB" />
                <div className="sp-color-preview-dot" style={{ backgroundColor: accentColor }} />
              </div>
              <div className="sp-preview-row">
                <span className="sp-section-label">Vorschau</span>
                <span className="sp-preview-label" style={{ color: accentColor, borderColor: accentColor }}>
                  HEUTE (3)
                </span>
              </div>
            </div>
          )}

          {activeTab === 'themen' && (
            <div className="sp-tab-pane">
              <div className="sp-section-label">Themen verwalten</div>
              {themenOrder.length === 0 && <div className="sp-empty-hint">Keine Themen vorhanden.</div>}
              <div className="sp-themen-list">
                {themenOrder.map((t, idx) => {
                  const cfg = themenConfig[t.thema] ?? { visible: true, color: '' }
                  return (
                    <div key={t.thema} className="sp-thema-row">
                      <div className="sp-thema-reorder">
                        <button type="button" className="sp-reorder-btn" disabled={idx === 0}
                          onClick={() => moveThema(idx, 'up')}>▲</button>
                        <button type="button" className="sp-reorder-btn" disabled={idx === themenOrder.length - 1}
                          onClick={() => moveThema(idx, 'down')}>▼</button>
                      </div>
                      <button type="button"
                        className={`sp-visibility-btn${cfg.visible ? ' sp-visibility-btn--on' : ''}`}
                        onClick={() => toggleVisible(t.thema)} title={cfg.visible ? 'Sichtbar' : 'Versteckt'}>
                        {cfg.visible ? '●' : '○'}
                      </button>
                      <span className={`sp-thema-name${!cfg.visible ? ' sp-thema-name--hidden' : ''}`}>
                        {t.thema}
                      </span>
                      <button type="button" className="sp-thema-settings-btn"
                        style={{ color: colorInputOpenFor === t.thema ? '#88aaff' : undefined }}
                        onClick={() => {
                          if (colorInputOpenFor === t.thema) { setColorInputOpenFor(null) }
                          else { openColorEdit(t.thema); setRenamingThema(null) }
                        }} title="Einstellungen">⚙</button>
                      <button type="button" className="sp-thema-delete-btn"
                        onClick={() => handleDeleteThema(t.thema)} title="Löschen">✕</button>
                      {colorInputOpenFor === t.thema && (
                        <div className="sp-thema-color-picker">
                          <div className="sp-thema-settings-section-label">Umbenennen</div>
                          <div className="sp-thema-rename-row">
                            <input className="sp-input sp-input--full" type="text"
                              value={renamingThema === t.thema ? renameValue : t.thema}
                              onFocus={() => { setRenamingThema(t.thema); setRenameValue(t.thema) }}
                              onChange={e => { setRenamingThema(t.thema); setRenameValue(e.target.value) }}
                              onKeyDown={e => {
                                if (e.key === 'Enter') { handleRenameThema(t.thema); setColorInputOpenFor(null) }
                                if (e.key === 'Escape') { setRenamingThema(null); setColorInputOpenFor(null) }
                              }} />
                            <button type="button" className="sp-btn sp-btn--small" onClick={() => { handleRenameThema(t.thema); setColorInputOpenFor(null) }}>OK</button>
                          </div>
                          <div className="sp-thema-settings-section-label">Chip-Farbe</div>
                          <div className="sp-thema-swatches">
                            {ACCENT_SWATCHES.map(c => (
                              <button key={c} type="button"
                                className={`sp-thema-swatch${themaColorInput === c ? ' sp-thema-swatch--selected' : ''}`}
                                style={{ backgroundColor: c, width: 20, height: 20, borderRadius: '50%', border: themaColorInput === c ? '2px solid #fff' : '2px solid transparent', cursor: 'pointer', padding: 0 }}
                                onClick={() => setThemaColorInput(c)} title={c} />
                            ))}
                          </div>
                          <div className="sp-inline-color-edit">
                            <input className="sp-input sp-input--hex" type="text" value={themaColorInput}
                              onChange={e => setThemaColorInput(e.target.value)} maxLength={7} placeholder="#RRGGBB" />
                            <button type="button" className="sp-btn sp-btn--small" onClick={() => applyColor(t.thema)}>OK</button>
                            <button type="button" className="sp-btn sp-btn--small sp-btn--ghost" onClick={() => setColorInputOpenFor(null)}>✕</button>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              <div className="sp-add-thema-row">
                {!showAddThema ? (
                  <button type="button" className="sp-btn sp-btn--add" onClick={() => setShowAddThema(true)}>+ Thema hinzufügen</button>
                ) : (
                  <div className="sp-add-thema-form">
                    <div className="sp-add-thema-inputs">
                      <input className="sp-input sp-input--full" placeholder="Thema-Name" value={newThemaName}
                        onChange={e => setNewThemaName(e.target.value)} autoFocus
                        onKeyDown={e => { if (e.key === 'Enter') handleAddThema() }} />
                    </div>
                    <div className="sp-add-thema-actions">
                      <button type="button" className="sp-btn sp-btn--ghost sp-btn--small" onClick={() => { setShowAddThema(false); setNewThemaName(''); setNewThemaProjekt('') }}>Abbrechen</button>
                      <button type="button" className="sp-btn sp-btn--primary sp-btn--small" onClick={handleAddThema}>Hinzufügen</button>
                    </div>
                  </div>
                )}
              </div>
              <div className="sp-hint-text">● = sichtbar, ○ = ausgeblendet. ⚙ = Umbenennen &amp; Farbe ändern.</div>
            </div>
          )}

          {activeTab === 'ziele' && (
            <div className="sp-tab-pane sp-tab-pane--scroll">
              <ZielSection title="Performance Management 2026" headerClass="sp-section-header--perf"
                ziele={perfZiele} themen={themen} onChangeZiel={handleChangeZiel} />
              <ZielSection title="T2 Entwicklung — Stufe 1 (Kernsignale)" headerClass="sp-section-header--t2"
                ziele={t2Stufe1} themen={themen} onChangeZiel={handleChangeZiel} />
              <ZielSection title="T2 Entwicklung — Stufe 2 (Argumente stärken)" headerClass="sp-section-header--t2"
                ziele={t2Stufe2} themen={themen} onChangeZiel={handleChangeZiel} />
              <ZielSection title="T2 Entwicklung — Stufe 3 (Gesamtbild abrunden)" headerClass="sp-section-header--t2"
                ziele={t2Stufe3} themen={themen} onChangeZiel={handleChangeZiel} />
              <ZielSection title="Eigene Ziele" headerClass="sp-section-header--custom"
                ziele={customZiele} themen={themen} onChangeZiel={handleChangeZiel} onDeleteZiel={handleDeleteZiel} />
              <div className="sp-add-ziel-row" style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="sp-btn sp-btn--add" style={{ flex: 1 }} onClick={handleAddCustom}>+ Ziel hinzufügen</button>
                <button type="button" className="sp-btn sp-btn--ghost" onClick={() => setShowExcelImport(true)}>Excel importieren</button>
              </div>
              {showExcelImport && (
                <ExcelImportModal themen={themen} onClose={() => setShowExcelImport(false)}
                  onImport={entries => { setZiele(prev => [...prev, ...entries]); setShowExcelImport(false) }} />
              )}
            </div>
          )}
        </div>

        <div className="sp-footer">
          <button type="button" className="sp-btn sp-btn--ghost" onClick={onClose}>Abbrechen</button>
          <button type="button" className="sp-btn sp-btn--primary" onClick={handleSave}>Speichern</button>
        </div>
      </div>
    </div>
  )
}

export default SettingsPanel

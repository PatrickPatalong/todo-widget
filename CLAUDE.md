# CLAUDE.md — ToDo Widget

Ein rahmenloses Always-on-Top Desktop-Widget (Electron + React + TypeScript), das
`todos.md` als Single Source of Truth liest/schreibt. Zeigt heutige Aufgaben,
Fälligkeiten, Themen mit Zeiterfassung und einen Arbeitszeit-Tracker. Migration
aus einem PowerShell-WPF-Widget (Reste in `legacy-ps1/`).

## Start / Build

> ### ⚠️ ⚠️ NACH JEDER CODE-ÄNDERUNG `npm run build` AUSFÜHREN! ⚠️ ⚠️
> Der Doppelklick-Start baut **nicht** — er lädt den **vorgebauten** Renderer aus
> `dist/renderer` und den kompilierten Main aus `dist/main`. Ohne vorherigen
> `npm run build` startet eine **veraltete** Version (oder gar nicht, wenn `dist/`
> fehlt). Gilt für Renderer- **und** Main-Änderungen. Für aktive Entwicklung mit
> Hot-Reload stattdessen `npm run dev`.

- **Dev:** `npm run dev` (Vite auf :5173 + Electron mit Renderer-HMR).
- **Doppelklick-Start (schnell, lädt Prod-Renderer aus `dist/`, KEIN Vite):**
  - **Windows:** `start-widget.vbs` → `start-widget.bat` → nur `npx electron .`
    (versteckt, per Desktop-`.lnk` auf `wscript.exe`). Beide Skripte leiten ihren
    Pfad aus dem Skript-Ort ab (`%~dp0` / `WScript.ScriptFullName`), kein
    hartcodierter Pfad. **Kein Prod-Build/.exe**, weil AppLocker unsignierte Exen
    blockt → Memory `applocker-no-unsigned-exe`. Deshalb signierte Electron-Binary
    (`npx electron .`) mit vorgebautem Renderer statt Paket.
  - **macOS:** `start-widget.command` (nach `chmod +x` doppelklickbar) → nur
    `npx electron .`.
  - Der Main lädt im Nicht-Dev-Modus `win.loadFile(dist/renderer/index.html)` statt
    `loadURL(localhost:5173)`; `show: false` + `ready-to-show` gegen weißes Flackern.
    `vite.config.ts` nutzt `base: './'` (relative Asset-Pfade, `file://`-tauglich).
    Memory: `fast-start-prod-renderer`.
- **Build:** `npm run build` = `tsc -p tsconfig.main.json` (Main → `dist/main/`)
  **und** `vite build` (Renderer → `dist/renderer/`).
- ⚠️ **Main-Prozess-Änderungen** (`src/main/**`) brauchen `npm run build` + einen
  **Electron-Neustart** — HMR gibt es beim Doppelklick-Start ohnehin nicht (nur bei
  `npm run dev`, und auch dort nur für den Renderer). Memory:
  `main-process-rebuild-required`.
- **Setup / Verteilung:** siehe `README.md` (Voraussetzungen node/npm + `claude`
  CLI, Start je OS, Datenordner).

## Datenordner (ein selbst-initialisierender Ordner)

`dataDir()` (`paths.ts`) ist die **einzige** Wurzel für alle Daten — kein
hartcodierter Pfad mehr:
- **Verteilt** (`app.isPackaged`): `app.getPath('userData')` → `%APPDATA%\todo-widget`
  (Win) bzw. `~/Library/Application Support/todo-widget` (macOS). Portabel.
- **Dev:** `app.getAppPath()` (Projekt-Root) — die eigene `todos.md` bleibt unverändert.

**Erststart-Bootstrap** (`ensureDataDir()` in `index.ts`, vor `loadConfig()`,
idempotent, try/catch → Fehler an Renderer statt Crash) legt an:
```
<Datenordner>/
  todos.md                   Starter (Header + "## Themen" + "## Heute" 5-Spalten)
  todo-widget.config.json    Ziele, Themen-Config, Fensterpos (lazy)
  worklog.json / projectlog.json (lazy)
  Journal/                   YYYY-MM/YYYY-MM-DD.md — Ort für Journal-Einträge
  .claude/agents/morgan.md   aus assets/templates/morgan.md kopiert (wenn fehlend)
```
Der Morgan-Agent ist eine **schlanke, generische Journal-Vorlage** ohne absolute
Pfade; `assets/templates/morgan.md` ist die Quelle. Journaling ruft
`claude -p --agent morgan` mit **`cwd = dataDir()`** auf (Agent-Auto-Discovery).

## Architektur

```
src/
  shared/types.ts        Task, Thema, ParseResult, WidgetConfig, IpcChannel
  main/                  Electron Main-Prozess (Node, tsc-kompiliert)
    index.ts             App-Bootstrap (ensureDataDir → Starter-todos.md, Journal/,
                         Morgan-Copy), BrowserWindow, ALLE ipcMain-Handler,
                         File-Watcher (fs.watch → 'todos:updated'; nach Bootstrap,
                         try/catch), powerMonitor, AppUserModelID + Fenster-Icon,
                         app:bootstrapError/app:dataPaths (Fehler-Kanal)
    preload.ts           contextBridge → window.api (einzige Renderer↔Main-Brücke)
    parser.ts            todos.md → ParseResult (Kern-Datenmodell, s.u.)
    actions.ts           todos.md-Mutationen (setTaskDone/Open/Hints, addTask,
                         deleteTask, setDueDate, add/delete/rename/setThemaHints,
                         journalToday); journalDir() = <dataDir>/Journal,
                         buildMorganJournalPrompt(goalsBlock aus ziele[])
    commands.ts          parseCommand(): schnelle Slash-artige Befehle ohne Claude
    claude.ts            spawnClaude(): ruft `claude -p` CLI als Chat-Fallback
    config.ts            todo-widget.config.json (Fensterpos, Ziele, Themen-Config)
    worklog.ts           worklog.json (Arbeitszeit-Minuten pro Tag)
    projectlog.ts        projectlog.json (Minuten pro Tag+Projekt, Datenquelle
                         für den Monatsreport; vom Themen-Timer befüllt)
    graphAuth.ts         MS Graph OAuth Device Flow + Token-Cache + Refresh
    graphCalendar.ts     POST /me/events (Outlook-Blocker)
    env.ts               Mini-.env-Loader (kein dotenv)
    paths.ts             dataDir() — EINZIGE Datenwurzel (userData verteilt /
                         Projekt-Root dev); Basis für todos.md, Configs, Journal
    date.ts              localToday() — lokales Kalenderdatum, NIE toISOString();
                         resolveDateRange() — „last week"/„letzte woche"/… → Tagesliste (Batch-Journal)
  renderer/              React (Vite)
    App.tsx              Root-State, alle Handler, window.api-Typdeklaration
    components/          ChatPanel, ThemenPanel, TaskRow, HintPopup,
                         QuickAddPopup, SettingsPanel, MonatsreportPanel
    lib/                 timer (Zeit-Hint parse/format), interval (Zeitraum-Bars),
                         worklog (Wochensaldo, Überstunden, Monatssummen), date (localToday)
    styles/widget.css
tools/
  scripts/
    gen-icon.mjs           erzeugt assets/icon.ico (reines Node, kein externes Tool)
    import-mstodo.mjs      MS To Do Import (Device Flow, Listauswahl, Dedup)
  deck/
    capture_deck.mjs       Deck/Slide-Capture (1280×720, clip auf #cap)
  dashboard/               SAP-Blau-Statusdashboards (aus todos.md)
    dashboard-template.html  Vorlage = Single Source der Optik (Design-Tokens, Komponenten)
    capture.mjs            Playwright: Full-Page-Screenshots je Szene (__dashboardScenes)
    README.md              Prozedur + Review-Checkliste
screenshot.ps1           Wrapper: .\screenshot.ps1 Dashboard\<datei>.html → Dashboard/<name>/*.png
.claude/skills/dashboard/  Skill „dashboard" (/dashboard): Wizard baut & poliert Dashboards
  SKILL.md               Zweiphasiger Ablauf (A Erstellung, B Screenshot-Review)
  sections/NN-<id>.md    Section-Registry (drop-in erweiterbar, nach `order` sortiert)
  reference/             todos-mapping.md (Parsing) + layout-checklist.md (Review)
```

**Datenfluss:** `window.api.*` (preload) → `ipcMain.handle` (index.ts) →
`actions.ts` schreibt `todos.md` → gibt frisch geparstes `ParseResult` zurück.
Externe Änderungen an `todos.md` triggern den File-Watcher → `todos:updated` →
Renderer refresht. Alle State-Mutationen gehen über `todos.md`, nicht über einen DB.

## todos.md-Format (kritisch)

- Sektionen: `## Sektionsname`. Eine Überschrift kann Themen-Hints tragen:
  `## ITZ Bund || Zeit: 14m | Budgethinweis: X`.
- **Sektionsname wird IMMER an `||` gestrippt** (`name.split('||')[0].trim()`).
  `parser.ts` und `actions.ts` müssen hier identisch sein — sonst matcht eine
  Task-Mutation die Zeile nicht (stiller No-Op). `actions.ts` hat dafür den
  Helper `sectionName()`.
- „Heute"/„Today"-Sektionen: 5 Spalten (`# | Aufgabe | Projekt | Status | Erledigt am`).
  Projekt-Sektionen: 4 Spalten (ohne Projekt-Spalte).
- Subtasks per Nummerierung `196.5`, verschachtelt bis Ebene 5 (`226.2.16.1.1`),
  Text mit `↳`-Präfix.
- Fälligkeit als Badge am Zeilenende: `**Fällig: YYYY-MM-DD**`.
- Task-Hints nach `||`: `Zeit: 2h 15m`, `Zeitraum: YYYY-MM-DD - YYYY-MM-DD`.
- Erledigt-Status: `Erledigt`/`Done`/`Closed`/`Completed`; `isDoneToday` =
  Erledigt-Datum == heute.
- Memory: `todos-md-hint-conventions`.

## Features

**Aufgaben-Liste**
- Heute-Ansicht: offene Heute-Tasks, Fällig-heute, Overdue, „Ohne Fälligkeit"-Ablage.
- Abhaken/Aufhaken mutiert `todos.md` sofort; Heute-Tasks mit Projekt werden beim
  Abhaken in ihre Projekt-Sektion verschoben.
- Fortschrittsbalken (erledigte / gesamte Tasks des Tages).
- Parent-Kontext über Subtasks in der Hauptliste (read-only, einmal pro Sibling-Gruppe).
- Projekt-Filter (Dropdown im Header).

**Themen-Panel** (`ThemenPanel.tsx`)
- Aufklappbarer Strip mit Projekt-Chips + offenen Task-Counts, Subtask-Hierarchie.
- Parent nur abhakbar, wenn alle Kinder erledigt; erledigte Subtasks in „✓ Erledigt"-Ablage.
- Hint-Popup (Klick zeigt, Doppelklick editiert). Themen-Hints an der Sektions-Überschrift.
- Zeitraum-Hints als Verlaufsbalken (teal→gelb→coral) mit Heute-Marker.

**Zeiterfassung pro Thema**
- Stoppuhr/Play/Pause je Thema, nur ein Timer aktiv. Gebuchte Zeit als Hint
  `## Thema || Zeit: 2h 15m`. Reset-Button (↺). Buchung beim Umschalten/Schließen.
- **Auto-Stopp bei Standby:** `powerMonitor.on('suspend')` → `power:suspend`-IPC →
  Renderer bucht laufenden Themen- + Arbeitszeit-Timer (bis zum Einschlafen) und nullt sie.

**Arbeitszeit-Tracker** (`worklog.json`, Memory `worklog-arbeitszeit`)
- Globaler Arbeitstag-Timer als Streifen unter dem Header (⏱-Icon blendet ein/aus).
- Ist-Zeit pro Tag, Wochensaldo Mo–So gegen 40h (rot bei Überschreitung).
- Start/Stopp per Button oder Doppel-Leertaste (space-space). Heute-Wert klickbar
  editierbar (`7:20` / `7h 20m` / `1.5h` / `440`).
- Überstunden-Saldo: kumulativ über alle erfassten Tage (Ist − 8h `DAY_TARGET_MIN`
  je Tag mit Erfassung), grün/rot im Streifen; laufender Timer fließt live ein.

**Monatsreport** (`MonatsreportPanel.tsx`, `projectlog.json`)
- Klick auf „Saldo …" im Arbeitszeit-Streifen öffnet ein Overlay-Kalendergitter;
  Tageskacheln grün/rot je Tages-Saldo (Ist − 8h), Monats-Navigation ‹ › +
  Monatssumme (Ist · Tage · Saldo). Helfer in `lib/worklog.ts` (`monthDays`,
  `monthTotals`, `dayOvertime`, `monthStartOffset`).
- Klick auf einen erfassten Tag → verschachteltes Detail-Overlay (z-index 400) mit
  Gesamt-Arbeitszeit, Tages-Saldo und **Projekt-Aufschlüsselung**.
- Datenquelle `projectlog.json` = `Record<date, Record<projekt, minutes>>`, vom
  Themen-Timer beim Buchen (`bookTimer`) zusätzlich pro Tag+Projekt gefüllt — erst
  **ab Einführung vorwärts**; Alt-Tage zeigen einen Hinweis statt Projektdaten.
  Arbeitszeit- und Themen-Timer sind bewusst **getrennt** (Summen können abweichen).

**Kalender-Blocker (Outlook via MS Graph)** (Memory `graph-calendar-auth`)
- 📅-Button je Thema legt einen Termin an: Ende = jetzt, Start = jetzt − gebuchte
  Zeit, Titel = Thema, Body = heute erledigte Tasks dieses Themas.
- Auth per Device Flow. Client/Tenant-ID in `.env` (gitignored), Token-Cache
  `ms-auth.config.json` (+ Silent Refresh). Manual-Token-Fallback bei blockiertem
  Device Flow. Zeiten als lokale Wall-Clock-ISO (nie `toISOString()`).
- Device-Flow-Komfort: Main öffnet die Login-Seite (`shell.openExternal`) und
  kopiert den User-Code in die Zwischenablage (`clipboard.writeText`) → nur Strg+V.

**Eingabe / Automation**
- Quick-Add inline (Hinzufügen / Ändern / Löschen), Multi-Add mit geteiltem
  Thema/Subtask/Fälligkeit. „Ändern" lädt eine bestehende Aufgabe per Nummer und
  editiert Text + Fälligkeit (`setTaskText` + `setDueDate`); ein separates „Fällig"-
  Segment gibt es nicht mehr — Fälligkeit ist Teil von „Ändern".
- Command-Parser (`commands.ts`, ohne Claude-Roundtrip):
  `subtask <num> "Text"`, `subtask <num> "Text" due <date>`, `due <num> today|YYYY-MM-DD`,
  `done <num>`. (`journal …` wird NICHT hier geparst, sondern asynchron im
  `claude:send`-Handler in `index.ts` — s. Journaling.)
- Chat-Fallback: unbekannte Eingaben → `claude -p` CLI (`claude.ts`).
- Journaling: erledigte Tasks als „Achievements" ins `<Datenordner>/Journal`
  (Morgan-Agent, `cwd = dataDir()`). Ziel-Zuordnung PRO TASK aus der Config
  `ziele[]` (nicht mehr aus externer `Goals 2026.md`); ohne Ziele nur Achievements.
  Lokaler Achievements-only-Fallback `journalToday` bei CLI-Fehler.
  - **Einzeltag:** `journal [for] today|yesterday|YYYY-MM-DD`.
  - **Batch/Zeitraum:** `journal [for] last week|letzte woche|this week|diese woche|
    last N days|letzte N tage`. `resolveDateRange()` (`date.ts`) löst den Bereich in
    eine Tagesliste auf (Wochen Montag-verankert, nur lokale Daten, kein UTC); der
    Handler in `index.ts` schleift pro Tag und ruft Morgan mit dem **unveränderten
    Einzeltag-Prompt** (`buildMorganJournalPrompt`) auf. Tage OHNE Achievements und
    bereits journalisierte Tage (Journal-Datei existiert) werden übersprungen
    („sofern noch nicht geschehen"). Kein Bereich erkannt → Einzeltag-Pfad. Die
    Bereichsauflösung liegt bewusst im Widget (deterministisch), NICHT in `morgan.md`.
- MS To Do Import: `tools/scripts/import-mstodo.mjs`.
- Dashboard-Wizard: Skill `/dashboard` erzeugt/poliert SAP-Blau-Statusdashboards
  aus `todos.md` (Timeline, Arbeitspaket-KPIs, Kommunikation), erweiterbar über die
  Section-Registry in `.claude/skills/dashboard/sections/`.
- Shortcuts: `Ctrl+K` Chat-Fokus, `Ctrl+N` Quick-Add.

**Onboarding-Wizard** (`OnboardingWizard.tsx`)
- Erststart-Assistent, dockt an Empty-State + Starter-`todos.md` an. Sechs Schritte:
  Willkommen → Themen/Projekte (`addThema`) → Ziele → erste Aufgaben (`addTask`) →
  Kalender-Blocker → Feature-Tour **mit Voraussetzung je Feature** (Journal → `claude`
  CLI im PATH; Kalender-Blocker → `.env` mit `MS_CLIENT_ID`/`MS_TENANT_ID` im
  Datenordner; Rest keine).
- Ziel-Erfassung **manuell + KI-Option**: Formularfelder (Name/Gewichtung/verknüpfte
  Themen) plus „Aus Text erzeugen" → `sendClaude` liefert JSON-Array, das die
  Ziel-Karten vorbefüllt (`extractZieleFromReply` extrahiert das erste `[...]`).
- **Kalender-Schritt**: erklärt die nötige **eigene Azure App Registration**, bietet
  einen KI-Chat (`sendClaude`) zur Einrichtung und zwei ID-Felder; „In .env speichern"
  schreibt `MS_CLIENT_ID`/`MS_TENANT_ID` über den IPC-Kanal **`env:write`** (Merge,
  `writeEnv()` in `env.ts` — andere Keys bleiben) in `<dataDir>/.env`. Greift erst nach
  Electron-Neustart (`loadEnv()` cached). Der Kanal ist bewusst nur schreibend (keine
  Secrets zurück in den Renderer).
- **Trigger:** `config.onboarded !== true` beim Start (das Flag ist maßgeblich, NICHT
  `isEmpty` — wer schon manuell Tasks anlegte, wird nicht erneut onboardet). „Fertig"
  **und** „Überspringen" setzen `onboarded: true` via `saveConfig`. Manueller
  Wiederaufruf über „🚀 Einrichtung starten" in der Empty-State-Karte.
- Nutzt vorhandene Optik (`.sp-overlay`/`.sp-panel`, `.ob-*`-Ergänzungen) und den
  `safeApi`-Wrapper; kein neuer IPC-Kanal (alles über `config:save` + `addThema`/
  `addTask`/`sendClaude`).

**Fenster / System**
- Rahmenlos, transparent, Always-on-Top; Drag nur am Header. Fensterpos persistiert;
  bei off-screen (abgezogener Monitor) Fallback auf Standardecke (`isOnSomeDisplay`).
- `skipTaskbar: false` + eigenes Icon (`assets/icon.ico`) +
  `app.setAppUserModelId('com.patalong.todowidget')` → Taskleiste zeigt „ToDo Widget"
  statt „Electron". Memory `taskbar-icon-identity`.
- Settings-Panel: Projektkonfiguration, Ziele mit Gewichtung → `todo-widget.config.json`.
  Config trägt zusätzlich das `onboarded`-Flag (steuert den Erststart-Wizard).

## Konventionen

- **Datum:** immer `localToday()` (aus `date.ts`), nie `toISOString()` — UTC
  verursachte falsches Task-Bucketing. Memory `local-date-not-utc`.
- **Kein dotenv/MSAL:** bewusst rohes `https` + Mini-`.env`-Loader.
- **Secrets:** `.env` und `*.config.json` sind gitignored (u.a. `ms-auth.config.json`).
- Neue IPC-Kanäle: Handler in `index.ts`, Bridge in `preload.ts`, Typ in
  `App.tsx`s `window.api`-Interface — alle drei zusammen anfassen.
- **Sprechende Fehler statt stiller No-Ops:** `todos:load` und `fs.watch` sind
  try/catch-gekapselt (Leer-`ParseResult`-Fallback). Renderer: `load()` fängt Fehler
  in `loadError` und zeigt den `.load-error`-Streifen (mit Pfad + „Neu laden");
  Kern-Mutationen laufen über den `safeApi(fn, label)`-Wrapper. Bootstrap-Fehler
  kommen über `app:bootstrapError` in denselben Streifen. Leerer Datenstand →
  `.empty-state`-Karte (Andockpunkt für den späteren Onboarding-Wizard).
- **Portabilität:** kein hartcodierter Pfad im Code oder in den Startskripten;
  Windows- **und** macOS-Doppelklick-Start. `setAppUserModelId`/`.ico` sind auf
  macOS No-Ops (unschädlich).
- Roadmap/Changelog: `ROADMAP.md` (Done-Liste am Ende).

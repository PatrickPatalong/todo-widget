# CLAUDE.md — ToDo Widget

Ein rahmenloses Always-on-Top Desktop-Widget (Electron + React + TypeScript), das
`todos.md` als Single Source of Truth liest/schreibt. Zeigt heutige Aufgaben,
Fälligkeiten, Themen mit Zeiterfassung und einen Arbeitszeit-Tracker. Migration
aus einem PowerShell-WPF-Widget (Reste in `legacy-ps1/`).

## Start / Build

- **Dev:** `npm run dev` (Vite auf :5173 + Electron). Real gestartet wird über
  `start-widget.vbs` → `start-widget.bat` → `npx vite` + `npx electron .`
  (versteckt, per Desktop-`.lnk` auf `wscript.exe`). **Kein Prod-Build**, weil
  AppLocker unsignierte Exen blockt → siehe Memory `applocker-no-unsigned-exe`.
- **Build:** `npm run build` = `tsc -p tsconfig.main.json` (Main → `dist/main/`)
  **und** `vite build` (Renderer → `dist/renderer/`).
- ⚠️ **Main-Prozess-Änderungen** (`src/main/**`) brauchen `npm run build` + einen
  **Electron-Neustart** — Vite-HMR deckt nur den Renderer ab. Memory:
  `main-process-rebuild-required`.

## Architektur

```
src/
  shared/types.ts        Task, Thema, ParseResult, WidgetConfig, IpcChannel
  main/                  Electron Main-Prozess (Node, tsc-kompiliert)
    index.ts             App-Bootstrap, BrowserWindow, ALLE ipcMain-Handler,
                         File-Watcher (fs.watch → 'todos:updated'), powerMonitor,
                         AppUserModelID + Fenster-Icon
    preload.ts           contextBridge → window.api (einzige Renderer↔Main-Brücke)
    parser.ts            todos.md → ParseResult (Kern-Datenmodell, s.u.)
    actions.ts           todos.md-Mutationen (setTaskDone/Open/Hints, addTask,
                         deleteTask, setDueDate, add/delete/rename/setThemaHints,
                         journalToday)
    commands.ts          parseCommand(): schnelle Slash-artige Befehle ohne Claude
    claude.ts            spawnClaude(): ruft `claude -p` CLI als Chat-Fallback
    config.ts            todo-widget.config.json (Fensterpos, Ziele, Themen-Config)
    worklog.ts           worklog.json (Arbeitszeit-Minuten pro Tag)
    graphAuth.ts         MS Graph OAuth Device Flow + Token-Cache + Refresh
    graphCalendar.ts     POST /me/events (Outlook-Blocker)
    env.ts               Mini-.env-Loader (kein dotenv)
    paths.ts             dataDir() — Basis für todos.md, Configs, Caches
    date.ts              localToday() — lokales Kalenderdatum, NIE toISOString()
  renderer/              React (Vite)
    App.tsx              Root-State, alle Handler, window.api-Typdeklaration
    components/          ChatPanel, ThemenPanel, TaskRow, HintPopup,
                         QuickAddPopup, SettingsPanel
    lib/                 timer (Zeit-Hint parse/format), interval (Zeitraum-Bars),
                         worklog (Wochensaldo), date (localToday)
    styles/widget.css
scripts/
  gen-icon.mjs           erzeugt assets/icon.ico (reines Node, kein externes Tool)
  import-mstodo.mjs      MS To Do Import (Device Flow, Listauswahl, Dedup)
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

**Kalender-Blocker (Outlook via MS Graph)** (Memory `graph-calendar-auth`)
- 📅-Button je Thema legt einen Termin an: Ende = jetzt, Start = jetzt − gebuchte
  Zeit, Titel = Thema, Body = heute erledigte Tasks dieses Themas.
- Auth per Device Flow. Client/Tenant-ID in `.env` (gitignored), Token-Cache
  `ms-auth.config.json` (+ Silent Refresh). Manual-Token-Fallback bei blockiertem
  Device Flow. Zeiten als lokale Wall-Clock-ISO (nie `toISOString()`).
- Device-Flow-Komfort: Main öffnet die Login-Seite (`shell.openExternal`) und
  kopiert den User-Code in die Zwischenablage (`clipboard.writeText`) → nur Strg+V.

**Eingabe / Automation**
- Quick-Add inline (Hinzufügen / Fällig / Löschen), Multi-Add mit geteiltem
  Thema/Subtask/Fälligkeit.
- Command-Parser (`commands.ts`, ohne Claude-Roundtrip):
  `subtask <num> "Text"`, `subtask <num> "Text" due <date>`, `due <num> today|YYYY-MM-DD`,
  `done <num>`, `journal [for] today|yesterday|YYYY-MM-DD`.
- Chat-Fallback: unbekannte Eingaben → `claude -p` CLI (`claude.ts`).
- Journaling: erledigte Tasks als „Achievements" ins Meetings-Journal.
- MS To Do Import: `scripts/import-mstodo.mjs`.
- Shortcuts: `Ctrl+K` Chat-Fokus, `Ctrl+N` Quick-Add.

**Fenster / System**
- Rahmenlos, transparent, Always-on-Top; Drag nur am Header. Fensterpos persistiert;
  bei off-screen (abgezogener Monitor) Fallback auf Standardecke (`isOnSomeDisplay`).
- `skipTaskbar: false` + eigenes Icon (`assets/icon.ico`) +
  `app.setAppUserModelId('com.patalong.todowidget')` → Taskleiste zeigt „ToDo Widget"
  statt „Electron". Memory `taskbar-icon-identity`.
- Settings-Panel: Projektkonfiguration, Ziele mit Gewichtung → `todo-widget.config.json`.

## Konventionen

- **Datum:** immer `localToday()` (aus `date.ts`), nie `toISOString()` — UTC
  verursachte falsches Task-Bucketing. Memory `local-date-not-utc`.
- **Kein dotenv/MSAL:** bewusst rohes `https` + Mini-`.env`-Loader.
- **Secrets:** `.env` und `*.config.json` sind gitignored (u.a. `ms-auth.config.json`).
- Neue IPC-Kanäle: Handler in `index.ts`, Bridge in `preload.ts`, Typ in
  `App.tsx`s `window.api`-Interface — alle drei zusammen anfassen.
- Roadmap/Changelog: `ROADMAP.md` (Done-Liste am Ende).

# Roadmap

## Planned

### Kalender-Integration
Offene Tasks mit Fälligkeit im Outlook-Kalender sichtbar machen (via Microsoft Graph API).

### Wochenansicht
Statt "Heute" auch "Diese Woche" als eigenen View.

## Done

- Electron + TypeScript Grundgerüst (Migration von PowerShell WPF)
- Parser-Port: Overdue-Fix, Fällig-Badge-Fix, Subtask-Support, abschließendes Pipe-Zeichen
- Checkboxen: abhaken/aufhaken mit sofortiger todos.md Mutation
- Fortschrittsbalken: offene + erledigte Tasks des Tages (DueToday + Heute + Overdue)
- Quick-Add: neuen Task direkt in todos.md schreiben ohne Claude-Roundtrip
- Desktop-Verknüpfung (`start-widget.bat`)
- GitHub Repo: https://github.com/PatrickPatalong/todo-widget
- File-Watcher: automatisches Refresh bei Änderungen in todos.md
- Themen-Panel: aufklappbarer Strip mit Projekt-Chips, offenen Task-Counts (dunkelorange), Subtask-Hierarchie
- Hint-Popup: Klick zeigt Hints, Doppelklick öffnet Bearbeitungsmodus (Dropdown + Textfeld + Speichern)
- Über-Theme-Hint-Popup öffnet nach oben (`openUp`, `position: fixed` am Button-Rect) statt vom Scroll-Container `.themen-task-list` abgeschnitten zu werden
- Quick-Bar-Aktion „✏️ Ändern": bestehende Aufgabe per Nummer laden, Text + Fälligkeit editieren; `setTaskText` ersetzt nur die Text-Spalte und erhält `↳`-Präfix, `**Fällig:**`-Badge und `|| Hints`. Ersetzt das frühere separate „📅 Fällig"-Segment (Fälligkeit ist Teil von „Ändern")
- Command-Parser: `subtask 240 Text`, `due 240 today/YYYY-MM-DD` werden sofort ohne Claude-Roundtrip verarbeitet
- Chat-Fallback: unbekannte Befehle gehen weiterhin an Claude Secretary
- todos.md Masterkopie im ToDo Widget Ordner, PS1-Widget zeigt auf dieselbe Datei
- Drag-Region auf Header beschränkt (Checkboxen klickbar)
- Settings-Panel: Zahnrad-Icon, Projektkonfiguration, Goals mit Gewichtung, schreibt in `todo-widget.config.json`
- Journaling: `journal for today / yesterday / YYYY-MM-DD` schreibt erledigte Tasks als Achievements ins Journal
- MS To Do Import: `tools/scripts/import-mstodo.mjs` — Device Flow, Listauswahl, Deduplizierung
- Keyboard Shortcuts: `Ctrl+K` fokussiert Chat-Input, `Ctrl+N` öffnet Quick-Add
- Themen-Panel: erledigte Subtasks in klappbarer „✓ Erledigt"-Ablage, Parent nur abhakbar wenn alle Kinder erledigt
- QuickAdd/Settings: Thema legt gleichnamige Sektion an, Task landet direkt in Themen-Sektion (4-Spalten-Format)
- Datumsintervall-Hints: Hint-Typ `Zeitraum: YYYY-MM-DD - YYYY-MM-DD`, Verlaufsbalken (teal→gelb→coral) mit Heute-Marker im Themen-Panel, nur sichtbar wenn heute im Intervall
- Subtasks bis Ebene 5 (`226.2.16.1.1`): CSS-Einrückung + rekursives Aufklappen im Themen-Panel
- QuickAdd inline: drei Segmente (Hinzufügen / Fällig / Löschen) klappen inline auf statt Overlay-Popup; Fällig-Modus setzt Fälligkeitsdatum; Multi-Add (mehrere Aufgaben mit geteiltem Thema/Subtask/Fälligkeit)
- Themen-Hints: an Sektions-Überschrift gespeichert (`## BWB || Hint`), ⓘ-Icon neben Themen-Titel in aufgeklappter Liste
- Hint-Icons nur noch im Themen-Panel (aus unterer Task-Liste entfernt)
- DevTools öffnen sich nicht mehr automatisch beim Start
- Projekt-Filter: Dropdown im Header (nur aufgeklappt sichtbar), filtert Hauptliste nach Sektion/Projekt der Themen
- Zeiterfassung pro Thema: Stoppuhr-/Play-/Pause-Button neben Themen-Titel, gebuchte Zeit als Hint `## Thema || Zeit: 2h 15m`, nur ein Timer aktiv, Reset-Button (↺), Buchung beim Schließen des Widgets
- Parent-Kontext: über Subtasks in der Hauptliste steht ihr direkter Parent leicht transparent und read-only
- Fensterposition: bei ungültiger/off-screen Position (z.B. abgezogener Monitor) automatischer Fallback auf Standardecke (`isOnSomeDisplay` in index.ts)
- Arbeitszeit-Tracker: globaler Arbeitstag-Timer als Streifen unter dem Header, Ist-Zeit pro Tag in `worklog.json`, Wochensaldo Mo–So gegen 40h (rot bei Überschreitung), Start/Stopp per Button oder Doppel-Leertaste (space space)
- Arbeitszeit nachträglich editierbar: Klick auf „Heute"-Wert, Eingabe `7:20`/`7h 20m`/`1.5h`/`440` (Minuten)
- Parent-Gruppierung: bei Geschwister-Subtasks (z.B. 235.1.1–7) wird der Parent-Kontext nur einmal pro Gruppe gezeigt
- Zeiterfassung ein-/ausklappbar: ⏱-Icon im Header blendet den Arbeitszeit-Streifen ein/aus
- Taskleisten-Kachel: `skipTaskbar: false` — Widget erscheint in der Taskleiste
- Datums-Fix: alle Datumsberechnungen nutzen lokales Kalenderdatum (`localToday`) statt UTC — behebt falsches Bucketing (Heute-Tasks in „Diese Woche") in Zeitzonen ≠ UTC
- Start ohne CMD-Fenster: VBScript-Wrapper (`start-widget.vbs`) startet Dev-Modus versteckt, `.lnk` → wscript.exe (Prod-Build scheitert an AppLocker auf dem verwalteten Rechner)
- Kalender-Blocker pro Thema: 📅-Button neben dem Themen-Timer legt einen Outlook-Termin an (Ende = jetzt, Start = jetzt − gebuchte Zeit, Titel = Thema, Body = heute erledigte Tasks) via Graph `POST /me/events`; Auth per Device Flow (`graphAuth.ts`, Client/Tenant-ID in `.env`, Token-Cache + Refresh), Manual-Token-Fallback bei blockiertem Device Flow
- Auto-Stopp bei Standby: `powerMonitor.on('suspend')` im Main → `power:suspend`-IPC → Renderer bucht laufenden Themen- und Arbeitszeit-Timer (bis zum Einschlafen) und nullt sie, damit die Session-Zeit beim Suspend nicht verloren geht
- Taskleisten-Identität: eigenes Icon (`assets/icon.ico`, Generator `tools/scripts/gen-icon.mjs`), `app.setAppUserModelId('com.patalong.todowidget')` + Fenster-`icon`/`title` — Taskleiste zeigt „ToDo Widget" statt „Electron"; Desktop-`.lnk` mit gleichem Icon
- Device-Flow-Komfort: beim Kalender-Login öffnet der Main-Prozess die Anmeldeseite automatisch (`shell.openExternal`) und kopiert den User-Code in die Zwischenablage (`clipboard.writeText`) → nur noch Strg+V nötig
- On-Hold-Sektion: dritter Status neben Offen/Erledigt (`| On Hold |`), eigene Sektion direkt unter „Fällig heute"; On-Hold-Tasks fallen aus den aktiven Fälligkeits-Buckets und dem Fortschritts-Nenner (`hold`/`resume`-Commands, `setTaskHold`/`setTaskResume`)
- Infokästchen höher positioniert: `.hint-popup` `top: 20px → 14px`
- Journal wieder Morgan-gestützt & zielbasiert: `journal [for] today|yesterday|YYYY-MM-DD` sammelt erledigte Tasks (`collectDoneTasks`) und übergibt sie an den Morgan-Agenten (`claude -p --agent morgan`, cwd = Widget-Ordner), der jede Task **task-spezifisch** einem der 3 gewichteten Performance-Ziele (`Goals 2026.md`) zuordnet und `Meetings/journal/YYYY-MM/YYYY-MM-DD.md` schreibt (Achievements + Contribution Performance Goals; Key Learnings/Decisions bleiben manuell). `linkedThemen` aus der Config nur als Hinweis. Lokaler Achievements-only-`journalToday` als Fallback bei CLI-Fehler. Fällig-Badge-Bug im Sammler behoben (Badge vor dem Spalten strippen, Status per `findIndex` → erledigte Tasks mit Fälligkeit fielen sonst still raus)
- Überstunden-Saldo im Arbeitszeit-Streifen: kumulativer Plus/Minus-Wert über alle erfassten Tage (`overtimeMinutes`/`formatOvertime` in `lib/worklog.ts`), Soll = 8h je Tag mit tatsächlicher Erfassung (`DAY_TARGET_MIN`), Anzeige `Saldo +2h 15m` (grün) / `-…` (rot); laufender Timer fließt live ein und lässt einen noch nicht gebuchten Tag korrekt als erfassten Tag zählen
- Monatsreport (Klick auf „Saldo …" im Arbeitszeit-Streifen): Overlay-Kalender (`MonatsreportPanel.tsx`) mit Tageskacheln, grün/rot je nach Tages-Saldo (Ist − 8h), Monats-Navigation ‹ › + Monatssumme (Ist · Tage · Saldo). Klick auf einen erfassten Tag öffnet ein verschachteltes Detail-Overlay mit Gesamt-Arbeitszeit, Tages-Saldo und der **Projekt-Aufschlüsselung** (welches Projekt wie lange). Datenquelle: neues `projectlog.json` (`Record<date, Record<projekt, minutes>>`, Main-Modul `projectlog.ts` + IPC `projectlog:load`/`addMinutes`), das der Themen-Timer beim Buchen (`bookTimer`) zusätzlich pro Tag+Projekt füllt — ab Einführung vorwärts, Alt-Tage zeigen einen Hinweis statt Projektdaten. Arbeitszeit- und Themen-Timer bleiben getrennt (Summen können abweichen)
- Verteilbar für Kollegen (Deployment-Blocker behoben): **ein selbst-initialisierender Datenordner** — `dataDir()` liefert `userData` (verteilt) bzw. Projekt-Root (dev), kein hartcodierter Pfad mehr (`paths.ts`). Erststart-Bootstrap (`ensureDataDir()` in `index.ts`) legt Starter-`todos.md`, `Journal/` und `.claude/agents/morgan.md` (aus schlanker Vorlage `assets/templates/morgan.md`) idempotent an. Journal liegt unter `<Datenordner>/Journal`; Ziel-Zuordnung kommt aus der Config `ziele[]` statt aus einer externen Datei. **Sprechende Fehlermeldungen** statt stiller No-Ops: `todos:load`/`fs.watch` try/catch-gekapselt, Renderer-`load()` + `safeApi`-Wrapper + `.load-error`-Streifen (mit Pfad/„Neu laden"), `.empty-state`-Karte beim Erststart, `app:bootstrapError`-Kanal. **Cross-Platform:** Windows- (`start-widget.vbs`/`.bat`, relative Pfade) und macOS-Doppelklick (`start-widget.command`); neues `README.md` mit Setup je OS. B5-Fix mit-erledigt: `setTaskDone`-Move strippt den Themen-Hint an der Sektions-Überschrift (`sectionName()`), sonst wurde eine abgehakte Task nie in ihre gehintete Projekt-Sektion verschoben
- Onboarding-Wizard (`OnboardingWizard.tsx`): Erststart-Assistent mit sechs Schritten — Willkommen, Themen/Projekte anlegen (`addThema`), Ziele erfassen, erste Aufgaben (`addTask`), Kalender-Blocker einrichten, Feature-Tour **mit Voraussetzung je Feature** (Journal → `claude` CLI, Kalender-Blocker → `.env` mit `MS_CLIENT_ID`/`MS_TENANT_ID`). Ziel-Erfassung **manuell + KI-Option** („Aus Text erzeugen" via `sendClaude`, JSON-Array parsen). **Kalender-Schritt** erklärt die nötige eigene Azure App Registration, bietet einen KI-Chat (`sendClaude`) zur Einrichtung + zwei ID-Felder und schreibt `MS_CLIENT_ID`/`MS_TENANT_ID` über den neuen IPC-Kanal `env:write` (Merge via `writeEnv()` in `env.ts`, andere Keys bleiben) in `<dataDir>/.env` — greift nach Electron-Neustart. Behoben: falsche Variablennamen `GRAPH_*` überall → `MS_*` (der Loader `msConfig()` liest `MS_CLIENT_ID`/`MS_TENANT_ID`). Auto-Trigger beim Start wenn neues Config-Flag `onboarded !== true`; „Fertig" wie „Überspringen" setzen `onboarded: true`. Manueller Wiederaufruf über „🚀 Einrichtung starten" in der Empty-State-Karte. Optik über `.sp-panel`/`.ob-*`, Fehler über `safeApi`
- Batch-Journal für Zeiträume: `journal [for] last week|letzte woche|this week|diese woche|last N days|letzte N tage` journalisiert eine ganze Spanne in einem Befehl. Neuer Helfer `resolveDateRange()` (`date.ts`) löst die Formulierung in eine aufsteigende Tagesliste auf (Wochen Montag-verankert, nur lokale Daten via `localToday`, kein UTC); der `claude:send`-Journal-Handler in `index.ts` schleift pro Tag und ruft Morgan mit dem **unveränderten Einzeltag-Prompt** (`buildMorganJournalPrompt`) auf. Übersprungen werden Tage **ohne Achievements** und **bereits journalisierte** Tage (Journal-Datei existiert) — „sofern noch nicht geschehen" ist der Default. Kein Bereich erkannt → bisheriger Einzeltag-Pfad (`today`/`yesterday`/`YYYY-MM-DD`), keine Regression. Die Bereichsauflösung liegt bewusst deterministisch im Widget, NICHT im Morgan-Agenten. Vorher: eine NL-Spanne matchte zwar die journal-Regex, wurde aber wörtlich an `collectDoneTasks` gegeben → 0 Treffer → stiller No-Op ohne Morgan-Aufruf

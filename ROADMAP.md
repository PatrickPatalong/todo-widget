# Roadmap

## Planned

### Settings-Panel
Zahnrad-Icon öffnet ein Side-Panel zur Konfiguration:
- Projekte/Themen hinzufügen, umbenennen, löschen, per Drag & Drop sortieren
- Sektionsnamen anpassen ("Heute" → "Sprint" etc.)
- Goals definieren: Name, Gewichtung (für Journal-Integration)
- Schreibt in `todo-widget.config.json`
- Macht das Widget für andere Rollen/Teams nutzbar

### MS To Do Import
Einmaliges Import-Skript (`scripts/import-mstodo.ts`):
- Microsoft Graph API mit OAuth Device Flow
- Mappt MS To Do Listen → Projekte in `todos.md`
- Fälligkeitsdaten werden übernommen
- Deduplizierung: bereits vorhandene Tasks werden übersprungen

### Keyboard Shortcuts
- `Ctrl+K` fokussiert den Chat-Input
- `Ctrl+N` fokussiert Quick-Add

### Projekt-Filter
Dropdown oben rechts zum Filtern nach Projekt (nur BWB anzeigen etc.)

### Timer / Zeiterfassung
Stoppuhr pro Task — nützlich für Consulting-Stundenerfassung.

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
- Command-Parser: `subtask 240 Text`, `due 240 today/YYYY-MM-DD` werden sofort ohne Claude-Roundtrip verarbeitet
- Chat-Fallback: unbekannte Befehle gehen weiterhin an Claude Secretary
- todos.md Masterkopie im ToDo Widget Ordner, PS1-Widget zeigt auf dieselbe Datei
- Drag-Region auf Header beschränkt (Checkboxen klickbar)
- Nachrichten via stdin statt Shell-Argument (behebt Abschneiden bei Sonderzeichen)

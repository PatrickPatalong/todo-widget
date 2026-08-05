# Roadmap

## In Progress

### Themen-Panel
Aufklappbarer Strip der alle Projekte/Themen mit offenen Task-Counts anzeigt. Klick auf ein Thema zeigt die zugehörigen Tasks mit Subtask-Hierarchie.

### Hint-Popup
Klick auf ⓘ zeigt gespeicherte Hints (TaskType, Budgethinweis, Projektplanung) als Popup an. Doppelklick öffnet Bearbeitungsmodus mit Dropdown + Textfeld.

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
- Parser-Port: Overdue-Fix, Fällig-Badge-Fix, Subtask-Support
- Checkboxen: abhaken/aufhaken mit sofortiger todos.md Mutation
- Fortschrittsbalken: offene + erledigte Tasks des Tages
- Quick-Add: neuen Task direkt in todos.md schreiben ohne Claude-Roundtrip
- Desktop-Verknüpfung
- GitHub Repo: https://github.com/PatrickPatalong/todo-widget
- File-Watcher: automatisches Refresh bei Änderungen in todos.md

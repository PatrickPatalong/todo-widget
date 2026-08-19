# ToDo Widget — Features & Voraussetzungen

Ein rahmenloses, immer-im-Vordergrund Desktop-Widget (Electron + React +
TypeScript) für **Windows und macOS**. Es liest und schreibt eine `todos.md` als
einzige Datenquelle und bündelt Aufgabenverwaltung, Themen mit Zeiterfassung,
einen Arbeitszeit-Tracker, Kalender-Integration und KI-gestütztes Journaling in
einem kompakten Overlay.

> Setup, Start je Betriebssystem und Datenordner: siehe [`README.md`](./README.md).
> Architektur, `todos.md`-Format und Konventionen: siehe [`CLAUDE.md`](./CLAUDE.md).

## Voraussetzungen

- **Node.js** (LTS) + **npm** — <https://nodejs.org>
- **Claude CLI** (`claude`) im PATH — für den Chat-Fallback und das zielbasierte
  Journaling. Prüfen mit `claude --version`. Ohne die CLI funktionieren alle
  übrigen Features; nur Chat und Journaling sind dann nicht verfügbar.
- **Optional — Outlook-Kalender-Blocker:** eine eigene Azure App Registration
  (Delegated Scope `Calendars.ReadWrite`, „Allow public client flows" aktiviert)
  und eine `.env` mit `MS_CLIENT_ID` / `MS_TENANT_ID` im Datenordner. Der
  Onboarding-Wizard führt durch die Einrichtung und schreibt die `.env`.

Alles Weitere (Datenordner, Starter-`todos.md`, Journal-Struktur, Journaling-Agent)
legt das Widget beim ersten Start selbst an — kein manuelles Setup nötig.

## Features

### Aufgaben-Liste
- **Heute-Ansicht** mit offenen Heute-Tasks, „Fällig heute", Overdue und einer
  Ablage „Ohne Fälligkeit".
- **Abhaken/Aufhaken** mutiert `todos.md` sofort; abgehakte Heute-Tasks mit Projekt
  wandern automatisch in ihre Projekt-Sektion.
- **On-Hold-Status** als dritter Zustand neben Offen/Erledigt (eigene Sektion,
  fällt aus den aktiven Fälligkeits-Buckets und dem Fortschritts-Nenner).
- **Fortschrittsbalken** über erledigte / gesamte Aufgaben des Tages.
- **Subtasks** bis Ebene 5, mit Parent-Kontext über Subtasks in der Hauptliste.
- **Projekt-Filter** im Header.

### Themen-Panel
- Aufklappbarer Strip mit Projekt-Chips, offenen Task-Counts und
  Subtask-Hierarchie; Parent nur abhakbar, wenn alle Kinder erledigt sind.
- **Hint-Popup** je Thema/Aufgabe (Klick zeigt, Doppelklick editiert).
- **Zeitraum-Hints** als Verlaufsbalken (teal→gelb→coral) mit Heute-Marker.

### Zeiterfassung pro Thema
- Stoppuhr/Play/Pause je Thema (nur ein Timer aktiv), gebuchte Zeit als Hint an
  der Themen-Überschrift, Reset-Button.
- **Auto-Stopp bei Standby:** beim Einschlafen wird die laufende Zeit gebucht.
- **Auto-Resume nach Standby:** beim Aufwachen kommt das Widget groß und zentriert
  in den Vordergrund und fragt, an welchem Thema weitergearbeitet wird.

### Arbeitszeit-Tracker
- Globaler Arbeitstag-Timer als Streifen unter dem Header; **startet automatisch
  beim Öffnen**, Stopp/Start auch per Doppel-Leertaste.
- Ist-Zeit pro Tag, **Wochensaldo Mo–So** gegen 40h (rot bei Überschreitung).
- **Überstunden-Saldo**, kumulativ über alle erfassten Tage; laufender Timer fließt
  live ein.
- **Tageswechsel-Umbuchung** um Mitternacht (Zeit fängt am neuen Tag korrekt bei 0 an).
- Heute-Wert klickbar editierbar (`7:20` / `7h 20m` / `1.5h` / Minuten).
- **Regelmäßige Themen-Abfrage** alle 15 Minuten, solange kein Timer läuft.

### Monatsreport
- Overlay-Kalendergitter mit Tageskacheln (grün/rot je Tages-Saldo), Monats-Navigation
  und Monatssumme.
- Klick auf einen erfassten Tag öffnet ein Detail-Overlay mit Gesamt-Arbeitszeit,
  Tages-Saldo und **Projekt-Aufschlüsselung**.

### Kalender-Blocker (Outlook via MS Graph)
- Ein Klick je Thema legt einen Outlook-Termin an (Start = jetzt − gebuchte Zeit,
  Titel = Thema, Body = heute erledigte Tasks des Themas).
- Anmeldung per Device Flow mit Token-Cache und Silent Refresh; Komfort: Login-Seite
  öffnet automatisch, der User-Code liegt in der Zwischenablage.

### Eingabe & Automation
- **Quick-Add** inline (Hinzufügen / Ändern / Löschen), Multi-Add mit geteiltem
  Thema/Subtask/Fälligkeit.
- **Command-Parser** ohne KI-Roundtrip: `subtask <num> "Text"`, `due <num> today|YYYY-MM-DD`,
  `done <num>`.
- **Chat-Fallback:** unbekannte Eingaben gehen an die Claude CLI.
- **Journaling** erledigter Aufgaben als „Achievements" ins Journal, mit
  task-spezifischer Zuordnung zu gewichteten Zielen. Einzeltag
  (`journal today|yesterday|YYYY-MM-DD`) oder Zeitraum
  (`journal last week|letzte woche|last N days|…`).
- **MS To Do Import** und ein **Dashboard-Wizard** (SAP-Blau-Statusdashboards aus
  `todos.md`).
- Shortcuts: `Ctrl+K` Chat-Fokus, `Ctrl+N` Quick-Add.

### Onboarding-Wizard
- Erststart-Assistent in sechs Schritten: Willkommen → Themen/Projekte → Ziele →
  erste Aufgaben → Kalender-Blocker → Feature-Tour (mit Voraussetzung je Feature).
- Ziele **manuell oder per KI** („Aus Text erzeugen"); der Kalender-Schritt erklärt
  die Azure App Registration und schreibt die `.env`.

### Fenster & System
- Rahmenlos, transparent, Always-on-Top; Drag nur am Header. Fensterposition
  persistiert, mit Fallback auf eine Standardecke bei abgezogenem Monitor.
- Eigenes Taskleisten-Icon und -Identität („ToDo Widget" statt „Electron").
- Settings-Panel für Projektkonfiguration und Ziele mit Gewichtung.

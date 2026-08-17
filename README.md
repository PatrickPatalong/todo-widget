# ToDo Widget

Ein rahmenloses, immer-im-Vordergrund Desktop-Widget (Electron + React +
TypeScript). Es liest und schreibt eine `todos.md` als einzige Datenquelle und
zeigt heutige Aufgaben, Fälligkeiten, Themen mit Zeiterfassung sowie einen
Arbeitszeit-Tracker. Läuft auf **Windows und macOS**, jeweils per Doppelklick.

## Voraussetzungen

- **Node.js** (LTS) + **npm** — <https://nodejs.org>
- **Claude CLI** (`claude`) im PATH — für Chat-Fallback und das zielbasierte
  Journaling. Prüfen mit `claude --version`.
- Optional: eine `.env` (siehe unten) für den Outlook-Kalender-Blocker.

## Installation

```bash
git clone https://github.com/PatrickPatalong/todo-widget.git
cd todo-widget
npm install
npm run build      # kompiliert den Main-Prozess (dist/main) + Renderer
```

## Starten

### Windows (Doppelklick)

Doppelklick auf **`start-widget.vbs`** — startet Vite + Electron ohne sichtbares
Konsolenfenster. Alternativ `start-widget.bat` (mit Fenster). Beide leiten ihren
Pfad automatisch vom Skript-Ort ab, funktionieren also in jedem Ordner.

Für eine Desktop-Verknüpfung: eine `.lnk` auf `wscript.exe` mit Argument dem Pfad
zur `start-widget.vbs` anlegen.

### macOS (Doppelklick)

Einmalig ausführbar machen, dann per Doppelklick im Finder starten:

```bash
chmod +x start-widget.command
```

Doppelklick auf **`start-widget.command`** startet Vite + Electron. Beim ersten
Mal fragt macOS ggf. nach einer Bestätigung (Gatekeeper) → im Finder
Rechtsklick → „Öffnen".

> **Hinweis (Windows/AppLocker):** Auf verwalteten Windows-Rechnern kann ein
> paketierter Prod-Build (unsignierte `.exe`) durch AppLocker blockiert sein.
> Deshalb wird bewusst der Dev-Start (Vite + Electron) genutzt.

## Datenordner

Das Widget verwaltet **einen** Datenordner und legt darin beim ersten Start eine
sinnvolle Struktur an:

```
<Datenordner>/
  todos.md                   Aufgaben (Starter-Datei bei Erststart)
  todo-widget.config.json    Ziele, Themen-Config, Fensterposition
  worklog.json               Arbeitszeit pro Tag
  projectlog.json            Zeit pro Tag + Projekt
  Journal/                   YYYY-MM/YYYY-MM-DD.md (Journal-Einträge)
  .claude/agents/morgan.md   Journaling-Agent (aus Vorlage kopiert)
  .env                       optional (Kalender), vom Nutzer angelegt
```

- **Verteilt (installiert):** der Ordner ist der Benutzer-Datenordner
  (`%APPDATA%\todo-widget` auf Windows, `~/Library/Application Support/todo-widget`
  auf macOS). Kein hartcodierter Pfad — auf jedem Rechner lauffähig.
- **Entwicklung (`npm run dev` / Doppelklick-Start):** der Projekt-Root, damit die
  eigene `todos.md` unverändert bleibt.

Fehlt eine Datei, wird sie automatisch angelegt; das Widget zeigt beim Erststart
einen Empty-State statt einer leeren Fläche.

## Kalender-Blocker (optional)

Für den Outlook-Blocker per Microsoft Graph brauchst du eine **eigene Azure App
Registration** (Delegated Scope `Calendars.ReadWrite`, „Allow public client flows"
aktiviert für den Device Code Flow). Trage die IDs in eine `.env` im Datenordner ein
— oder lass dich vom Onboarding-Wizard (Schritt „Kalender-Blocker") durch die
Einrichtung führen, der die `.env` für dich schreibt:

```
MS_CLIENT_ID=<application-client-id>
MS_TENANT_ID=<directory-tenant-id>
```

`MS_TENANT_ID` ist optional (Default `common`). Die Anmeldung erfolgt beim ersten
Klick auf 📅 per Device Flow; der Token wird lokal zwischengespeichert
(`ms-auth.config.json`).

## Entwicklung

```bash
npm run dev        # Vite (:5173) + Electron mit HMR (Renderer)
npm run build      # Main (tsc) + Renderer (vite build)
```

⚠️ Änderungen am **Main-Prozess** (`src/main/**`) brauchen `npm run build` **und**
einen Electron-Neustart — HMR deckt nur den Renderer ab.

Details zu Architektur, `todos.md`-Format und Konventionen: siehe
[`CLAUDE.md`](./CLAUDE.md).

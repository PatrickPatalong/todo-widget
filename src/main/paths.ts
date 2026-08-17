import { app } from 'electron'
import * as fs from 'fs'

// Where the widget's data files (todos.md, worklog.json, config, Journal, ...) live.
// Dev: the project root (app.getAppPath()) — the author's existing todos.md stays
//      unchanged.
// Packaged/distributed: a per-user, per-machine folder (userData → %APPDATA%\todo-widget
//      on Windows, ~/Library/Application Support/todo-widget on macOS). No hardcoded
//      path, so the widget is portable to any colleague's machine.
export function dataDir(): string {
  const dir = app.isPackaged ? app.getPath('userData') : app.getAppPath()
  fs.mkdirSync(dir, { recursive: true }) // idempotent — guarantees the folder exists
  return dir
}

import { app } from 'electron'

// Where the widget's data files (todos.md, worklog.json, config) live.
// Dev: the project root (app.getAppPath()). Packaged: a fixed project folder,
// since getAppPath() would point inside the read-only app.asar.
const PROJECT_DIR = 'C:\\Users\\I759500\\Desktop\\Private Projekte\\ToDo Widget'

export function dataDir(): string {
  return app.isPackaged ? PROJECT_DIR : app.getAppPath()
}

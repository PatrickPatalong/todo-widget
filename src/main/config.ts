import * as fs from 'fs'
import * as path from 'path'
import { app } from 'electron'
import { WidgetConfig } from '../shared/types'

function configPath(): string {
  return path.join(app.getAppPath(), 'todo-widget.config.json')
}

const defaults: WidgetConfig = {
  left: -1,
  top: -1,
  width: 400,
  height: 600,
  themenExpanded: false,
  noDueDateExpanded: false,
}

export function loadConfig(): WidgetConfig {
  try {
    if (fs.existsSync(configPath())) {
      const raw = fs.readFileSync(configPath(), 'utf-8')
      const json = JSON.parse(raw)
      // Support both camelCase (new) and PascalCase (legacy PS1 config)
      return {
        ...defaults,
        left:              json.left              ?? json.Left              ?? defaults.left,
        top:               json.top               ?? json.Top               ?? defaults.top,
        width:             json.width             ?? json.Width             ?? defaults.width,
        height:            json.height            ?? json.Height            ?? defaults.height,
        themenExpanded:    json.themenExpanded    ?? json.ThemenExpanded    ?? defaults.themenExpanded,
        noDueDateExpanded: json.noDueDateExpanded ?? json.NoDueDateExpanded ?? defaults.noDueDateExpanded,
      }
    }
  } catch {}
  return { ...defaults }
}

export function saveConfig(cfg: Partial<WidgetConfig>): void {
  const current = loadConfig()
  fs.writeFileSync(configPath(), JSON.stringify({ ...current, ...cfg }, null, 2), 'utf-8')
}

import * as fs from 'fs'
import * as path from 'path'
import { WidgetConfig } from '../../shared/types'

const configPath = path.join(__dirname, '..', '..', 'todo-widget.config.json')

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
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, 'utf-8')
      return { ...defaults, ...JSON.parse(raw) }
    }
  } catch {}
  return { ...defaults }
}

export function saveConfig(cfg: Partial<WidgetConfig>): void {
  const current = loadConfig()
  fs.writeFileSync(configPath, JSON.stringify({ ...current, ...cfg }, null, 2), 'utf-8')
}

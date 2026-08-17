import * as fs from 'fs'
import * as path from 'path'
import { FullWidgetConfig, ThemaConfig, ZielEntry } from '../shared/types'
import { dataDir } from './paths'

function configPath(): string {
  return path.join(dataDir(), 'todo-widget.config.json')
}

const defaults: FullWidgetConfig = {
  left: -1,
  top: -1,
  width: 400,
  height: 600,
  themenExpanded: false,
  noDueDateExpanded: false,
  alwaysOnTop: true,
  accentColor: '#5599FF',
  themenConfig: {},
  ziele: [],
  onboarded: false,
}

export function loadConfig(): FullWidgetConfig {
  try {
    if (fs.existsSync(configPath())) {
      const raw = fs.readFileSync(configPath(), 'utf-8')
      const json = JSON.parse(raw)

      const themenConfig: Record<string, ThemaConfig> = {}
      if (json.themenConfig && typeof json.themenConfig === 'object') {
        for (const [key, val] of Object.entries(json.themenConfig)) {
          if (val && typeof val === 'object') {
            const v = val as Record<string, unknown>
            themenConfig[key] = {
              visible: typeof v.visible === 'boolean' ? v.visible : true,
              color:   typeof v.color   === 'string'  ? v.color   : '',
            }
          }
        }
      }

      const ziele: ZielEntry[] = []
      if (Array.isArray(json.ziele)) {
        for (const entry of json.ziele) {
          if (entry && typeof entry === 'object') {
            const e = entry as Record<string, unknown>
            ziele.push({
              id:           typeof e.id     === 'string' ? e.id     : '',
              system:       (e.system === 'Performance' || e.system === 'T2' || e.system === 'Custom')
                              ? e.system : 'Custom',
              name:         typeof e.name   === 'string' ? e.name   : '',
              weight:       typeof e.weight === 'number' ? e.weight : 0,
              linkedThemen: Array.isArray(e.linkedThemen)
                              ? (e.linkedThemen as unknown[]).filter((t): t is string => typeof t === 'string')
                              : [],
              notes:        typeof e.notes  === 'string' ? e.notes  : '',
            })
          }
        }
      }

      return {
        ...defaults,
        left:              json.left              ?? json.Left              ?? defaults.left,
        top:               json.top               ?? json.Top               ?? defaults.top,
        width:             json.width             ?? json.Width             ?? defaults.width,
        height:            json.height            ?? json.Height            ?? defaults.height,
        themenExpanded:    json.themenExpanded    ?? json.ThemenExpanded    ?? defaults.themenExpanded,
        noDueDateExpanded: json.noDueDateExpanded ?? json.NoDueDateExpanded ?? defaults.noDueDateExpanded,
        alwaysOnTop:       typeof json.alwaysOnTop === 'boolean' ? json.alwaysOnTop : defaults.alwaysOnTop,
        accentColor:       typeof json.accentColor === 'string' ? json.accentColor : defaults.accentColor,
        themenConfig,
        ziele,
        onboarded:         json.onboarded === true,
      }
    }
  } catch {}
  return { ...defaults }
}

export function saveConfig(cfg: Partial<FullWidgetConfig>): void {
  const current = loadConfig()
  fs.writeFileSync(configPath(), JSON.stringify({ ...current, ...cfg }, null, 2), 'utf-8')
}

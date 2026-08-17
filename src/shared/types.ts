export interface Task {
  number: string
  text: string
  status: string
  section: string
  project: string
  isDone: boolean
  isDoneToday: boolean
  isOnHold: boolean
  doneDate: string
  dueDate: string
  hints: string[]
  isParentLabel?: boolean
}

export interface Thema {
  thema: string
  projekt: string
  openCount: number
  tasks: Task[]
  hints: string[]
}

export interface ParseResult {
  heute: Task[]
  dueToday: Task[]
  dueThisWeek: Task[]
  overdue: Task[]
  noDueDate: Task[]
  onHold: Task[]
  doneToday: Task[]
  allTasks: Record<string, Task>
  themen: Thema[]
}

export interface WidgetConfig {
  left: number
  top: number
  width: number
  height: number
  themenExpanded: boolean
  noDueDateExpanded: boolean
  alwaysOnTop: boolean
}

export interface ThemaConfig {
  visible: boolean
  color: string
}

export interface ZielEntry {
  id: string
  system: 'Performance' | 'T2' | 'Custom'
  name: string
  weight: number
  linkedThemen: string[]
  notes: string
}

export interface ExcelRow {
  name: string
  system: 'Performance' | 'T2' | 'Custom' | 'Skip'
  weight: number
  notes: string
}

export interface FullWidgetConfig extends WidgetConfig {
  accentColor: string
  themenConfig: Record<string, ThemaConfig>
  ziele: ZielEntry[]
  onboarded: boolean
}

export type IpcChannel =
  | 'todos:load'
  | 'todos:setDone'
  | 'todos:setOpen'
  | 'todos:setHints'
  | 'config:load'
  | 'config:save'
  | 'claude:send'
  | 'window:close'
  | 'window:collapse'
  | 'themen:add'
  | 'themen:delete'
  | 'themen:rename'
  | 'dialog:openFile'
  | 'dialog:saveFile'
  | 'excel:parse'

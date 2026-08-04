export interface Task {
  number: string
  text: string
  status: string
  section: string
  project: string
  isDone: boolean
  isDoneToday: boolean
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
}

export interface ParseResult {
  heute: Task[]
  dueToday: Task[]
  dueThisWeek: Task[]
  overdue: Task[]
  noDueDate: Task[]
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

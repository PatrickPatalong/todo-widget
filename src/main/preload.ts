import { contextBridge, ipcRenderer } from 'electron'
import type { FullWidgetConfig } from '../shared/types'

contextBridge.exposeInMainWorld('api', {
  loadTodos:   ()                                              => ipcRenderer.invoke('todos:load'),
  bootstrapError: ()                                           => ipcRenderer.invoke('app:bootstrapError'),
  dataPaths:   ()                                              => ipcRenderer.invoke('app:dataPaths'),
  setDone:     (num: string, section: string)                 => ipcRenderer.invoke('todos:setDone', num, section),
  setOpen:     (num: string, section: string)                 => ipcRenderer.invoke('todos:setOpen', num, section),
  setHold:     (num: string, section: string)                 => ipcRenderer.invoke('todos:setHold', num, section),
  setResume:   (num: string, section: string)                 => ipcRenderer.invoke('todos:setResume', num, section),
  setHints:    (num: string, section: string, hints: string[]) => ipcRenderer.invoke('todos:setHints', num, section, hints),
  addTask:     (opts: { text: string; project?: string; subtaskOf?: string; dueDate?: string; section?: string }) => ipcRenderer.invoke('todos:addTask', opts),
  deleteTask:  (taskNumber: string)                                                              => ipcRenderer.invoke('todos:deleteTask', taskNumber),
  setDueDate:  (taskNumber: string, dateStr: string)                                             => ipcRenderer.invoke('todos:setDueDate', taskNumber, dateStr),
  setTaskText: (taskNumber: string, text: string)                                                => ipcRenderer.invoke('todos:setText', taskNumber, text),
  loadConfig:  ()                                              => ipcRenderer.invoke('config:load'),
  saveConfig:  (cfg: Partial<FullWidgetConfig>)               => ipcRenderer.invoke('config:save', cfg),
  writeEnv:    (values: Record<string, string>)              => ipcRenderer.invoke('env:write', values),
  loadWorklog: ()                                              => ipcRenderer.invoke('worklog:load'),
  addWorklogMinutes: (date: string, minutes: number)          => ipcRenderer.invoke('worklog:addMinutes', date, minutes),
  setWorklogMinutes: (date: string, minutes: number)          => ipcRenderer.invoke('worklog:setMinutes', date, minutes),
  loadProjectlog: ()                                          => ipcRenderer.invoke('projectlog:load'),
  addProjectlogMinutes: (date: string, projekt: string, minutes: number) => ipcRenderer.invoke('projectlog:addMinutes', date, projekt, minutes),
  sendClaude:  (msg: string)                                  => ipcRenderer.invoke('claude:send', msg),
  closeWindow: ()                                              => ipcRenderer.send('window:close'),
  collapse:    (v: boolean)                                    => ipcRenderer.send('window:collapse', v),
  focusForPrompt:   ()                                         => ipcRenderer.send('window:focusForPrompt'),
  restoreAfterPrompt: ()                                       => ipcRenderer.send('window:restoreAfterPrompt'),
  onTodosUpdated: (cb: (data: unknown) => void) => {
    ipcRenderer.on('todos:updated', (_e, data) => cb(data))
    return () => ipcRenderer.removeAllListeners('todos:updated')
  },
  addThema:       (thema: string, projekt: string)            => ipcRenderer.invoke('themen:add', thema, projekt),
  deleteThema:    (thema: string)                             => ipcRenderer.invoke('themen:delete', thema),
  renameThema:    (oldName: string, newName: string)          => ipcRenderer.invoke('themen:rename', oldName, newName),
  setThemaHints:  (projekt: string, hints: string[])          => ipcRenderer.invoke('themen:setHints', projekt, hints),
  openFileDialog: (filters: unknown)                          => ipcRenderer.invoke('dialog:openFile', filters),
  saveFileDialog: (defaultPath: string, filters: unknown)     => ipcRenderer.invoke('dialog:saveFile', defaultPath, filters),
  parseExcel:     (filePath: string)                          => ipcRenderer.invoke('excel:parse', filePath),
  createCalendarBlocker: (input: { subject: string; bodyText: string; startISO: string; endISO: string; timeZone: string }) => ipcRenderer.invoke('calendar:createBlocker', input),
  setManualToken: (token: string)                            => ipcRenderer.invoke('calendar:setManualToken', token),
  onDeviceCode: (cb: (info: { message: string }) => void) => {
    ipcRenderer.on('calendar:deviceCode', (_e, info) => cb(info))
    return () => ipcRenderer.removeAllListeners('calendar:deviceCode')
  },
  onPowerSuspend: (cb: () => void) => {
    ipcRenderer.on('power:suspend', () => cb())
    return () => ipcRenderer.removeAllListeners('power:suspend')
  },
  onPowerResume: (cb: () => void) => {
    ipcRenderer.on('power:resume', () => cb())
    return () => ipcRenderer.removeAllListeners('power:resume')
  },
})

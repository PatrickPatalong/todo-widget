import { contextBridge, ipcRenderer } from 'electron'
import type { WidgetConfig } from '../shared/types'

contextBridge.exposeInMainWorld('api', {
  loadTodos:   ()                                              => ipcRenderer.invoke('todos:load'),
  setDone:     (num: string, section: string)                 => ipcRenderer.invoke('todos:setDone', num, section),
  setOpen:     (num: string, section: string)                 => ipcRenderer.invoke('todos:setOpen', num, section),
  setHints:    (num: string, section: string, hints: string[]) => ipcRenderer.invoke('todos:setHints', num, section, hints),
  addTask:     (text: string)                                  => ipcRenderer.invoke('todos:addTask', text),
  loadConfig:  ()                                              => ipcRenderer.invoke('config:load'),
  saveConfig:  (cfg: Partial<WidgetConfig>)                   => ipcRenderer.invoke('config:save', cfg),
  sendClaude:  (msg: string)                                  => ipcRenderer.invoke('claude:send', msg),
  closeWindow: ()                                              => ipcRenderer.send('window:close'),
  collapse:    (v: boolean)                                    => ipcRenderer.send('window:collapse', v),
  onTodosUpdated: (cb: (data: unknown) => void) => {
    ipcRenderer.on('todos:updated', (_e, data) => cb(data))
    return () => ipcRenderer.removeAllListeners('todos:updated')
  },
})

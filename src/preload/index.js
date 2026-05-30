import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const devdashAPI = {
  getPlugins: () => ipcRenderer.invoke('api:getPlugins'),
  runExternal: (path) => ipcRenderer.send('api:runExternal', path),
  getConfig: () => ipcRenderer.invoke('api:getConfig'),
  setConfig: (config) => ipcRenderer.invoke('api:setConfig', config),
  addShortcut: (path, name) => ipcRenderer.invoke('api:addShortcut', path, name),
  selectAndSaveBg: () => ipcRenderer.invoke('api:selectAndSaveBg'),
  getFilePath: (file) => {
    if (webUtils && webUtils.getPathForFile) {
      return webUtils.getPathForFile(file)
    }
    return file.path
  },
  deletePlugin: (dirPath) => ipcRenderer.invoke('api:deletePlugin', dirPath),
  theme: {
    apply: (themeId) => ipcRenderer.invoke('api:theme:apply', themeId),
    getCurrent: () => ipcRenderer.invoke('api:theme:getCurrent'),
    list: () => ipcRenderer.invoke('api:theme:list'),
    reset: () => ipcRenderer.invoke('api:theme:reset')
  },
  widget: {
    show: (widgetId) => ipcRenderer.invoke('api:widget:show', widgetId),
    hide: (widgetId) => ipcRenderer.invoke('api:widget:hide', widgetId),
    list: () => ipcRenderer.invoke('api:widget:list'),
    setPosition: (widgetId, position) =>
      ipcRenderer.invoke('api:widget:setPosition', widgetId, position)
  },
  service: {
    start: (serviceId) => ipcRenderer.invoke('api:service:start', serviceId),
    stop: (serviceId) => ipcRenderer.invoke('api:service:stop', serviceId),
    list: () => ipcRenderer.invoke('api:service:list'),
    getStatus: (serviceId) => ipcRenderer.invoke('api:service:getStatus', serviceId)
  },
  i18n: {
    t: (key, params) => ipcRenderer.invoke('api:i18n:t', key, params),
    setLocale: (locale) => ipcRenderer.invoke('api:i18n:setLocale', locale),
    getLocale: () => ipcRenderer.invoke('api:i18n:getLocale'),
    getAvailableLocales: () => ipcRenderer.invoke('api:i18n:getAvailableLocales')
  },
  notifications: {
    show: (options) => ipcRenderer.invoke('api:notifications:show', options),
    close: (id) => ipcRenderer.invoke('api:notifications:close', id)
  },
  plugin: {
    install: (packagePath) => ipcRenderer.invoke('api:plugin:install', packagePath),
    export: (pluginDir, exportPath) =>
      ipcRenderer.invoke('api:plugin:export', pluginDir, exportPath),
    listPackages: () => ipcRenderer.invoke('api:plugin:listPackages'),
    selectAndInstall: () => ipcRenderer.invoke('api:plugin:selectAndInstall')
  }
}

const windowControls = {
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  onMaximizedChange: (callback) => {
    const handler = (event, isMaximized) => callback(isMaximized)
    ipcRenderer.on('window:maximized-changed', handler)
    return () => ipcRenderer.removeListener('window:maximized-changed', handler)
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('devdashAPI', devdashAPI)
    contextBridge.exposeInMainWorld('windowControls', windowControls)
  } catch (error) {
    console.error(error)
  }
} else {
  window.electron = electronAPI
  window.devdashAPI = devdashAPI
  window.windowControls = windowControls
}

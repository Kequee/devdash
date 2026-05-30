import { app, BrowserWindow, shell, ipcMain, Tray, Menu, globalShortcut, dialog } from 'electron'
import { pathToFileURL } from 'url'
import path from 'path'
import fs from 'fs'
import { exec } from 'child_process'
import crypto from 'crypto'
import ConfigManager from './configManager.js'
import { quickScanPlugins, isNativeScannerAvailable } from '../native/pluginScannerAdapter.js'

// 全局核心变量
let mainWindow = null
let tray = null
app.isQuiting = false

// 单例锁限制 (防止多开)
const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      if (!mainWindow.isVisible()) mainWindow.show()
      mainWindow.focus()
    }
  })

  // 配置管理器 (持久化热键与开机自启)
  const configManager = new ConfigManager(app)

  function getConfig() {
    return configManager.getConfig()
  }

  function saveConfig(newConfig) {
    const configResult = configManager.saveConfig(newConfig)
    if (!configResult) return { success: false, hotkeyRegistered: false }

    globalShortcut.unregisterAll()
    let hotkeyRegistered = false
    if (newConfig.hotkey) {
      try {
        globalShortcut.register(newConfig.hotkey, () => {
          toggleWindow()
        })
        hotkeyRegistered = true
      } catch (err) {
        console.error('❌ 热键注册失败:', err)
      }
    }
    return { success: true, hotkeyRegistered }
  }

  // 窗口控制与生命周期
  function toggleWindow() {
    if (!mainWindow || mainWindow.isDestroyed()) {
      createWindow()
      return
    }
    if (mainWindow.isVisible()) {
      mainWindow.hide()
    } else {
      mainWindow.show()
      mainWindow.focus()
    }
  }

  function minimizeWindow() {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.minimize()
    }
  }

  function maximizeWindow() {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize()
      } else {
        mainWindow.maximize()
      }
    }
  }

  function closeWindow() {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.close()
    }
  }

  function isMaximized() {
    if (mainWindow && !mainWindow.isDestroyed()) {
      return mainWindow.isMaximized()
    }
    return false
  }

  function createWindow() {
    // 窗口创建时使用更轻量的配置
    mainWindow = new BrowserWindow({
      width: 900,
      height: 670,
      minWidth: 600,
      minHeight: 400,
      show: false,
      autoHideMenuBar: true,
      frame: false,
      titleBarStyle: 'hidden',
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        sandbox: false,
        webSecurity: false,
        backgroundThrottling: false,
        hardwareAcceleration: true
      }
    })

    mainWindow.once('ready-to-show', () => {
      setTimeout(() => {
        mainWindow.show()
      }, 100)
    })

    mainWindow.on('maximize', () => {
      mainWindow.webContents.send('window:maximized-changed', true)
    })

    mainWindow.on('unmaximize', () => {
      mainWindow.webContents.send('window:maximized-changed', false)
    })

    mainWindow.on('close', (event) => {
      if (!app.isQuiting) {
        event.preventDefault()
        mainWindow.hide()
      }
    })

    mainWindow.webContents.setWindowOpenHandler((details) => {
      shell.openExternal(details.url)
      return { action: 'deny' }
    })

    if (process.env['ELECTRON_RENDERER_URL']) {
      mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
    } else {
      mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
    }
  }

  // 插件扫描器引擎 (Manifest 驱动)
  let cachedPlugins = null
  let lastScanTime = 0
  let lastPluginsHash = ''
  let pluginFileStats = new Map()
  let devdashPackageCache = new Map()
  let devdashScanComplete = false
  const SCAN_INTERVAL = 10000
  const MIN_SCAN_INTERVAL = 1000

  async function scanPlugins(lazy = false) {
    const startTime = performance.now()
    const now = Date.now()

    if (cachedPlugins && now - lastScanTime < SCAN_INTERVAL) {
      const endTime = performance.now()
      if (process.env.NODE_ENV === 'development') {
        console.log(`[性能监控] 插件扫描（缓存命中）: ${(endTime - startTime).toFixed(2)}ms`)
      }
      return cachedPlugins
    }

    if (now - lastScanTime < MIN_SCAN_INTERVAL) {
      const endTime = performance.now()
      if (process.env.NODE_ENV === 'development') {
        console.log(`[性能监控] 插件扫描（频率限制）: ${(endTime - startTime).toFixed(2)}ms`)
      }
      return cachedPlugins || []
    }

    let pluginList = []
    try {
      const pluginsDir = path.join(__dirname, '../../plugins')
      if (!fs.existsSync(pluginsDir)) {
        cachedPlugins = []
        lastScanTime = now
        lastPluginsHash = ''
        pluginFileStats.clear()
        return []
      }

      const folders = await fs.promises.readdir(pluginsDir)
      const devdashFiles = folders.filter((f) => f.endsWith('.devdash'))
      const regularFolders = folders.filter((f) => !f.endsWith('.devdash') && !f.startsWith('.'))

      const allPlugins = [...regularFolders, ...devdashFiles]
      const currentHash = allPlugins.sort().join('-')

      let needsRescan = !cachedPlugins || currentHash !== lastPluginsHash

      if (!needsRescan) {
        for (const folder of regularFolders) {
          const manifestPath = path.join(pluginsDir, folder, 'manifest.json')
          if (fs.existsSync(manifestPath)) {
            const stat = await fs.promises.stat(manifestPath)
            const mtime = stat.mtimeMs
            const lastMtime = pluginFileStats.get(folder)
            if (!lastMtime || mtime > lastMtime) {
              needsRescan = true
              break
            }
          }
        }
      }

      if (!needsRescan && cachedPlugins) {
        lastScanTime = now
        return cachedPlugins
      }

      if (isNativeScannerAvailable() && !lazy) {
        const quickScanResult = await quickScanPlugins(pluginsDir, { timeout: 3000 })
        if (quickScanResult.success && process.env.NODE_ENV === 'development') {
          console.log(
            `[性能监控] C++ 快速扫描: ${quickScanResult.scanTimeMs.toFixed(2)}ms, 发现 ${quickScanResult.count} 个插件`
          )
        }
      }

      const folderPlugins = []

      for (const folder of regularFolders) {
        const plugin = await pluginPackageManager.parsePluginFolder(
          path.join(pluginsDir, folder),
          folder
        )
        if (plugin) folderPlugins.push(plugin)
      }

      for (const pkgFile of devdashFiles) {
        if (!lazy) {
          const plugin = await pluginPackageManager.parseDevdashPackage(
            path.join(pluginsDir, pkgFile),
            pkgFile
          )
          if (plugin) folderPlugins.push(plugin)
        }
      }

      pluginList = folderPlugins
      cachedPlugins = pluginList
      lastScanTime = now
      lastPluginsHash = currentHash

      if (lazy && devdashFiles.length > 0 && !devdashScanComplete) {
        devdashScanComplete = true
        ;(async () => {
          for (const pkgFile of devdashFiles) {
            try {
              const plugin = await pluginPackageManager.parseDevdashPackage(
                path.join(pluginsDir, pkgFile),
                pkgFile
              )
              if (plugin) {
                cachedPlugins = cachedPlugins || []
                const existingIndex = cachedPlugins.findIndex((p) => p.id === plugin.id)
                if (existingIndex >= 0) {
                  cachedPlugins[existingIndex] = plugin
                } else {
                  cachedPlugins.push(plugin)
                }
              }
            } catch (err) {
              console.error(`❌ 后台加载包失败: ${pkgFile}`, err)
            }
          }
          if (process.env.NODE_ENV === 'development') {
            console.log(`[性能监控] .devdash 包后台加载完成`)
          }
        })()
      }
    } catch (err) {
      console.error('❌ 扫描插件目录发生严重错误:', err)
    } finally {
      const endTime = performance.now()
      if (process.env.NODE_ENV === 'development') {
        console.log(
          `[性能监控] 插件扫描（完整扫描）: ${(endTime - startTime).toFixed(2)}ms, 发现 ${(cachedPlugins || pluginList).length} 个插件`
        )
      }
    }

    return [...(cachedPlugins || pluginList)]
  }

  function clearPluginCache() {
    cachedPlugins = null
    lastScanTime = 0
    lastPluginsHash = ''
    pluginFileStats.clear()
    devdashPackageCache.clear()
    devdashScanComplete = false
  }

  class PluginPackageManager {
    constructor() {
      this.packagesDir = path.join(app.getPath('userData'), 'plugin-packages')
      this.extractedDir = path.join(app.getPath('userData'), 'extracted-plugins')
      this.ensureDirs()
    }

    ensureDirs() {
      if (!fs.existsSync(this.packagesDir)) {
        fs.mkdirSync(this.packagesDir, { recursive: true })
      }
      if (!fs.existsSync(this.extractedDir)) {
        fs.mkdirSync(this.extractedDir, { recursive: true })
      }
    }

    async parseDevdashPackage(packagePath, packageName) {
      try {
        const stats = fs.statSync(packagePath)
        const mtime = stats.mtimeMs
        const lastMtime = pluginFileStats.get(packageName)

        if (lastMtime && mtime === lastMtime) {
          const cached = devdashPackageCache.get(packagePath)
          if (cached) {
            return cached
          }
        }

        pluginFileStats.set(packageName, mtime)

        const tempExtractDir = path.join(this.extractedDir, `extract_${Date.now()}`)
        await this.extractPackage(packagePath, tempExtractDir)

        const manifest = await this.parsePluginFolder(
          tempExtractDir,
          packageName.replace('.devdash', '')
        )
        manifest.packagePath = packagePath
        manifest.isPackage = true
        manifest.packageSize = stats.size

        devdashPackageCache.set(packagePath, manifest)
        fs.rmSync(tempExtractDir, { recursive: true, force: true })
        return manifest
      } catch (error) {
        console.error(`❌ 解析插件包 ${packageName} 失败:`, error)
        return null
      }
    }

    async parsePluginFolder(pluginDir, folderName) {
      const manifestPath = path.join(pluginDir, 'manifest.json')

      if (!fs.existsSync(manifestPath)) {
        return null
      }

      try {
        const stat = await fs.promises.stat(manifestPath)
        pluginFileStats.set(folderName, stat.mtimeMs)

        const manifestContent = await fs.promises.readFile(manifestPath, 'utf-8')
        const manifest = JSON.parse(manifestContent)
        if (!manifest.id) manifest.id = folderName

        manifest.pluginDirPath = pluginDir

        if (manifest.icon) {
          const iconFullPath = path.join(pluginDir, manifest.icon)
          if (fs.existsSync(iconFullPath)) {
            const ext = path.extname(manifest.icon).toLowerCase().replace('.', '')
            const mimeType = ext === 'svg' ? 'image/svg+xml' : `image/${ext}`
            const iconData = await fs.promises.readFile(iconFullPath)
            const base64Data = iconData.toString('base64')
            manifest.iconPath = `data:${mimeType};base64,${base64Data}`
          } else {
            manifest.iconPath = ''
          }
        } else {
          manifest.iconPath = ''
        }

        if (manifest.type === 'tool' || manifest.type === 'widget' || manifest.type === 'service') {
          const mainFile = manifest.main || 'index.html'
          const rawIndexPath = path.join(pluginDir, mainFile)
          manifest.indexPath = `file:///${rawIndexPath.replace(/\\/g, '/')}`
        }

        if (manifest.type === 'theme' && manifest.style) {
          const stylePath = path.join(pluginDir, manifest.style)
          if (fs.existsSync(stylePath)) {
            const styleContent = await fs.promises.readFile(stylePath, 'utf-8')
            manifest.styleContent = styleContent
          }
        }

        if (manifest.type === 'service' && manifest.service) {
          const servicePath = path.join(pluginDir, manifest.service)
          if (fs.existsSync(servicePath)) {
            const serviceContent = await fs.promises.readFile(servicePath, 'utf-8')
            manifest.serviceContent = serviceContent
          }
        }

        if (manifest.type === 'widget' && manifest.widget) {
          const widgetPath = path.join(pluginDir, manifest.widget)
          manifest.widgetPath = `file:///${widgetPath.replace(/\\/g, '/')}`
        }

        return manifest
      } catch (error) {
        console.error(`❌ 解析插件 ${folderName} 失败:`, error)
        return null
      }
    }

    async readPackage(packagePath) {
      try {
        const stats = fs.statSync(packagePath)
        if (!packagePath.toLowerCase().endsWith('.devdash')) {
          return { success: false, error: 'Invalid package format, expected .devdash' }
        }

        const fileName = path.basename(packagePath, '.devdash')
        const tempExtractDir = path.join(this.extractedDir, `${fileName}_${Date.now()}`)

        await this.extractPackage(packagePath, tempExtractDir)

        const manifestPath = path.join(tempExtractDir, 'manifest.json')
        if (!fs.existsSync(manifestPath)) {
          fs.rmSync(tempExtractDir, { recursive: true, force: true })
          return { success: false, error: 'manifest.json not found in package' }
        }

        const manifestContent = await fs.promises.readFile(manifestPath, 'utf-8')
        const manifest = JSON.parse(manifestContent)

        const packageInfo = {
          manifest,
          extractPath: tempExtractDir,
          packagePath,
          size: stats.size,
          createdAt: stats.birthtime,
          modifiedAt: stats.mtime
        }

        return { success: true, package: packageInfo }
      } catch (error) {
        console.error('❌ Read package error:', error)
        return { success: false, error: error.message }
      }
    }

    async extractPackage(zipPath, destDir) {
      return new Promise((resolve, reject) => {
        try {
          fs.mkdirSync(destDir, { recursive: true })
          const extract = require('extract-zip')
          extract(zipPath, { dir: destDir })
            .then(() => resolve())
            .catch(reject)
        } catch (error) {
          if (error.code === 'MODULE_NOT_FOUND') {
            this.extractTarGz(zipPath, destDir).then(resolve).catch(reject)
          } else {
            reject(error)
          }
        }
      })
    }

    async extractTarGz(tarPath, destDir) {
      const tar = require('tar')
      await tar.extract({
        file: tarPath,
        cwd: destDir
      })
    }

    async installPackage(packageInfo) {
      try {
        const pluginId = packageInfo.manifest.id || path.basename(packageInfo.extractPath)
        const installDir = path.join(__dirname, '../../plugins', pluginId)

        if (fs.existsSync(installDir)) {
          fs.rmSync(installDir, { recursive: true, force: true })
        }

        fs.mkdirSync(path.dirname(installDir), { recursive: true })
        this.copyRecursive(packageInfo.extractPath, installDir)

        fs.rmSync(packageInfo.extractPath, { recursive: true, force: true })

        clearPluginCache()
        return { success: true, installPath: installDir }
      } catch (error) {
        console.error('❌ Install package error:', error)
        return { success: false, error: error.message }
      }
    }

    copyRecursive(src, dest) {
      if (!fs.existsSync(src)) return
      const stat = fs.statSync(src)
      if (stat.isDirectory()) {
        fs.mkdirSync(dest, { recursive: true })
        for (const child of fs.readdirSync(src)) {
          this.copyRecursive(path.join(src, child), path.join(dest, child))
        }
      } else {
        fs.copyFileSync(src, dest)
      }
    }

    async exportPlugin(pluginDir, exportPath) {
      try {
        const manifestPath = path.join(pluginDir, 'manifest.json')
        if (!fs.existsSync(manifestPath)) {
          return { success: false, error: 'manifest.json not found' }
        }

        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))
        const pluginName = manifest.name || path.basename(pluginDir)
        const finalPath = exportPath || path.join(this.packagesDir, `${pluginName}.devdash`)

        await this.createPackage(pluginDir, finalPath)
        return { success: true, path: finalPath }
      } catch (error) {
        console.error('❌ Export plugin error:', error)
        return { success: false, error: error.message }
      }
    }

    async createPackage(pluginDir, destPath) {
      try {
        const archiver = require('archiver')

        const output = fs.createWriteStream(destPath)
        const archive = archiver('zip', { zlib: { level: 9 } })

        await new Promise((resolve, reject) => {
          output.on('close', resolve)
          archive.on('error', reject)
          archive.pipe(output)
          archive.directory(pluginDir, false)
          archive.finalize()
        })

        return { success: true, path: destPath }
      } catch (error) {
        if (error.code === 'MODULE_NOT_FOUND') {
          const tar = require('tar')
          await tar.create(
            {
              file: destPath,
              cwd: pluginDir,
              gzip: true
            },
            fs.readdirSync(pluginDir)
          )
          return { success: true, path: destPath }
        }
        return { success: false, error: error.message }
      }
    }

    getPackages() {
      try {
        if (!fs.existsSync(this.packagesDir)) return []
        return fs
          .readdirSync(this.packagesDir)
          .filter((f) => f.endsWith('.devdash'))
          .map((f) => {
            const fullPath = path.join(this.packagesDir, f)
            const stats = fs.statSync(fullPath)
            return {
              name: f,
              path: fullPath,
              size: stats.size,
              created: stats.birthtime
            }
          })
      } catch {
        return []
      }
    }
  }

  const pluginPackageManager = new PluginPackageManager()

  let activeWidgets = new Map()
  let activeServices = new Map()
  let currentTheme = null

  function getThemes() {
    const plugins = cachedPlugins || []
    return plugins.filter((p) => p.type === 'theme')
  }

  function getWidgets() {
    const plugins = cachedPlugins || []
    return plugins.filter((p) => p.type === 'widget')
  }

  function getServices() {
    const plugins = cachedPlugins || []
    return plugins.filter((p) => p.type === 'service')
  }

  // IPC 通信路由 (严格平级，绝无嵌套)

  // [获取插件列表]
  ipcMain.handle('api:getPlugins', () => scanPlugins(true))

  // [获取系统配置]
  ipcMain.handle('api:getConfig', () => getConfig())

  // [保存系统配置]
  ipcMain.handle('api:setConfig', (event, newConfig) => {
    return saveConfig(newConfig)
  })

  // [原生选取并保存壁纸]
  ipcMain.handle('api:selectAndSaveBg', async () => {
    try {
      const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
        title: '选择自定义背景',
        filters: [{ name: '图片文件', extensions: ['jpg', 'png', 'jpeg', 'gif', 'webp'] }],
        properties: ['openFile']
      })

      if (canceled || filePaths.length === 0) return { success: false, canceled: true }

      const sourcePath = filePaths[0]
      const userDataPath = app.getPath('userData')
      const ext = path.extname(sourcePath)
      const targetPath = path.join(userDataPath, `custom-bg${ext}`)

      fs.copyFileSync(sourcePath, targetPath)
      const safeUrl = pathToFileURL(targetPath).href

      return { success: true, url: safeUrl }
    } catch (e) {
      console.error('❌ 拷贝背景图片失败:', e)
      return { success: false, error: e.message }
    }
  })

  // [处理拖拽外部应用并生成插件]
  ipcMain.handle('api:addShortcut', async (event, targetPath, name) => {
    try {
      let realPath = targetPath

      // 解析 .lnk 获取真正路径（仅 Windows）
      if (process.platform === 'win32' && targetPath.toLowerCase().endsWith('.lnk')) {
        try {
          const shortcutDetails = shell.readShortcutLink(targetPath)
          realPath = shortcutDetails.target
        } catch (err) {
          console.error('❌ 解析 lnk 失败，将使用原路径:', err)
        }
      }

      const pluginsDir = path.join(__dirname, '../../plugins')
      if (!fs.existsSync(pluginsDir)) fs.mkdirSync(pluginsDir, { recursive: true })

      const id = crypto.randomBytes(4).toString('hex')
      const folderName = `shortcut_${id}`
      const targetDir = path.join(pluginsDir, folderName)
      fs.mkdirSync(targetDir)

      // 提取官方高清图标
      let iconFileName = ''
      try {
        const nativeImage = await app.getFileIcon(realPath, { size: 'large' })
        const iconBuffer = nativeImage.toPNG()
        iconFileName = 'icon.png'
        fs.writeFileSync(path.join(targetDir, iconFileName), iconBuffer)
      } catch (iconErr) {
        console.error('❌ 提取图标失败，将使用默认图标:', iconErr)
      }

      // 生成配置清单
      const manifest = {
        id: `ext_${id}`,
        name: name,
        type: 'external',
        author: 'Local App',
        description: '本地外部应用',
        path_win: realPath,
        path_mac: realPath,
        icon: iconFileName
      }

      fs.writeFileSync(path.join(targetDir, 'manifest.json'), JSON.stringify(manifest, null, 2))
      // 清除插件缓存
      clearPluginCache()
      return { success: true }
    } catch (e) {
      console.error('❌ 生成外部应用插件失败:', e)
      return { success: false, error: e.message }
    }
  })

  // [删除特定插件/应用] - ⭐ 已经移到最外层，彻底修复嵌套报错！
  ipcMain.handle('api:deletePlugin', (event, targetDir) => {
    try {
      if (fs.existsSync(targetDir)) {
        // 连带文件夹、配置和图标一起删除 (要求 Node 14+)
        fs.rmSync(targetDir, { recursive: true, force: true })
        // 清除插件缓存
        clearPluginCache()
        return { success: true }
      }
      return { success: false, error: '未找到该应用的源文件目录' }
    } catch (e) {
      console.error('❌ 删除应用失败:', e)
      return { success: false, error: e.message }
    }
  })

  // [运行外部程序]
  ipcMain.on('api:runExternal', (event, exePath) => {
    if (!exePath || typeof exePath !== 'string') {
      console.error('❌ 外部程序路径无效:', exePath)
      return
    }
    exec(`"${exePath.replace(/"/g, '\\"')}"`, (error) => {
      if (error) console.error('❌ 外部程序启动失败:', error)
    })
  })

  // [主题相关 IPC]
  ipcMain.handle('api:theme:list', () => getThemes())
  ipcMain.handle('api:theme:getCurrent', () => currentTheme)
  ipcMain.handle('api:theme:apply', (event, themeId) => {
    const themes = getThemes()
    const theme = themes.find((t) => t.id === themeId)
    if (theme && theme.styleContent) {
      currentTheme = theme
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('theme:changed', theme)
      }
      return { success: true, theme }
    }
    return { success: false, error: 'Theme not found or has no style content' }
  })
  ipcMain.handle('api:theme:reset', () => {
    currentTheme = null
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('theme:reset')
    }
    return { success: true }
  })

  // [小组件相关 IPC]
  ipcMain.handle('api:widget:list', () => getWidgets())
  ipcMain.handle('api:widget:show', (event, widgetId) => {
    const widgets = getWidgets()
    const widget = widgets.find((w) => w.id === widgetId)
    if (widget) {
      activeWidgets.set(widgetId, widget)
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('widget:show', widget)
      }
      return { success: true, widget }
    }
    return { success: false, error: 'Widget not found' }
  })
  ipcMain.handle('api:widget:hide', (event, widgetId) => {
    activeWidgets.delete(widgetId)
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('widget:hide', { id: widgetId })
    }
    return { success: true }
  })
  ipcMain.handle('api:widget:setPosition', (event, widgetId, position) => {
    if (activeWidgets.has(widgetId)) {
      const widget = activeWidgets.get(widgetId)
      widget.position = position
      activeWidgets.set(widgetId, widget)
      return { success: true }
    }
    return { success: false, error: 'Widget not active' }
  })

  // [服务相关 IPC]
  ipcMain.handle('api:service:list', () => getServices())
  ipcMain.handle('api:service:start', (event, serviceId) => {
    const services = getServices()
    const service = services.find((s) => s.id === serviceId)
    if (service) {
      activeServices.set(serviceId, { ...service, status: 'running' })
      return { success: true, service }
    }
    return { success: false, error: 'Service not found' }
  })
  ipcMain.handle('api:service:stop', (event, serviceId) => {
    if (activeServices.has(serviceId)) {
      const service = activeServices.get(serviceId)
      service.status = 'stopped'
      activeServices.set(serviceId, service)
      return { success: true }
    }
    return { success: false, error: 'Service not active' }
  })
  ipcMain.handle('api:service:getStatus', (event, serviceId) => {
    if (activeServices.has(serviceId)) {
      return { success: true, status: activeServices.get(serviceId).status }
    }
    return { success: true, status: 'inactive' }
  })

  // [插件包管理 IPC]
  ipcMain.handle('api:plugin:install', async (event, packagePath) => {
    const result = await pluginPackageManager.readPackage(packagePath)
    if (result.success) {
      return await pluginPackageManager.installPackage(result.package)
    }
    return { success: false, error: result.error }
  })

  ipcMain.handle('api:plugin:export', async (event, pluginDir, exportPath) => {
    return await pluginPackageManager.exportPlugin(pluginDir, exportPath)
  })

  ipcMain.handle('api:plugin:listPackages', () => {
    return pluginPackageManager.getPackages()
  })

  ipcMain.handle('api:plugin:selectAndInstall', async () => {
    try {
      const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
        title: '选择插件包',
        filters: [{ name: 'DevDash 插件包', extensions: ['devdash'] }],
        properties: ['openFile']
      })

      if (canceled || filePaths.length === 0) {
        return { success: false, canceled: true }
      }

      const packagePath = filePaths[0]
      const result = await pluginPackageManager.readPackage(packagePath)

      if (!result.success) {
        return { success: false, error: result.error }
      }

      return await pluginPackageManager.installPackage(result.package)
    } catch (error) {
      console.error('❌ 安装插件失败:', error)
      return { success: false, error: error.message }
    }
  })

  // [国际化相关 IPC]
  ipcMain.handle('api:i18n:t', (event, key, params) => {
    const locale = configManager.getConfig().ui?.language || 'zh-CN'
    return { key, locale, params }
  })
  ipcMain.handle('api:i18n:setLocale', (event, locale) => {
    const config = configManager.getConfig()
    if (!config.ui) config.ui = {}
    config.ui.language = locale
    configManager.saveConfig(config)
    return { success: true, locale }
  })
  ipcMain.handle('api:i18n:getLocale', () => {
    return configManager.getConfig().ui?.language || 'zh-CN'
  })
  ipcMain.handle('api:i18n:getAvailableLocales', () => {
    return [
      { code: 'zh-CN', name: '简体中文' },
      { code: 'en-US', name: 'English' }
    ]
  })

  // [通知相关 IPC]
  ipcMain.handle('api:notifications:show', (event, options) => {
    if (Notification.isSupported()) {
      const notification = new Notification({
        title: options.title || 'DevDash',
        body: options.body || '',
        icon: options.icon
      })
      notification.on('click', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.show()
          mainWindow.focus()
        }
      })
      return { success: true, id: Date.now() }
    }
    return { success: false, error: 'Notifications not supported' }
  })
  ipcMain.handle('api:notifications:close', () => {
    return { success: true }
  })

  // [窗口控制 IPC]
  ipcMain.handle('window:minimize', () => minimizeWindow())
  ipcMain.handle('window:maximize', () => maximizeWindow())
  ipcMain.handle('window:close', () => closeWindow())
  ipcMain.handle('window:isMaximized', () => isMaximized())

  // App 启动主入口
  app.whenReady().then(() => {
    createWindow()

    const currentConfig = getConfig()
    saveConfig(currentConfig)

    const iconPath = path.join(__dirname, '../../resources/icon.png')

    if (fs.existsSync(iconPath)) {
      tray = new Tray(iconPath)
      const contextMenu = Menu.buildFromTemplate([
        { label: '显示/隐藏 控制中心', click: () => toggleWindow() },
        { type: 'separator' },
        {
          label: '完全退出',
          click: () => {
            app.isQuiting = true
            app.quit()
          }
        }
      ])
      tray.setToolTip('DevDash 控制中心')
      tray.setContextMenu(contextMenu)
      tray.on('click', () => toggleWindow())
    }
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      // 保持后台运行
    }
  })
}

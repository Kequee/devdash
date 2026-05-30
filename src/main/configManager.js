import fs from 'fs'
import path from 'path'
import configIOAdapter from '../native/adapter.js'

class ConfigManager {
  constructor(app) {
    this.app = app
    this.configPath = path.join(app.getPath('userData'), 'devdash-config.json')
    this.configVersion = '1.0.0'
    this.defaultConfig = this.getDefaultConfig()
    this.currentConfig = this.loadConfig()
  }

  getDefaultConfig() {
    return {
      version: this.configVersion,
      hotkey: 'Alt+Space',
      autoStart: false,
      backgroundImage: '',
      pluginOrder: [],
      ui: {
        theme: 'dark',
        animation: true,
        language: 'zh-CN'
      },
      plugins: {
        autoUpdate: false,
        enableThirdParty: true
      }
    }
  }

  loadConfig() {
    try {
      if (fs.existsSync(this.configPath)) {
        const result = configIOAdapter.readFileWithFallback(this.configPath)
        if (result.success) {
          const config = JSON.parse(result.content)
          if (process.env.NODE_ENV === 'development') {
            console.log(`[ConfigIO] Config loaded via ${result.source}`)
          }
          return this.migrateConfig(config)
        }
      }
    } catch (error) {
      console.error('⚠️ 配置文件解析失败，将使用默认配置', error)
    }
    return this.defaultConfig
  }

  migrateConfig(config) {
    const migratedConfig = { ...this.defaultConfig, ...config }

    if (!config.version) {
      migratedConfig.version = this.configVersion
    }

    if (!config.ui) {
      migratedConfig.ui = this.defaultConfig.ui
    }

    if (!config.plugins) {
      migratedConfig.plugins = this.defaultConfig.plugins
    }

    return migratedConfig
  }

  saveConfig(config) {
    try {
      const validatedConfig = this.validateConfig(config)
      const jsonContent = JSON.stringify(validatedConfig, null, 2)
      const result = configIOAdapter.writeFileWithFallback(this.configPath, jsonContent)
      if (result.success) {
        if (process.env.NODE_ENV === 'development') {
          console.log(`[ConfigIO] Config saved via ${result.source}`)
        }
        this.currentConfig = validatedConfig
        this.applyConfig(validatedConfig)
        return true
      }
      console.error('❌ 保存配置失败: write returned false')
      return false
    } catch (error) {
      console.error('❌ 保存配置失败:', error)
      return false
    }
  }

  validateConfig(config) {
    const validated = { ...this.defaultConfig, ...config }

    if (typeof validated.hotkey !== 'string') {
      validated.hotkey = this.defaultConfig.hotkey
    }

    if (typeof validated.autoStart !== 'boolean') {
      validated.autoStart = this.defaultConfig.autoStart
    }

    if (typeof validated.backgroundImage !== 'string') {
      validated.backgroundImage = this.defaultConfig.backgroundImage
    }

    if (!Array.isArray(validated.pluginOrder)) {
      validated.pluginOrder = this.defaultConfig.pluginOrder
    }

    return validated
  }

  applyConfig(config) {
    if (this.app) {
      this.app.setLoginItemSettings({
        openAtLogin: config.autoStart,
        path: process.execPath
      })
    }
  }

  getConfig() {
    return this.currentConfig
  }

  updateConfig(updates) {
    const newConfig = { ...this.currentConfig, ...updates }
    return this.saveConfig(newConfig)
  }
}

export default ConfigManager

import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

let nativeModule = null

function tryLoadNativeModule() {
  if (nativeModule !== null) {
    return nativeModule
  }

  const nativePath = path.join(__dirname, 'build', 'Release', 'devdash_core')
  try {
    nativeModule = require(nativePath)
    if (process.env.NODE_ENV === 'development') {
      console.log('[PluginScanner] Native module loaded from:', nativePath)
    }
    return nativeModule
  } catch (err) {
    if (process.env.NODE_ENV === 'development') {
      console.warn('[PluginScanner] Native module not available:', err.message)
    }
    return null
  }
}

export async function quickScanPlugins(pluginDir, options = {}) {
  const { timeout = 5000 } = options

  return new Promise((resolve) => {
    const native = tryLoadNativeModule()
    if (!native) {
      resolve({ success: false, reason: 'native_unavailable', plugins: [] })
      return
    }

    let completed = false
    const timeoutId = setTimeout(() => {
      if (!completed) {
        completed = true
        resolve({ success: false, reason: 'timeout', plugins: [] })
      }
    }, timeout)

    try {
      native.scanPluginsAsync(pluginDir, (result) => {
        if (!completed) {
          completed = true
          clearTimeout(timeoutId)
          resolve({
            success: true,
            count: result.count,
            scanTimeMs: result.scanTimeMs,
            source: 'native',
            plugins: []
          })
        }
      })
    } catch (err) {
      if (!completed) {
        completed = true
        clearTimeout(timeoutId)
        console.error('[PluginScanner] Native scan failed:', err.message)
        resolve({ success: false, reason: 'error', error: err.message, plugins: [] })
      }
    }
  })
}

export async function fullScanPlugins(pluginDir) {
  const native = tryLoadNativeModule()
  if (!native) {
    return { success: false, reason: 'native_unavailable' }
  }

  return new Promise((resolve) => {
    try {
      native.scanPluginsAsync(pluginDir, (result) => {
        resolve({
          success: true,
          count: result.count,
          scanTimeMs: result.scanTimeMs,
          source: 'native'
        })
      })
    } catch (err) {
      resolve({ success: false, reason: 'error', error: err.message })
    }
  })
}

export function isNativeScannerAvailable() {
  return tryLoadNativeModule() !== null
}
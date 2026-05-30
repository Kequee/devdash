import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

let nativeModule = null
let loadError = null

function tryLoadNativeModule() {
  if (nativeModule !== null) {
    return nativeModule
  }

  const nativePath = path.join(__dirname, 'build', 'Release', 'devdash_core')
  try {
    nativeModule = require(nativePath)
    if (process.env.NODE_ENV === 'development') {
      console.log('[ConfigIO] Native module loaded from:', nativePath)
    }
    return nativeModule
  } catch (err) {
    loadError = err.message
    if (process.env.NODE_ENV === 'development') {
      console.warn('[ConfigIO] Native module not available, using JS fallback:', err.message)
    }
    return null
  }
}

function readFileNative(filePath) {
  const native = tryLoadNativeModule()
  if (!native) {
    return null
  }

  try {
    const content = native.configReadSync(filePath)
    if (content && content.length > 0) {
      return content
    }
    return null
  } catch (err) {
    console.error('[ConfigIO] Native read failed, falling back to JS:', err.message)
    nativeModule = null
    return null
  }
}

function writeFileNative(filePath, content) {
  const native = tryLoadNativeModule()
  if (!native) {
    return false
  }

  try {
    return native.configWriteSync(filePath, content)
  } catch (err) {
    console.error('[ConfigIO] Native write failed, falling back to JS:', err.message)
    nativeModule = null
    return false
  }
}

export function readFileWithFallback(filePath) {
  const content = readFileNative(filePath)
  if (content !== null) {
    return { success: true, content, source: 'native' }
  }

  try {
    const fallbackContent = fs.readFileSync(filePath, 'utf-8')
    return { success: true, content: fallbackContent, source: 'js' }
  } catch (err) {
    return { success: false, error: err.message, source: 'none' }
  }
}

export function writeFileWithFallback(filePath, content) {
  const success = writeFileNative(filePath, content)
  if (success) {
    return { success: true, source: 'native' }
  }

  try {
    fs.writeFileSync(filePath, content, 'utf-8')
    return { success: true, source: 'js' }
  } catch (err) {
    return { success: false, error: err.message, source: 'none' }
  }
}

export function isNativeModuleLoaded() {
  return tryLoadNativeModule() !== null
}

export function getLoadError() {
  return loadError
}

export function scanPluginsAsync(pluginDir, callback) {
  const native = tryLoadNativeModule()
  if (!native) {
    if (callback) {
      callback({ success: false, error: 'Native module not available', count: 0, scanTimeMs: 0 })
    }
    return
  }

  try {
    native.scanPluginsAsync(pluginDir, (result) => {
      if (callback) {
        callback({
          success: true,
          count: result.count,
          scanTimeMs: result.scanTimeMs,
          source: 'native'
        })
      }
    })
  } catch (err) {
    console.error('[PluginScanner] Native scan failed, falling back to JS:', err.message)
    nativeModule = null
    if (callback) {
      callback({ success: false, error: err.message, count: 0, scanTimeMs: 0 })
    }
  }
}

export function extractZip(zipPath, destDir) {
  const native = tryLoadNativeModule()
  if (!native || !native.extractZip) {
    return {
      success: false,
      error: 'Native module not available',
      entriesExtracted: 0,
      extractTimeMs: 0
    }
  }

  try {
    return native.extractZip(zipPath, destDir)
  } catch (err) {
    console.error('[ZipHandler] Native extract failed:', err.message)
    nativeModule = null
    return { success: false, error: err.message, entriesExtracted: 0, extractTimeMs: 0 }
  }
}

export function extractIconAsync(filePath, iconIndex = 0) {
  return new Promise((resolve) => {
    const native = tryLoadNativeModule()
    if (!native || !native.extractIconAsync) {
      resolve({
        success: false,
        error: 'Native module not available',
        pngData: null,
        extractTimeMs: 0
      })
      return
    }

    try {
      native.extractIconAsync(filePath, iconIndex, (result) => {
        resolve({
          success: result.success,
          errorMessage: result.errorMessage,
          pngData: result.pngData,
          extractTimeMs: result.extractTimeMs
        })
      })
    } catch (err) {
      console.error('[IconExtractor] Native extract failed:', err.message)
      nativeModule = null
      resolve({ success: false, error: err.message, pngData: null, extractTimeMs: 0 })
    }
  })
}

export function extractIconsParallelAsync(filePaths) {
  return new Promise((resolve) => {
    const native = tryLoadNativeModule()
    if (!native || !native.extractIconsParallelAsync) {
      resolve([])
      return
    }

    try {
      native.extractIconsParallelAsync(filePaths, (results) => {
        resolve(
          results.map((r) => ({
            success: r.success,
            errorMessage: r.errorMessage,
            pngData: r.pngData,
            extractTimeMs: r.extractTimeMs
          }))
        )
      })
    } catch (err) {
      console.error('[IconExtractor] Native parallel extract failed:', err.message)
      nativeModule = null
      resolve([])
    }
  })
}

export default {
  readFileWithFallback,
  writeFileWithFallback,
  scanPluginsAsync,
  extractZip,
  extractIconAsync,
  extractIconsParallelAsync,
  isNativeModuleLoaded,
  getLoadError
}
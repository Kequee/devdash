import { performance } from 'perf_hooks'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

let nativeModule = null

async function tryLoadNativeModule() {
  if (nativeModule !== null) {
    return nativeModule
  }
  try {
    const nativePath = path.join(__dirname, 'build', 'Release', 'devdash_core')
    nativeModule = await import(nativePath + '.node')
    return nativeModule
  } catch (err) {
    console.error('[IntegrationTest] Native module not available:', err.message)
    return null
  }
}

async function testConfigIO() {
  console.log('\n馃摝 Test: ConfigIO (mmap)')
  const native = await tryLoadNativeModule()
  if (!native || !native.configReadSync) {
    console.log('  鈿狅笍 Native module not available - skipping')
    return false
  }

  const testConfigPath = path.join(process.env.APPDATA || '', 'devdash', 'devdash-config.json')
  if (!fs.existsSync(testConfigPath)) {
    console.log('  鈿狅笍 Config file not found - skipping')
    return false
  }

  const iterations = 100
  const start = performance.now()
  for (let i = 0; i < iterations; i++) {
    native.configReadSync(testConfigPath)
  }
  const elapsed = performance.now() - start
  console.log(
    `  鉁?ConfigIO: ${(elapsed / iterations).toFixed(3)}ms avg (${iterations} iterations)`
  )
  return true
}

async function testPluginScanner() {
  console.log('\n馃摝 Test: PluginScanner (parallel)')
  const native = await tryLoadNativeModule()
  if (!native || !native.scanPluginsAsync) {
    console.log('  鈿狅笍 Native module not available - skipping')
    return false
  }

  const pluginsDir = path.join(__dirname, '../../plugins')
  if (!fs.existsSync(pluginsDir)) {
    console.log('  鈿狅笍 Plugins directory not found - skipping')
    return false
  }

  const result = await new Promise((resolve) => {
    const start = performance.now()
    native.scanPluginsAsync(pluginsDir, (scanResult) => {
      const elapsed = performance.now() - start
      resolve({ ...scanResult, elapsed })
    })
  })

  console.log(`  鉁?PluginScanner: ${result.scanTimeMs.toFixed(2)}ms (${result.count} plugins)`)
  return true
}

async function testZipHandler() {
  console.log('\n馃摝 Test: ZipHandler')
  const native = await tryLoadNativeModule()
  if (!native || !native.extractZip) {
    console.log('  鈿狅笍 Native module not available - skipping')
    return false
  }

  const testZipPath = path.join(__dirname, 'test.zip')
  if (!fs.existsSync(testZipPath)) {
    console.log('  鈿狅笍 Test zip not found - skipping')
    return false
  }

  const tempDir = path.join(__dirname, 'test_extract_temp')
  if (fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true })
  }

  const result = native.extractZip(testZipPath, tempDir)

  if (result.success) {
    console.log(
      `  鉁?ZipHandler: ${result.extractTimeMs.toFixed(2)}ms, ${result.entriesExtracted} entries extracted`
    )
    fs.rmSync(tempDir, { recursive: true, force: true })
    return true
  } else {
    console.log(`  鉂?ZipHandler failed: ${result.errorMessage}`)
    return false
  }
}

async function testIconExtractor() {
  console.log('\n馃摝 Test: IconExtractor')
  const native = await tryLoadNativeModule()
  if (!native || !native.extractIconAsync) {
    console.log('  鈿狅笍 Native module not available - skipping')
    return false
  }

  const exePaths = [
    'C:\\Windows\\System32\\notepad.exe',
    'C:\\Windows\\System32\\calc.exe',
    'C:\\Windows\\System32\\mspaint.exe'
  ].filter((p) => fs.existsSync(p))

  if (exePaths.length === 0) {
    console.log('  鈿狅笍 No test executables found - skipping')
    return false
  }

  const results = []
  for (const exePath of exePaths) {
    const result = await new Promise((resolve) => {
      const start = performance.now()
      native.extractIconAsync(exePath, 0, (r) => {
        resolve({ ...r, elapsed: performance.now() - start })
      })
    })
    results.push(result)
    console.log(
      `  ${result.success ? '鉁? : '鉂?} ${path.basename(exePath)}: ${result.extractTimeMs.toFixed(2)}ms`
    )
  }

  return results.some((r) => r.success)
}

async function run() {
  console.log('鈺?.repeat(60))
  console.log('馃敩 DevDash Native Module Integration Test')
  console.log('鈺?.repeat(60))
  console.log(`\nNode.js: ${process.version}`)
  console.log(`Platform: ${process.platform}`)
  console.log(`Timestamp: ${new Date().toISOString()}`)

  const results = {
    configIO: await testConfigIO(),
    pluginScanner: await testPluginScanner(),
    zipHandler: await testZipHandler(),
    iconExtractor: await testIconExtractor()
  }

  console.log('\n' + '鈺?.repeat(60))
  console.log('馃搳 Integration Test Summary')
  console.log('鈺?.repeat(60))
  console.log(`  ConfigIO:        ${results.configIO ? '鉁?Available' : '鈿狅笍  Not available'}`)
  console.log(`  PluginScanner:    ${results.pluginScanner ? '鉁?Available' : '鈿狅笍  Not available'}`)
  console.log(`  ZipHandler:       ${results.zipHandler ? '鉁?Available' : '鈿狅笍  Not available'}`)
  console.log(`  IconExtractor:    ${results.iconExtractor ? '鉁?Available' : '鈿狅笍  Not available'}`)

  const available = Object.values(results).filter(Boolean).length
  console.log(`\nNative modules available: ${available}/4`)

  if (available === 4) {
    console.log('\n馃帀 All C++ native modules are ready!')
  } else {
    console.log('\n鈿狅笍  Some native modules are not available.')
    console.log('    Rebuild with: npx node-gyp rebuild')
  }

  console.log('鈺?.repeat(60))
}

run()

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
    console.error('[Benchmark] Native module not available:', err.message)
    return null
  }
}

async function benchmarkRead(testFilePath, iterations = 100) {
  const results = {
    js: [],
    native: [],
    nativeAvailable: false
  }

  const native = await tryLoadNativeModule()
  results.nativeAvailable = native !== null

  console.log(`\n馃搳 Benchmark: Config Read (${iterations} iterations)`)
  console.log('鈹€'.repeat(50))

  for (let i = 0; i < iterations; i++) {
    const start = performance.now()
    try {
      fs.readFileSync(testFilePath, 'utf-8')
    } catch {
      // Ignore errors
    }
    results.js.push(performance.now() - start)
  }

  if (native && native.configReadSync) {
    for (let i = 0; i < iterations; i++) {
      const start = performance.now()
      try {
        native.configReadSync(testFilePath)
      } catch {
        // Ignore errors
      }
      results.native.push(performance.now() - start)
    }
  }

  const jsAvg = results.js.reduce((a, b) => a + b, 0) / results.js.length
  const jsP50 = results.js.sort((a, b) => a - b)[Math.floor(results.js.length * 0.5)]
  const jsP95 = results.js.sort((a, b) => a - b)[Math.floor(results.js.length * 0.95)]
  const jsP99 = results.js.sort((a, b) => a - b)[Math.floor(results.js.length * 0.99)]

  console.log(`JS (fs.readFileSync):`)
  console.log(
    `  Avg: ${jsAvg.toFixed(3)}ms | P50: ${jsP50.toFixed(3)}ms | P95: ${jsP95.toFixed(3)}ms | P99: ${jsP99.toFixed(3)}ms`
  )

  if (results.nativeAvailable && results.native.length > 0) {
    const nativeAvg = results.native.reduce((a, b) => a + b, 0) / results.native.length
    const nativeP50 = results.native.sort((a, b) => a - b)[Math.floor(results.native.length * 0.5)]
    const nativeP95 = results.native.sort((a, b) => a - b)[Math.floor(results.native.length * 0.95)]
    const nativeP99 = results.native.sort((a, b) => a - b)[Math.floor(results.native.length * 0.99)]

    console.log(`Native (mmap via C++):`)
    console.log(
      `  Avg: ${nativeAvg.toFixed(3)}ms | P50: ${nativeP50.toFixed(3)}ms | P95: ${nativeP95.toFixed(3)}ms | P99: ${nativeP99.toFixed(3)}ms`
    )

    const speedup = jsAvg / nativeAvg
    console.log(`\n馃殌 Speedup: ${speedup.toFixed(2)}x faster with native module`)
  } else {
    console.log(`\n鈿狅笍 Native module not available - cannot compare`)
  }

  return results
}

async function benchmarkWrite(testFilePath, iterations = 50) {
  const results = {
    js: [],
    native: [],
    nativeAvailable: false
  }

  const testContent = JSON.stringify({ test: 'data', timestamp: Date.now() }, null, 2)
  const native = await tryLoadNativeModule()
  results.nativeAvailable = native !== null

  console.log(`\n馃搳 Benchmark: Config Write (${iterations} iterations)`)
  console.log('鈹€'.repeat(50))

  for (let i = 0; i < iterations; i++) {
    const start = performance.now()
    try {
      fs.writeFileSync(testFilePath, testContent, 'utf-8')
    } catch {
      // Ignore errors
    }
    results.js.push(performance.now() - start)
  }

  if (native && native.configWriteSync) {
    for (let i = 0; i < iterations; i++) {
      const start = performance.now()
      try {
        native.configWriteSync(testFilePath, testContent)
      } catch {
        // Ignore errors
      }
      results.native.push(performance.now() - start)
    }
  }

  const jsAvg = results.js.reduce((a, b) => a + b, 0) / results.js.length
  const jsP50 = results.js.sort((a, b) => a - b)[Math.floor(results.js.length * 0.5)]
  const jsP95 = results.js.sort((a, b) => a - b)[Math.floor(results.js.length * 0.95)]
  const jsP99 = results.js.sort((a, b) => a - b)[Math.floor(results.js.length * 0.99)]

  console.log(`JS (fs.writeFileSync):`)
  console.log(
    `  Avg: ${jsAvg.toFixed(3)}ms | P50: ${jsP50.toFixed(3)}ms | P95: ${jsP95.toFixed(3)}ms | P99: ${jsP99.toFixed(3)}ms`
  )

  if (results.nativeAvailable && results.native.length > 0) {
    const nativeAvg = results.native.reduce((a, b) => a + b, 0) / results.native.length
    const nativeP50 = results.native.sort((a, b) => a - b)[Math.floor(results.native.length * 0.5)]
    const nativeP95 = results.native.sort((a, b) => a - b)[Math.floor(results.native.length * 0.95)]
    const nativeP99 = results.native.sort((a, b) => a - b)[Math.floor(results.native.length * 0.99)]

    console.log(`Native (C++ file I/O):`)
    console.log(
      `  Avg: ${nativeAvg.toFixed(3)}ms | P50: ${nativeP50.toFixed(3)}ms | P95: ${nativeP95.toFixed(3)}ms | P99: ${nativeP99.toFixed(3)}ms`
    )

    const speedup = jsAvg / nativeAvg
    console.log(`\n馃殌 Speedup: ${speedup.toFixed(2)}x faster with native module`)
  } else {
    console.log(`\n鈿狅笍 Native module not available - cannot compare`)
  }

  return results
}

async function benchmarkPluginScan(pluginsDir, iterations = 10) {
  const results = {
    native: [],
    nativeAvailable: false
  }

  const native = await tryLoadNativeModule()
  results.nativeAvailable = native !== null && native.scanPluginsAsync !== undefined

  console.log(`\n馃搳 Benchmark: Plugin Scan (${iterations} iterations)`)
  console.log('鈹€'.repeat(50))
  console.log(`Scanning: ${pluginsDir}`)

  if (!results.nativeAvailable) {
    console.log(`鈿狅笍 Native scanner not available`)
    return results
  }

  for (let i = 0; i < iterations; i++) {
    await new Promise((resolve) => {
      const start = performance.now()
      native.scanPluginsAsync(pluginsDir, (scanResult) => {
        const elapsed = performance.now() - start
        results.native.push(elapsed)
        console.log(`  Iteration ${i + 1}: ${elapsed.toFixed(2)}ms (${scanResult.count} plugins)`)
        resolve()
      })
    })
  }

  const nativeAvg = results.native.reduce((a, b) => a + b, 0) / results.native.length
  const nativeP50 = results.native.sort((a, b) => a - b)[Math.floor(results.native.length * 0.5)]
  const nativeP95 = results.native.sort((a, b) => a - b)[Math.floor(results.native.length * 0.95)]
  const nativeP99 = results.native.sort((a, b) => a - b)[Math.floor(results.native.length * 0.99)]

  console.log(`\nNative C++ Plugin Scanner:`)
  console.log(
    `  Avg: ${nativeAvg.toFixed(3)}ms | P50: ${nativeP50.toFixed(3)}ms | P95: ${nativeP95.toFixed(3)}ms | P99: ${nativeP99.toFixed(3)}ms`
  )

  return results
}

async function runScannerBenchmarks(pluginsDir) {
  if (!fs.existsSync(pluginsDir)) {
    console.log(`\n鈿狅笍 Plugins directory not found: ${pluginsDir}`)
    console.log(`Creating test plugins...`)

    const testPluginsDir = path.join(path.dirname(pluginsDir), 'benchmark_test_plugins')
    if (!fs.existsSync(testPluginsDir)) {
      fs.mkdirSync(testPluginsDir, { recursive: true })
    }

    for (let i = 0; i < 20; i++) {
      const pluginDir = path.join(testPluginsDir, `test_plugin_${i}`)
      fs.mkdirSync(pluginDir, { recursive: true })
      fs.writeFileSync(
        path.join(pluginDir, 'manifest.json'),
        JSON.stringify({
          id: `test_plugin_${i}`,
          name: `Test Plugin ${i}`,
          type: 'tool',
          version: '1.0.0'
        })
      )
    }

    await benchmarkPluginScan(testPluginsDir, 10)

    fs.rmSync(testPluginsDir, { recursive: true, force: true })
  } else {
    await benchmarkPluginScan(pluginsDir, 10)
  }
}

async function run() {
  console.log('='.repeat(50))
  console.log('馃敩 DevDash Native Module Benchmark')
  console.log('='.repeat(50))

  const testDir = path.join(__dirname, 'benchmark_temp')
  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true })
  }

  const smallConfigPath = path.join(testDir, 'small_config.json')
  const mediumConfigPath = path.join(testDir, 'medium_config.json')
  const largeConfigPath = path.join(testDir, 'large_config.json')

  const smallConfig = { version: '1.0', hotkey: 'Alt+Space' }
  const mediumConfig = {
    version: '1.0',
    hotkey: 'Alt+Space',
    pluginOrder: ['a', 'b', 'c', 'd', 'e'],
    ui: { theme: 'dark', animation: true }
  }
  const largeConfig = {
    version: '1.0',
    hotkey: 'Alt+Space',
    pluginOrder: Array.from({ length: 100 }, (_, i) => `plugin_${i}`),
    ui: { theme: 'dark', animation: true, language: 'zh-CN' },
    plugins: { autoUpdate: true, enableThirdParty: true }
  }

  fs.writeFileSync(smallConfigPath, JSON.stringify(smallConfig))
  fs.writeFileSync(mediumConfigPath, JSON.stringify(mediumConfig))
  fs.writeFileSync(largeConfigPath, JSON.stringify(largeConfig))

  console.log('\n馃搧 Test file sizes:')
  console.log(`  Small: ${fs.statSync(smallConfigPath).size} bytes`)
  console.log(`  Medium: ${fs.statSync(mediumConfigPath).size} bytes`)
  console.log(`  Large: ${fs.statSync(largeConfigPath).size} bytes`)

  console.log('\n' + '鈺?.repeat(50))
  console.log('SMALL FILE (few bytes)')
  console.log('鈺?.repeat(50))
  await benchmarkRead(smallConfigPath, 1000)
  await benchmarkWrite(smallConfigPath, 500)

  console.log('\n' + '鈺?.repeat(50))
  console.log('MEDIUM FILE (~1KB)')
  console.log('鈺?.repeat(50))
  await benchmarkRead(mediumConfigPath, 500)
  await benchmarkWrite(mediumConfigPath, 200)

  console.log('\n' + '鈺?.repeat(50))
  console.log('LARGE FILE (~10KB)')
  console.log('鈺?.repeat(50))
  await benchmarkRead(largeConfigPath, 200)
  await benchmarkWrite(largeConfigPath, 100)

  const pluginsDir = path.join(__dirname, '../../plugins')
  console.log('\n' + '鈺?.repeat(50))
  console.log('PLUGIN SCANNER BENCHMARK')
  console.log('鈺?.repeat(50))
  await runScannerBenchmarks(pluginsDir)

  fs.rmSync(testDir, { recursive: true, force: true })

  console.log('\n' + '='.repeat(50))
  console.log('鉁?Benchmark complete')
  console.log('='.repeat(50))
}

run()

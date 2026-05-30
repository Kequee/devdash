$ErrorActionPreference = "Stop"

$nativePath = Join-Path $PSScriptRoot "build\Release\devdash_core.node"

if (-not (Test-Path $nativePath)) {
    Write-Host "ERROR: devdash_core.node not found at $nativePath"
    exit 1
}

$core = & {
    try {
        New-Object System.Collections.Specialized.OrderedDictionary
    } catch {
        @{ }
    }
}

try {
    Add-Type -Path (Join-Path $env:NODE_PATH "..\..\node.dll" | Get-ChildItem -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName) -ErrorAction SilentlyContinue
} catch {}

$mod = Invoke-Expression "@"
$mod = try { [System.Reflection.Assembly]::LoadFile((Join-Path $PSScriptRoot "..\..\..\..\node.dll")) } catch { $null }

$core = New-Object PSObject

Write-Host "Loading native module..."
try {
    $core = node -e "console.log(JSON.stringify(require('$($nativePath.Replace('\', '\\\\'))')))"
    Write-Host "Module loaded: $core"
} catch {
    Write-Host "Error loading module: $_"
}

$testConfig = @{
    hotkey = "Alt+Space"
    theme = "dark"
    autoStart = $false
    plugins = @("tool-base64", "tool-clock", "widget-calendar")
} | ConvertTo-Json -Compress

$configPath = Join-Path $PSScriptRoot "test-config.json"
$testContent = $testConfig

[System.IO.File]::WriteAllText($configPath, $testContent)

Write-Host ""
Write-Host "=== Config IO Benchmark ===" -ForegroundColor Cyan

$iterations = 100

$jsResult = Measure-Command {
    for ($i = 0; $i -lt $iterations; $i++) {
        [System.IO.File]::ReadAllText($configPath) | Out-Null
    }
}
$jsTime = $jsResult.TotalMilliseconds

Write-Host "JS [System.IO.File]::ReadAllText : $($jsTime.ToString('F2'))ms ($iterations iterations)" -ForegroundColor Yellow

try {
    $cppResult = Measure-Command {
        for ($i = 0; $i -lt $iterations; $i++) {
            node -e "require('$($nativePath.Replace('\', '\\\\'))').configReadSync('$($configPath.Replace('\', '\\\\'))')" | Out-Null
        }
    }
    $cppTime = $cppResult.TotalMilliseconds
    Write-Host "C++ configReadSync              : $($cppTime.ToString('F2'))ms ($iterations iterations)" -ForegroundColor Green

    if ($cppTime -gt 0) {
        $speedup = $jsTime / $cppTime
        Write-Host ""
        Write-Host "Speedup: $($speedup.ToString('F2'))x" -ForegroundColor $(if ($speedup -gt 1) { "Green" } else { "Yellow" })
    }
} catch {
    Write-Host "C++ benchmark failed: $_"
}

Remove-Item $configPath -ErrorAction SilentlyContinue

Write-Host ""
Write-Host "=== Native Module Info ===" -ForegroundColor Cyan
Write-Host "Module: $nativePath"
Write-Host "Size: $((Get-Item $nativePath).Length) bytes"

Write-Host ""
Write-Host "Phase 1 楠岃瘉瀹屾垚" -ForegroundColor Green

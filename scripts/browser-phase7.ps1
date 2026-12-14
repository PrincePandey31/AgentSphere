param([string]$BaseUrl = 'http://127.0.0.1:8096', [switch]$InstallBrowser)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path (Get-Location).Path '.cache\playwright-browsers'
$env:AGENTSPHERE_TEST_URL = $BaseUrl
Push-Location 'tests/browser'
try {
    if ($InstallBrowser) {
        & npm.cmd install --workspaces=false --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw 'Browser dependency install failed.' }
        & npm.cmd audit --workspaces=false --audit-level=high
        if ($LASTEXITCODE -ne 0) { throw 'Browser dependency audit failed.' }
        & npx.cmd playwright install chromium
        if ($LASTEXITCODE -ne 0) { throw 'Chromium install failed.' }
    }
    $secure = Read-Host 'Demo owner password (leave blank to skip login test)' -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { $env:AGENTSPHERE_DEMO_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
    & npm.cmd test
    if ($LASTEXITCODE -ne 0) { throw 'Browser checks failed.' }
} finally {
    Remove-Item Env:AGENTSPHERE_DEMO_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:AGENTSPHERE_TEST_URL -ErrorAction SilentlyContinue
    Remove-Item Env:PLAYWRIGHT_BROWSERS_PATH -ErrorAction SilentlyContinue
    Pop-Location
}

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
function Compose([string[]]$ArgsList) {
    & docker compose -f compose.yml -f compose.phase6.yml @ArgsList
    if ($LASTEXITCODE -ne 0) { throw "Docker Compose failed: $($ArgsList -join ' ')" }
}
if (-not (Test-Path 'package-lock.json')) { throw 'package-lock.json missing. Run npm install at the project root first.' }
Compose @('config','--quiet')
# Sequential build to reduce peak memory consumption.
Compose @('build','api')
Compose @('build','ai')
Compose @('build','web')
Compose @('up','-d','--wait','--wait-timeout','240')
Compose @('ps','-a')
Write-Host 'Open http://localhost:8096 (or your configured GATEWAY_PORT). Mock provider only.' -ForegroundColor Green

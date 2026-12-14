param([int]$GatewayPort = 8096)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
& docker compose -f compose.yml -f compose.phase6.yml config --quiet
if ($LASTEXITCODE -ne 0) { throw 'Compose configuration failed.' }
& node scripts/smoke-phase6.mjs "http://127.0.0.1:$GatewayPort"
if ($LASTEXITCODE -ne 0) { throw 'Deployment smoke failed.' }
Push-Location services/ai-gateway
try {
    & .\.venv\Scripts\python.exe -m pytest -q
    if ($LASTEXITCODE -ne 0) { throw 'Python regression failed.' }
} finally { Pop-Location }
Write-Host 'Phase 6 local smoke and gateway regression passed.' -ForegroundColor Green

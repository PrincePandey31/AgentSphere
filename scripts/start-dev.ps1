$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root
if (-not (Test-Path '.env') -or -not (Test-Path 'node_modules') -or -not (Test-Path 'services/ai-gateway/.venv/Scripts/python.exe')) {
    throw 'Run the Phase 1 installer first.'
}
& docker compose up -d --wait --wait-timeout 120
if ($LASTEXITCODE -ne 0) { throw 'Infrastructure startup failed.' }
$escaped = $root.Replace("'", "''")
$commands = @(
    "Set-Location -LiteralPath '$escaped'; npm.cmd run dev:api",
    "Set-Location -LiteralPath '$escaped'; npm.cmd run dev:web",
    "Set-Location -LiteralPath '$escaped/services/ai-gateway'; & '.\.venv\Scripts\python.exe' -m uvicorn app.main:app --host 127.0.0.1 --port 8011"
)
foreach ($command in $commands) {
    $encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($command))
    Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-NoExit','-EncodedCommand',$encoded)
}
Write-Host 'Three service terminals opened. When ready, browse http://localhost:3010.' -ForegroundColor Green

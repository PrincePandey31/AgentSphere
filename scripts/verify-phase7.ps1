$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$evidence = Join-Path (Get-Location).Path ('.cache/phase7-evidence/' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Force -Path $evidence | Out-Null
function Run([string]$Label,[string]$Exe,[string[]]$Arguments) {
    Write-Host "Running $Label"
    $previousPreference = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        & $Exe @Arguments 2>&1 | Tee-Object -FilePath (Join-Path $evidence "$Label.log") -ErrorAction Stop
    }
    finally {
        $ErrorActionPreference = $previousPreference
    }
    if ($LASTEXITCODE -ne 0) { throw "$Label failed (exit $LASTEXITCODE). See $evidence" }
}
# Stop the Docker worker before running synthetic DB tests. Close host dev terminals first.
Run 'stop-app' 'docker' @('compose','-f','compose.yml','-f','compose.phase6.yml','stop','nginx','web','api','ai')
Run 'infra' 'docker' @('compose','up','-d','--wait','--wait-timeout','120')
Run 'schema' 'npm.cmd' @('run','db:validate')
Run 'generate' 'npm.cmd' @('run','db:generate')
Run 'migrations' 'npm.cmd' @('run','db:status')
Run 'typecheck' 'npm.cmd' @('run','typecheck')
Run 'api' 'npm.cmd' @('test')
Run 'db' 'npm.cmd' @('run','test:db')
Run 'security' 'npm.cmd' @('run','test:security')
Run 'tenants' 'npm.cmd' @('run','test:phase2')
Run 'policy' 'npm.cmd' @('run','test:policy')
Run 'runtime' 'npm.cmd' @('run','test:phase5')
Run 'phase7' 'npm.cmd' @('exec','-w','@agentsphere/backend','--','tsx','--test','tests/phase7.test.ts')
Run 'frontend' 'npm.cmd' @('run','test:web')
Push-Location services/ai-gateway
try { Run 'gateway' '.\.venv\Scripts\python.exe' @('-m','pytest','-q',"--junitxml=$(Join-Path $evidence 'gateway.xml')") }
finally { Pop-Location }
Write-Host "Phase 7 host tests passed. Evidence: $evidence" -ForegroundColor Green
Write-Host 'Rebuild/start Phase 6 Docker images and run smoke-phase6.mjs to verify the deployment.'


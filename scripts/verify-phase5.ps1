$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
function Invoke-Checked([string]$Exe, [string[]]$Arguments) {
    & $Exe @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Exe failed (exit $LASTEXITCODE)" }
}
Invoke-Checked 'docker' @('compose','up','-d','--wait','--wait-timeout','120')
Invoke-Checked 'npm.cmd' @('run','db:validate')
Invoke-Checked 'npm.cmd' @('run','db:status')
Invoke-Checked 'npm.cmd' @('run','typecheck')
Invoke-Checked 'npm.cmd' @('run','test:policy')
Invoke-Checked 'npm.cmd' @('run','test:phase5')
Invoke-Checked 'npm.cmd' @('run','test:phase2')
Invoke-Checked 'npm.cmd' @('run','test:web')
Push-Location 'services/ai-gateway'
try { Invoke-Checked '.\.venv\Scripts\python.exe' @('-m','pytest','-q') }
finally { Pop-Location }
Invoke-Checked 'npm.cmd' @('run','build:web')
Write-Host 'Phase 5 verification passed (mock execution only).' -ForegroundColor Green

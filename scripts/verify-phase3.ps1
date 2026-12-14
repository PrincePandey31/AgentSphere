$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
function Invoke-Checked([string]$Exe, [string[]]$Arguments) {
    & $Exe @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Exe failed (exit $LASTEXITCODE)" }
}
Invoke-Checked 'docker' @('compose','up','-d','--wait','--wait-timeout','120')
Invoke-Checked 'npm.cmd' @('run','db:status')
Invoke-Checked 'npm.cmd' @('run','typecheck')
Invoke-Checked 'npm.cmd' @('run','test:web')
Invoke-Checked 'npm.cmd' @('run','test:phase2')
Invoke-Checked 'npm.cmd' @('run','build:web')
Write-Host 'Phase 3 verification passed.' -ForegroundColor Green

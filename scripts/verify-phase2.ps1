$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
function Invoke-Checked([string]$Exe, [string[]]$Arguments) {
    & $Exe @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Exe failed (exit $LASTEXITCODE)" }
}
Invoke-Checked 'docker' @('compose','ps')
Invoke-Checked 'npm.cmd' @('run','db:validate')
Invoke-Checked 'npm.cmd' @('run','db:status')
Invoke-Checked 'npm.cmd' @('run','typecheck')
Invoke-Checked 'npm.cmd' @('test')
Invoke-Checked 'npm.cmd' @('run','test:db')
Invoke-Checked 'npm.cmd' @('run','test:security')
Invoke-Checked 'npm.cmd' @('run','test:phase2')
Write-Host 'Phase 2 verification passed.' -ForegroundColor Green

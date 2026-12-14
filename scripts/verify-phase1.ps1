param([switch]$BuildFrontend)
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
Push-Location 'services/ai-gateway'
try {
    Invoke-Checked '.\.venv\Scripts\python.exe' @('-m','pytest','-q')
} finally { Pop-Location }
if ($BuildFrontend) { Invoke-Checked 'npm.cmd' @('run','build:web') }
Write-Host 'Phase 1 verification passed.' -ForegroundColor Green

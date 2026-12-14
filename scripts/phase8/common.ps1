$ErrorActionPreference = 'Stop'
$script:Root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
Set-Location $script:Root
function Invoke-Native([string]$Exe,[string[]]$Arguments) {
    & $Exe @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Exe failed (exit $LASTEXITCODE)" }
}
function Invoke-Compose([string[]]$Arguments) {
    Invoke-Native 'docker' (@('compose','-f','compose.yml','-f','compose.phase6.yml') + $Arguments)
}
function Get-DbContainer {
    $id = @(Invoke-Compose @('ps','-q','postgres'))
    if ($id.Count -ne 1 -or $id[0] -notmatch '^[0-9a-f]{12,64}$') { throw 'Start the AgentSphere PostgreSQL container first.' }
    return $id[0]
}
function Get-EvidenceFolder {
    $dir = Join-Path $script:Root ('.cache/phase8-evidence/' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,6))
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    return $dir
}
function Assert-GatewayPort([int]$Port) {
    if ($Port -lt 1 -or $Port -gt 65535) { throw 'Invalid gateway port' }
}

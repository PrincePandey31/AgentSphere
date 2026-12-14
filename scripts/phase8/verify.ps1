param([int]$GatewayPort=8096)
. "$PSScriptRoot/common.ps1"
Assert-GatewayPort $GatewayPort
Invoke-Native 'npm.cmd' @('audit','--audit-level=high')
$python=Join-Path $script:Root 'services/ai-gateway/.venv/Scripts/python.exe'
Invoke-Native $python @('-m','pip_audit','-r','services/ai-gateway/requirements.txt')
Invoke-Native 'npm.cmd' @('run','db:generate')
Invoke-Native 'npm.cmd' @('run','typecheck')
Invoke-Native 'npm.cmd' @('exec','-w','@agentsphere/backend','--','tsx','--test','tests/phase8.test.ts')
Invoke-Native 'node' @('scripts/phase8/test-seed.mjs')
Invoke-Native 'docker' @('compose','-f','compose.yml','-f','compose.phase6.yml','-f','compose.phase8.yml','config','--quiet')
Invoke-Native 'node' @('scripts/smoke-phase6.mjs',"http://127.0.0.1:$GatewayPort")
Write-Host 'Phase 8 local gates passed. Run Phase 7, incident drill, restore drill and CI separately before publishing.'

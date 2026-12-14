param([ValidateSet(443,8443,10000)][int]$HttpsPort=10000,[int]$GatewayPort=8096,[switch]$SecurityVerified,[switch]$SyntheticDataOnly)
. "$PSScriptRoot/common.ps1"
Assert-GatewayPort $GatewayPort
if (-not $SecurityVerified -or -not $SyntheticDataOnly) { throw 'Confirm current CI/audits/tests pass and the database contains only synthetic data using both switches. Do not publish otherwise.' }
if (-not (Get-Command tailscale -ErrorAction SilentlyContinue)) { throw 'Install and sign in to Tailscale first.' }
$ts = (Invoke-Native 'tailscale' @('status','--json') | Out-String) | ConvertFrom-Json
if ($ts.BackendState -ne 'Running' -or -not $ts.Self.DNSName) { throw 'Tailscale must be connected.' }
$dns = $ts.Self.DNSName.TrimEnd('.')
$url = if ($HttpsPort -eq 443) { "https://$dns" } else { "https://${dns}:$HttpsPort" }
# Refuse to overwrite a listener belonging to another project.
$raw = (Invoke-Native 'tailscale' @('serve','status','--json') | Out-String).Trim()
if ($raw) {
    $cfg = $raw | ConvertFrom-Json
    if ($cfg -and $cfg.TCP -and $cfg.TCP.PSObject.Properties[[string]$HttpsPort]) { throw "Tailscale port $HttpsPort is already configured. Choose a free port or explicitly stop its existing service." }
    if ($cfg -and $cfg.Web -and $cfg.Web.PSObject.Properties["${dns}:$HttpsPort"]) { throw 'This HTTPS listener already exists.' }
}
Invoke-Native 'npm.cmd' @('audit','--audit-level=high')
$python=Join-Path $script:Root 'services/ai-gateway/.venv/Scripts/python.exe'
Invoke-Native $python @('-m','pip_audit','-r','services/ai-gateway/requirements.txt')
# Compose interpolation is process-local; do not rewrite .env or secrets.
$env:PUBLIC_ORIGIN=$url
$env:GATEWAY_PORT=[string]$GatewayPort
$args8=@('compose','-f','compose.yml','-f','compose.phase6.yml','-f','compose.phase8.yml')
Invoke-Native 'docker' ($args8+@('config','--quiet'))
foreach ($svc in @('api','ai','web')) { Invoke-Native 'docker' ($args8+@('build',$svc)) }
Invoke-Native 'docker' ($args8+@('up','-d','--wait','--wait-timeout','240'))
Invoke-Native 'node' @('scripts/smoke-phase6.mjs',"http://127.0.0.1:$GatewayPort")
# Confirm signup is disabled by the actual running API, not merely the UI.
$status = & curl.exe -sS -o NUL -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' "http://127.0.0.1:$GatewayPort/api/v1/auth/register"
if ($LASTEXITCODE -ne 0 -or $status -ne '403') { throw 'Public registration guard not active; refusing Funnel.' }
Write-Host "About to expose mock-only demo publicly at $url"
if ((Read-Host 'Type PUBLISH to proceed') -cne 'PUBLISH') { throw 'Publication cancelled; local containers remain running.' }
Invoke-Native 'tailscale' @('funnel','--bg',"--https=$HttpsPort","http://127.0.0.1:$GatewayPort")
Invoke-Native 'tailscale' @('funnel','status')
Write-Host "Project URL: $url"
Write-Host "Verify from a different network; stop with unpublish.ps1 -HttpsPort $HttpsPort."
try { Invoke-Native 'node' @('scripts/smoke-phase6.mjs',$url) } catch { Write-Warning 'Public smoke failed. Funnel may still be active; verify or unpublish immediately.'; throw }

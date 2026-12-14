param([ValidateSet(443,8443,10000)][int]$HttpsPort=10000,[switch]$StopContainers)
. "$PSScriptRoot/common.ps1"
Invoke-Native 'tailscale' @('funnel',"--https=$HttpsPort",'off')
if ($StopContainers) { Invoke-Compose @('stop','nginx','web','api','ai') }
Invoke-Native 'tailscale' @('funnel','status')

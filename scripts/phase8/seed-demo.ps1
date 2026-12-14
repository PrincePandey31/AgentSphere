param([int]$GatewayPort=8096)
. "$PSScriptRoot/common.ps1"
Assert-GatewayPort $GatewayPort
$secure=Read-Host 'Existing demo owner password' -AsSecureString
$ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
    $env:AGENTSPHERE_DEMO_PASSWORD=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    Invoke-Native 'node' @('scripts/phase8/seed-demo.mjs',"http://127.0.0.1:$GatewayPort")
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    Remove-Item Env:AGENTSPHERE_DEMO_PASSWORD -ErrorAction SilentlyContinue
    $secure.Dispose()
}

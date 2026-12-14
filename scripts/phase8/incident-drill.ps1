. "$PSScriptRoot/common.ps1"
$evidence=Get-EvidenceFolder
Write-Host 'Run only on a private synthetic development DB. Stop host dev terminals and unpublish any Funnel first.'
if ((Read-Host 'Type DRILL to stop application containers and run tests') -cne 'DRILL') { throw 'Cancelled' }
Invoke-Compose @('stop','nginx','web','api','ai')
Invoke-Native 'docker' @('compose','up','-d','--wait','--wait-timeout','120')
Invoke-Native 'npm.cmd' @('run','db:generate')
$cases=@(
    @{name='cross-tenant-retrieval-unauthorized-tools-step-limit'; args=@('run','test:phase2')},
    @{name='provider-outage-expired-lease-token-quota'; args=@('run','test:phase5')},
    @{name='simulated-cost-spike-policy'; args=@('run','test:policy')},
    @{name='malformed-model-output'; args=@('exec','-w','@agentsphere/backend','--','tsx','--test','tests/phase7.test.ts')}
)
$results=@()
foreach ($case in $cases) {
    $started=[DateTime]::UtcNow.ToString('o'); $exit=1
    $old=$ErrorActionPreference
    try {
        $ErrorActionPreference='Continue'
        $arguments = $case.args
        & npm.cmd @arguments 2>&1 | Tee-Object -FilePath (Join-Path $evidence ($case.name+'.log'))
        $exit=$LASTEXITCODE
    } finally { $ErrorActionPreference=$old }
    $results += [pscustomobject]@{scenario=$case.name; startedUtc=$started; endedUtc=[DateTime]::UtcNow.ToString('o'); status=$(if ($exit -eq 0) {'PASS'} else {'FAIL'}); exitCode=$exit}
}
$results | ConvertTo-Json -Depth 4 | Set-Content (Join-Path $evidence 'incidents.json') -Encoding ascii
$results | Format-Table -AutoSize
Write-Host "Evidence: $evidence. App remains stopped; restart after review."
if ($results.status -contains 'FAIL') { throw 'One or more incident suites failed.' }

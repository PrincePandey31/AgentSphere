param([int]$GatewayPort=8096,[int]$Samples=1,[int]$IntervalSeconds=15)
. "$PSScriptRoot/common.ps1"
Assert-GatewayPort $GatewayPort
if ($Samples -lt 1 -or $Samples -gt 120 -or $IntervalSeconds -lt 5) { throw 'Use 1-120 samples and interval >=5 seconds.' }
$evidence=Get-EvidenceFolder
$id=Get-DbContainer
$sql=@'
SELECT status, count(*) FROM "Execution" GROUP BY status ORDER BY status;
SELECT 'expired_active', count(*) FROM "Execution" WHERE status IN ('QUEUED','RUNNING','WAITING_APPROVAL') AND "deadlineAt" < now();
SELECT 'monthly_mock_units', COALESCE(sum("inputTokens" + "outputTokens"),0) FROM "TokenUsage" WHERE "createdAt" >= date_trunc('month',now());
SELECT 'monthly_simulated_cost_micros', COALESCE(sum("costMicros"),0) FROM "TokenUsage" WHERE "createdAt" >= date_trunc('month',now());
'@
for ($i=0; $i -lt $Samples; $i++) {
    $state='UNAVAILABLE'; $ms=$null
    $timer=[Diagnostics.Stopwatch]::StartNew()
    try { $r=Invoke-RestMethod -Uri "http://127.0.0.1:$GatewayPort/ready" -TimeoutSec 10; if ($r.status -eq 'ready' -and $r.checks.database -and $r.checks.redis) { $state='READY' } } catch { $state='UNAVAILABLE' }
    $timer.Stop(); $ms=$timer.ElapsedMilliseconds
    $counts=@($sql | & docker exec -i $id sh -ec 'psql -X -v ON_ERROR_STOP=1 -At -F , -U $POSTGRES_USER -d $POSTGRES_DB')
    if ($LASTEXITCODE -ne 0) { $counts=@('database_metrics_unavailable'); $state='UNAVAILABLE' }
    $row=[ordered]@{utc=[DateTime]::UtcNow.ToString('o'); readiness=$state; latencyMs=$ms; counts=$counts}
    $row | ConvertTo-Json -Compress -Depth 4 | Add-Content (Join-Path $evidence 'monitor.jsonl') -Encoding ascii
    $row | ConvertTo-Json -Depth 4 | Write-Host
    if ($i+1 -lt $Samples) { Start-Sleep -Seconds $IntervalSeconds }
}
Invoke-Compose @('ps','-a')
Write-Host "Private evidence: $evidence"

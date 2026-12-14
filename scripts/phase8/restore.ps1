param([Parameter(Mandatory=$true)][string]$BackupFile,[switch]$KeepDatabase)
. "$PSScriptRoot/common.ps1"
$file = (Resolve-Path -LiteralPath $BackupFile).Path
if (-not (Test-Path -LiteralPath "$file.json")) { throw 'Missing SHA256 manifest next to backup.' }
$meta = Get-Content -LiteralPath "$file.json" -Raw | ConvertFrom-Json
if ($meta.sha256 -ne (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -or [long]$meta.bytes -ne (Get-Item -LiteralPath $file).Length) { throw 'Backup integrity check failed.' }
$id = Get-DbContainer
$token = [guid]::NewGuid().ToString('N')
$db = 'as_restore_' + $token.Substring(0,16)
$remote = "/tmp/as-restore-$token.dump"
$created = $false; $passed = $false
$evidence = Get-EvidenceFolder
try {
    Invoke-Native 'docker' @('cp',$file,"${id}:$remote")
    Invoke-Native 'docker' @('exec',$id,'pg_restore','--list',$remote) | Out-Null
    Invoke-Native 'docker' @('exec',$id,'sh','-ec','createdb -U $POSTGRES_USER $1','sh',$db)
    $created = $true
    Invoke-Native 'docker' @('exec',$id,'sh','-ec','pg_restore -U $POSTGRES_USER -d $1 --exit-on-error --no-owner --no-acl $2','sh',$db,$remote)
    $query = @'
SELECT 'vector=' || extversion FROM pg_extension WHERE extname='vector';
SELECT 'tenants=' || count(*) FROM "Tenant";
SELECT 'agents=' || count(*) FROM "Agent";
SELECT 'chunks=' || count(*) FROM "DocumentChunk";
SELECT 'executions=' || count(*) FROM "Execution";
SELECT 'migrations=' || count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL;
SELECT 'cross_tenant_chunks=' || count(*) FROM "DocumentChunk" c JOIN "KnowledgeSource" s ON s.id=c."sourceId" WHERE c."tenantId"<>s."tenantId";
'@
    # Pass SQL through stdin, avoiding Windows native quote mangling.
    $lines = @($query | & docker exec -i $id sh -ec 'psql -X -v ON_ERROR_STOP=1 -At -U $POSTGRES_USER -d $1' sh $db)
    if ($LASTEXITCODE -ne 0) { throw 'Restored database integrity query failed.' }
    if (-not ($lines -match '^vector=.+') -or -not ($lines -match '^migrations=[1-9][0-9]*$') -or -not ($lines -contains 'cross_tenant_chunks=0')) { throw 'Restore integrity assertions failed.' }
    $passed = $true
    [ordered]@{status='PASS'; database=$db; retained=[bool]$KeepDatabase; backupSha256=$meta.sha256; checks=$lines; completedUtc=[DateTime]::UtcNow.ToString('o')} | ConvertTo-Json -Depth 4 | Set-Content (Join-Path $evidence 'restore.json') -Encoding ascii
    $lines | Write-Host
    Write-Host "Restore drill passed: $evidence"
    if ($KeepDatabase) { Write-Host "Recovered database retained: $db. Live database unchanged." }
} finally {
    & docker exec $id rm -f $remote | Out-Null
    if ($created -and (-not $KeepDatabase -or -not $passed)) {
        Invoke-Native 'docker' @('exec',$id,'sh','-ec','dropdb -U $POSTGRES_USER $1','sh',$db)
    }
}

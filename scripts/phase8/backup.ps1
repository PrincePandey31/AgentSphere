param([string]$BackupDirectory = '')
. "$PSScriptRoot/common.ps1"
if (-not $BackupDirectory) { $BackupDirectory = Join-Path $script:Root '.cache/backups' }
New-Item -ItemType Directory -Force -Path $BackupDirectory | Out-Null
$BackupDirectory = (Resolve-Path $BackupDirectory).Path
$id = Get-DbContainer
$stamp = (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8)
$name = "agentsphere-$stamp.dump"
$remote = "/tmp/$name"
$local = Join-Path $BackupDirectory $name
try {
    Invoke-Native 'docker' @('exec',$id,'sh','-ec','umask 077; pg_dump -U $POSTGRES_USER -d $POSTGRES_DB --format=custom --no-owner --no-acl -f $1','sh',$remote)
    Invoke-Native 'docker' @('exec',$id,'pg_restore','--list',$remote) | Out-Null
    Invoke-Native 'docker' @('cp',"${id}:$remote",$local)
    $hash = (Get-FileHash -LiteralPath $local -Algorithm SHA256).Hash
    $meta = [ordered]@{file=$name; sha256=$hash; bytes=(Get-Item -LiteralPath $local).Length; createdUtc=[DateTime]::UtcNow.ToString('o'); format='pg_dump custom'; scope='PostgreSQL only'}
    $meta | ConvertTo-Json | Set-Content -LiteralPath "$local.json" -Encoding ascii
    Write-Host "Backup created: $local" -ForegroundColor Green
    Write-Host 'Keep the dump and manifest private. Back up .env separately in encrypted storage.'
} finally {
    & docker exec $id rm -f $remote | Out-Null
}

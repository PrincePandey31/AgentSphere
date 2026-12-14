$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
& docker compose -f compose.yml -f compose.phase6.yml stop
if ($LASTEXITCODE -ne 0) { throw 'Docker Compose stop failed.' }

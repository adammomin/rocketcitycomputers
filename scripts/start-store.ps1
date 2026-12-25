param([switch]$TestStore)
$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)
$env:RCC_STORE_KEY = (Get-Content .env.local | Where-Object { $_ -match '^RCC_STORE_KEY=' }) -replace '^RCC_STORE_KEY=', ''
if (!$env:RCC_STORE_KEY) { throw 'Missing RCC_STORE_KEY' }
if ($TestStore) { & .\.local\pb0406\pocketbase.exe serve --http=127.0.0.1:8091 --dir=".local/test-store-$PID" --hooksDir=pb_hooks --migrationsDir=pb_migrations --dev=false; exit }
& .\.local\pb0406\pocketbase.exe serve --http=127.0.0.1:8090 --dir=.local/store --hooksDir=pb_hooks --migrationsDir=pb_migrations --dev=false

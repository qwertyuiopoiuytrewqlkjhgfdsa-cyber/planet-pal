# Rebuilds Planet Pal from scratch.  Add -Fetch to download fresh game data first.
param([switch]$Fetch)
$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot\app"
if ($Fetch) { node build-data.js --fetch } else { node build-data.js }
Set-Location "$PSScriptRoot\app\host"
dotnet publish -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true -o "$PSScriptRoot\dist"
Get-Item "$PSScriptRoot\dist\PlanetPal.exe" | Select-Object Name, @{n='MB';e={[math]::Round($_.Length/1MB,1)}}

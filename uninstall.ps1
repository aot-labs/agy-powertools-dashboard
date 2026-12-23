#Requires -Version 5.1
param(
  [switch]$KeepData
)
$ErrorActionPreference = 'Stop'

$ModId = 'agy-powertools-mods-web-panel'
$PluginDir = Join-Path $HOME ".gemini\config\plugins\$ModId"
$DataDir = Join-Path $HOME ".gemini\antigravity\plugin_data\$ModId"

if (Test-Path $PluginDir) {
  Remove-Item -Recurse -Force $PluginDir
  Write-Host "Removed $PluginDir"
} else {
  Write-Host "Plugin directory not found: $PluginDir"
}

if (-not $KeepData -and (Test-Path $DataDir)) {
  Remove-Item -Recurse -Force $DataDir
  Write-Host "Removed $DataDir"
} elseif ($KeepData) {
  Write-Host "Preserved data directory: $DataDir"
}

#Requires -Version 5.1
$ErrorActionPreference = 'Stop'

$ModId = 'agy-powertools-dashboard'
$SrcDir = (Resolve-Path $PSScriptRoot).Path
$DestDir = Join-Path $HOME ".gemini\config\plugins\$ModId"

function Normalize-Dir([string]$Path) {
  return [System.IO.Path]::GetFullPath($Path).TrimEnd('\', '/').ToLowerInvariant()
}

if ((Normalize-Dir $SrcDir) -eq (Normalize-Dir $DestDir)) {
  Write-Host "$ModId is already installed at $DestDir"
  exit 0
}

New-Item -ItemType Directory -Force -Path $DestDir | Out-Null

$Items = @('plugin.json', 'mcp_config.json', 'README.md', 'LICENSE', 'assets', 'server', 'ui')
foreach ($Item in $Items) {
  $From = Join-Path $SrcDir $Item
  $To = Join-Path $DestDir $Item
  if (Test-Path $From) {
    if (Test-Path $To) {
      Remove-Item -Recurse -Force $To
    }
    Copy-Item -Recurse -Force $From $To
  }
}

Write-Host "Installed $ModId to $DestDir"
Write-Host "Open 'Powertools Dashboard' from the sidebar or side pane '+' menu (refresh/restart Antigravity if not shown yet)."

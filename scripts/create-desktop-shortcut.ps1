$ErrorActionPreference = 'Stop'

$rootDir = Split-Path -Parent $PSScriptRoot
$electronExe = Join-Path $rootDir 'node_modules\electron\dist\electron.exe'
$iconPath = Join-Path $rootDir 'assets\icon.ico'
$desktopDir = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktopDir 'Multi Muse.lnk'

if (-not (Test-Path $electronExe)) {
  throw "Electron executable tidak ditemukan di $electronExe. Jalankan npm install terlebih dahulu."
}
if (-not (Test-Path $iconPath)) {
  & (Join-Path $PSScriptRoot 'generate-icon.ps1')
}

$wsh = New-Object -ComObject WScript.Shell
$shortcut = $wsh.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $electronExe
$shortcut.Arguments = '.'
$shortcut.WorkingDirectory = $rootDir
$shortcut.IconLocation = "$iconPath,0"
$shortcut.Description = 'Multi Muse — Multi-Account Meta Muse & Workspace Kru'
$shortcut.Save()

Write-Output "Shortcut dibuat di: $shortcutPath"

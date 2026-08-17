# screenshot.ps1 — Dashboard-Screenshots via Playwright.
#
# Dünner Wrapper um tools/dashboard/capture.mjs. Playwright ist lokale
# devDependency; reicht alle Argumente an das Node-Skript weiter.
#
# Ohne -Out landen die PNGs je Dashboard in einem eigenen Unterordner NEBEN der
# HTML (z.B. Dashboard/bwb-dashboard-2026-08-17/ → main.png, ap1-aufgaben.png).
# Mit -Out bleibt das flache Schema <out>/<base>--<szene>.png.
#
# Beispiele:
#   .\screenshot.ps1 Dashboard\bwb-dashboard-2026-08-17.html
#   .\screenshot.ps1 Dashboard\bwb-dashboard-2026-08-17.html -Width 1280
#   .\screenshot.ps1 Dashboard\bwb-dashboard-2026-08-17.html -Scenes tools\dashboard\eigene-szenen.json
#
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$File,

    [string]$Out,
    [int]$Width = 1280,
    [string]$Scenes
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$capture = Join-Path $root 'tools\dashboard\capture.mjs'

$cmdArgs = @($capture, $File, '--width', $Width)
if ($Out)    { $cmdArgs += @('--out', $Out) }
if ($Scenes) { $cmdArgs += @('--scenes', $Scenes) }

Write-Host "→ node $($cmdArgs -join ' ')" -ForegroundColor Cyan
& node @cmdArgs
exit $LASTEXITCODE

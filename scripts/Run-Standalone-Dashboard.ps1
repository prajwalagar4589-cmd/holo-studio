param(
    [int]$Port = 8000,
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$serverDir = Join-Path $repoRoot "claude-build"
$serverFile = Join-Path $serverDir "server.py"
$dashboardFile = Join-Path $serverDir "holo-studio-dashboard.html"

if (-not (Test-Path $serverFile)) { throw "Dashboard server not found: $serverFile" }
if (-not (Test-Path $dashboardFile)) { throw "Dashboard HTML not found: $dashboardFile" }

$listener = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if (-not $listener) {
    $python = Get-Command py -ErrorAction SilentlyContinue
    if ($python) {
        Start-Process -FilePath $python.Source -ArgumentList @("-3", "server.py") -WorkingDirectory $serverDir
    } else {
        $python = Get-Command python -ErrorAction Stop
        Start-Process -FilePath $python.Source -ArgumentList @("server.py") -WorkingDirectory $serverDir
    }
    $ready = $false
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Milliseconds 500
        $listener = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
        if ($listener) { $ready = $true; break }
    }
    if (-not $ready) { throw "Dashboard server did not start on port $Port. Check Python output and port conflicts." }
}

$url = "http://127.0.0.1:$Port/"
Write-Host "Holo Studio standalone prototype: $url"
Write-Host "Stop the server by closing its Python process window or ending the process listening on port $Port."
if (-not $NoBrowser) { Start-Process $url }

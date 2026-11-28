# build.ps1 - compile src/bookshop.c into bin/bookshop.exe
#
# Usage:
#   .\build.ps1
#
# Requires gcc on PATH. Uses -std=c99 -Wall -Wextra so any warning is visible.

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$src  = Join-Path $root 'src\bookshop.c'
$bin  = Join-Path $root 'bin'
$exe  = Join-Path $bin 'bookshop.exe'

New-Item -ItemType Directory -Path $bin -Force | Out-Null
if (-not (Test-Path $src)) { throw "Source not found: $src" }

$output = & gcc -std=c99 -Wall -Wextra -O2 $src -o $exe 2>&1

if ($LASTEXITCODE -ne 0) {
    Write-Host "FAIL  bookshop.c" -ForegroundColor Red
    $output | ForEach-Object { Write-Host ("      " + $_) }
    exit 1
} elseif ($output) {
    Write-Host "WARN  bookshop.c" -ForegroundColor Yellow
    $output | ForEach-Object { Write-Host ("      " + $_) }
} else {
    Write-Host "ok    bookshop.c -> bin\bookshop.exe" -ForegroundColor DarkGray
}

Write-Host "built 1/1 program(s), 0 failure(s)"

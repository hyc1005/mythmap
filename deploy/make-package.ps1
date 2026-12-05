#requires -Version 5.1
[CmdletBinding()]
param(
  [string]$OutputDirectory = '',
  [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
$DeployDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Root = Split-Path -Parent $DeployDir
$Frontend = Join-Path $Root 'frontend'
$commit = (& git -C $Root rev-parse --short=7 HEAD)
$stamp = Get-Date
$OutputDirectory = if ($OutputDirectory) { [System.IO.Path]::GetFullPath($OutputDirectory) } else { Join-Path $Root ("output\deploy\static-{0:yyyy-MM-dd}-{1}" -f $stamp, $commit) }
$Stage = Join-Path $OutputDirectory 'mythmap-static'
$Site = Join-Path $Stage 'site'
$Zip = Join-Path $OutputDirectory ("mythmap-static-{0:yyyyMMdd}-{1}.zip" -f $stamp, $commit)
$Partial = "$Zip.partial"

function Fail([string]$Message) { Write-Host "ERROR: $Message" -ForegroundColor Red; exit 1 }

if ($commit -notmatch '^[0-9a-f]{7,40}$') { Fail 'Could not identify the Git commit.' }
if ((Test-Path -LiteralPath $Zip) -or (Test-Path -LiteralPath $Partial)) {
  Fail 'An archive already exists. Choose a new -OutputDirectory.'
}
$Python = Get-Command python, python3, py -CommandType Application -ErrorAction SilentlyContinue |
  Where-Object {
    & $_.Source -c 'import sys; raise SystemExit(sys.version_info[:2] < (3, 10))' 2>$null
    $LASTEXITCODE -eq 0
  } | Select-Object -First 1
if (-not $Python) { Fail 'Python 3.10 or newer is required to create the ZIP.' }

New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
if (-not $SkipBuild) {
  $Node = (Get-Command node -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
  if (Test-Path -LiteralPath $Stage) { Fail 'A staging directory already exists. Choose a new -OutputDirectory.' }
  New-Item -ItemType Directory -Path $Stage | Out-Null
  New-Item -ItemType Directory -Path $Site | Out-Null
  Push-Location $Frontend
  try {
    Write-Host 'Building static site with base "/"...'
    & $Node node_modules/vite/bin/vite.js build --base / --outDir $Site --emptyOutDir --logLevel warn
    if ($LASTEXITCODE -ne 0) { Fail 'Vite build failed.' }
    & $Node scripts/verify-publish.mjs $Site
    if ($LASTEXITCODE -ne 0) { Fail 'The staged build failed publishing verification.' }
  } finally { Pop-Location }
} elseif (-not (Test-Path -LiteralPath $Site)) {
  Fail "No staged site found at $Site; run without -SkipBuild."
} elseif (-not (Select-String -LiteralPath (Join-Path $Stage 'PACKAGE-INFO.txt') -Pattern "^commit: $commit$" -Quiet -ErrorAction SilentlyContinue)) {
  Fail 'The staged site must have package metadata matching the current Git commit.'
}

foreach ($relative in @('index.html', 'opening-film.html', 'data/myth-world.json', 'assets')) {
  if (-not (Test-Path -LiteralPath (Join-Path $Site $relative))) { Fail "Build output is missing: $relative" }
}

if (-not $SkipBuild) {
  $launcher = -join [char[]](0x4e00, 0x952e, 0x90e8, 0x7f72)
  $supportFiles = @('Deploy.ps1', 'deploy.sh', 'serve.py', 'README.md', "${launcher}.cmd", "${launcher}.command", "${launcher}.sh")
  foreach ($name in $supportFiles) {
    Copy-Item -LiteralPath (Join-Path $DeployDir $name) -Destination $Stage
  }

  $files = Get-ChildItem -LiteralPath $Site -Recurse -Force -File | Sort-Object FullName
  $lines = foreach ($file in $files) {
    $relative = 'site/' + $file.FullName.Substring($Site.Length + 1).Replace('\', '/')
    $hash = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $relative"
  }
  $utf8 = [System.Text.UTF8Encoding]::new($false)
  [System.IO.File]::WriteAllText((Join-Path $Stage 'SHA256SUMS'), (($lines -join "`n") + "`n"), $utf8)

  $totalBytes = ($files | Measure-Object Length -Sum).Sum
  $info = @(
    'MythMap static deployment package',
    "built:  $(Get-Date -Format o)",
    "commit: $commit",
    'base:   /',
    "files:  $($files.Count)",
    "bytes:  $totalBytes"
  ) -join "`n"
  [System.IO.File]::WriteAllText((Join-Path $Stage 'PACKAGE-INFO.txt'), $info + "`n", $utf8)
}

Write-Host 'Compressing the verified file list...'
& $Python.Source (Join-Path $DeployDir 'package-archive.py') $Partial --stage $Stage
if ($LASTEXITCODE -ne 0) { Fail 'ZIP creation or verification failed.' }
Move-Item -LiteralPath $Partial -Destination $Zip
Write-Host ("Package: {0} ({1:N1} MB)" -f $Zip, ((Get-Item -LiteralPath $Zip).Length / 1MB)) -ForegroundColor Green
Write-Host "Stage kept for inspection: $Stage"

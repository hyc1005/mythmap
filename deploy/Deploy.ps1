#requires -Version 5.1
[CmdletBinding()]
param(
  [ValidateSet('serve', 'copy', 'verify')]
  [string]$Mode = 'serve',
  [int]$Port = 8080,
  [string]$Target = '',
  [switch]$Force,
  [switch]$Foreground,
  [switch]$Open
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Site = Join-Path $Root 'site'
$Sums = Join-Path $Root 'SHA256SUMS'
$Required = @(
  'site/index.html',
  'site/opening-film.html',
  'site/data/myth-world.json',
  'site/assets'
)

function Fail([string]$Message) {
  Write-Host "ERROR: $Message" -ForegroundColor Red
  exit 1
}

function Confirm-Step([string]$Message) {
  if ($Force) { return }
  $answer = Read-Host "$Message [y/N]"
  if ($answer -notmatch '^(y|yes)$') {
    Write-Host 'Cancelled.'
    exit 0
  }
}

Write-Host '== MythMap static deployment ==' -ForegroundColor Cyan
Write-Host "Package: $Root"
Write-Host "Mode:    $Mode"

# 1. Environment
if ($PSVersionTable.PSVersion.Major -lt 5) { Fail 'PowerShell 5.1 or newer is required.' }
$Python = $null
if ($Mode -eq 'serve') {
  foreach ($candidate in @('python', 'python3', 'py')) {
    $command = Get-Command $candidate -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $command) { continue }
    try {
      & $command.Source -c 'import sys; raise SystemExit(sys.version_info[:2] < (3, 10))' 2>$null
      if ($LASTEXITCODE -eq 0) { $Python = $command.Source; break }
    } catch { }
  }
  if (-not $Python) { Fail 'Python 3.10 or newer is required to serve the package.' }
}

# 2. File integrity
foreach ($relative in $Required) {
  if (-not (Test-Path -LiteralPath (Join-Path $Root $relative))) { Fail "Missing required path: $relative" }
}
if (-not (Test-Path -LiteralPath $Sums)) { Fail 'SHA256SUMS is missing.' }
$files = @(Get-ChildItem -LiteralPath $Site -Recurse -Force)
if (((Get-Item -LiteralPath $Site).Attributes -band [IO.FileAttributes]::ReparsePoint) -or
    ($files | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint })) { Fail 'The site contains links.' }
$remaining = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
foreach ($file in $files) {
  if (-not $file.PSIsContainer) { [void]$remaining.Add('site/' + $file.FullName.Substring($Site.Length + 1).Replace('\', '/')) }
}
$checked = 0
$sha = [System.Security.Cryptography.SHA256]::Create()
try {
  foreach ($line in Get-Content -LiteralPath $Sums -Encoding UTF8) {
    if ($line -notmatch '^([0-9a-f]{64})\s{2}(.+)$') { Fail "Malformed checksum line: $line" }
    $expected = $Matches[1]
    $relative = $Matches[2]
    if (-not $remaining.Remove($relative)) { Fail "Unknown or duplicate checksum path: $relative" }
    $path = Join-Path $Root $relative
    if (-not (Test-Path -LiteralPath $path)) { Fail "Missing packaged file: $relative" }
    $stream = [System.IO.File]::OpenRead($path)
    try { $actual = [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '').ToLowerInvariant() }
    finally { $stream.Dispose() }
    if ($actual -ne $expected) { Fail "Checksum mismatch: $relative" }
    $checked++
  }
} finally {
  $sha.Dispose()
}
if ($remaining.Count) { Fail 'SHA256SUMS does not list every site file.' }
Write-Host "Integrity: $checked files match SHA256SUMS" -ForegroundColor Green
if ($Mode -eq 'verify') { return }

if ($Mode -eq 'copy' -and -not $Target) { Fail 'Copy mode needs -Target <directory>.' }
if ($Mode -eq 'serve') {
  if ($Port -lt 1 -or $Port -gt 65535) { Fail 'Port must be between 1 and 65535.' }
  $inUse = $false
  try {
    $client = [System.Net.Sockets.TcpClient]::new()
    $client.Connect('127.0.0.1', $Port)
    $inUse = $true
  } catch {
    $inUse = $false
  } finally {
    if ($client) { $client.Dispose() }
  }
  if ($inUse) { Fail "Port $Port is already in use." }
} else {
  $Target = [System.IO.Path]::GetFullPath($Target)
  if (-not (Test-Path -LiteralPath $Target)) {
    New-Item -ItemType Directory -Path $Target | Out-Null
  }
  if ((Get-ChildItem -LiteralPath $Target -Force | Measure-Object).Count -gt 0 -and -not $Force) {
    Fail 'Target directory is not empty. Re-run with -Force to overwrite.'
  }
  $probe = Join-Path $Target '.write-test'
  try { [System.IO.File]::WriteAllText($probe, 'ok'); Remove-Item -LiteralPath $probe -Force }
  catch { Fail "Target is not writable: $Target" }
  Write-Host "Target:  $Target"
}

# 3. Confirm
$sizeMb = [math]::Round(((Get-ChildItem -LiteralPath $Site -Recurse -File | Measure-Object Length -Sum).Sum / 1MB), 1)
Write-Host "Files:   $checked checks; site size $sizeMb MB"
Confirm-Step "Deploy the verified static site now?"

# 4. Serve or copy
if ($Mode -eq 'serve') {
  $url = "http://127.0.0.1:$Port/"
  $server = Join-Path $Root 'serve.py'
  if ($Foreground) {
    $serverArgs = @($server, $Port)
    if ($Open) { $serverArgs += '--open' }
    & $Python @serverArgs
    exit $LASTEXITCODE
  } else {
    $process = Start-Process -FilePath $Python -ArgumentList ('"{0}" {1}' -f $server, $Port) -WorkingDirectory $Root -PassThru -WindowStyle Hidden
    $ready = $false
    for ($attempt = 0; $attempt -lt 20 -and -not $process.HasExited; $attempt++) {
      try {
        $request = [System.Net.WebRequest]::Create($url)
        $request.Proxy = $null
        $request.Timeout = 1000
        $reply = $request.GetResponse()
        try { $ready = [int]$reply.StatusCode -eq 200 -and -not $process.HasExited }
        finally { $reply.Dispose() }
        if ($ready) { break }
      } catch {}
      Start-Sleep -Milliseconds 250
    }
    if (-not $ready) {
      if (-not $process.HasExited) { Stop-Process -InputObject $process }
      Fail "The local server did not return the home page at $url."
    }
    if ($Open) { Start-Process $url }
    Write-Host "Serving $url (PID $($process.Id))" -ForegroundColor Green
    Write-Host 'Press Ctrl+C in the serving terminal or stop the Python process to finish.'
  }
} else {
  Get-ChildItem -LiteralPath $Site -Force | Copy-Item -Destination $Target -Recurse -Force
  if (-not (Test-Path -LiteralPath (Join-Path $Target 'index.html'))) { Fail 'Copy finished but index.html is missing.' }
  Write-Host "Copied to $Target" -ForegroundColor Green
  Write-Host 'Point any static web server at this directory; no Node or API process is needed.'
}

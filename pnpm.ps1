$ErrorActionPreference = 'Stop'
$selfPath = [System.IO.Path]::GetFullPath($PSCommandPath)
$selfDir = Split-Path -Parent $selfPath
$localCmd = [System.IO.Path]::GetFullPath((Join-Path $selfDir 'pnpm.cmd'))

$candidates = @()
if ($env:APPDATA) { $candidates += (Join-Path $env:APPDATA 'npm\pnpm.cmd') }
if ($env:LOCALAPPDATA) { $candidates += (Join-Path $env:LOCALAPPDATA 'pnpm\pnpm.cmd') }
if ($env:ProgramFiles) { $candidates += (Join-Path $env:ProgramFiles 'nodejs\pnpm.cmd') }

$target = $candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $target) {
  $target = Get-Command pnpm.cmd -All -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty Source |
    Where-Object {
      $full = [System.IO.Path]::GetFullPath($_)
      ($full -ine $selfPath) -and ($full -ine $localCmd)
    } |
    Select-Object -First 1
}

if (-not $target) {
  [Console]::Error.WriteLine("pnpm.cmd not found outside $selfDir")
  exit 127
}

& $target @args
exit $LASTEXITCODE

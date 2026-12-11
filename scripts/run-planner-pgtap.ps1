[CmdletBinding()]
param(
  [ValidateSet('local', 'hosted')]
  [string]$Mode = 'local',
  [string]$ProjectRef,
  [switch]$AllowRemoteIsolatedTest
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $repo

$developmentProjectRef = 'ihjoxtdrmlgruhousjhb'
$testFile = Join-Path $repo 'supabase\tests\004_planner_goals.sql'
$supabase = Join-Path $repo 'node_modules\.bin\supabase.cmd'

if (-not (Test-Path -LiteralPath $supabase)) {
  throw 'The workspace Supabase CLI is not installed. Run pnpm install first.'
}

if (-not (Test-Path -LiteralPath $testFile)) {
  throw "Planner pgTAP test was not found: $testFile"
}

function Invoke-Checked {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Command,
    [Parameter(Mandatory = $true)]
    [string[]]$Arguments
  )

  & $Command @Arguments
  if ($LASTEXITCODE -ne 0) {
    throw "Command failed with exit code ${LASTEXITCODE}: $Command"
  }
}

if ($Mode -eq 'local') {
  $docker = Get-Command docker -ErrorAction SilentlyContinue
  if (-not $docker) {
    throw 'Docker CLI is unavailable. Use -Mode hosted with a separately provisioned test project.'
  }

  & $docker.Source info 1>$null 2>$null
  if ($LASTEXITCODE -ne 0) {
    throw 'Docker Linux engine is unavailable. No local database was changed.'
  }

  Write-Host 'Starting the isolated local Supabase stack.'
  Invoke-Checked -Command $supabase -Arguments @('start')
  Write-Host 'Resetting only the local Supabase database from migrations.'
  Invoke-Checked -Command $supabase -Arguments @('db', 'reset', '--local')
  Write-Host 'Running only supabase/tests/004_planner_goals.sql locally.'
  Invoke-Checked -Command $supabase -Arguments @('test', 'db', $testFile, '--local')
  exit 0
}

if (-not $AllowRemoteIsolatedTest) {
  throw 'Hosted execution is disabled by default. Re-run with -AllowRemoteIsolatedTest only after verifying the target is a disposable test project.'
}

if ([string]::IsNullOrWhiteSpace($ProjectRef)) {
  throw 'Hosted execution requires -ProjectRef for the isolated Supabase project.'
}

if ($ProjectRef -eq $developmentProjectRef) {
  throw 'Refusing to run planner pgTAP against StudyTrack Dev.'
}

$databaseUrl = $env:STUDYTRACK_PGTAP_DATABASE_URL
if ([string]::IsNullOrWhiteSpace($databaseUrl)) {
  throw 'Set STUDYTRACK_PGTAP_DATABASE_URL in the current PowerShell session. Its value is never printed or committed.'
}

$psql = Get-Command psql -ErrorAction SilentlyContinue
if (-not $psql) {
  throw 'The PostgreSQL client (psql) is unavailable. Install the PostgreSQL client tools, then rerun against the isolated project.'
}

Write-Host "Running the planner suite against isolated project ref $ProjectRef."
Write-Host 'The database URL is supplied from the process environment and is not displayed.'
$output = & $psql.Source '--dbname' $databaseUrl '--set=ON_ERROR_STOP=1' '--file' $testFile 2>&1
$exitCode = $LASTEXITCODE
$output | Write-Output
if ($exitCode -ne 0) {
  throw "psql failed with exit code ${exitCode}."
}
$outputText = $output -join "`n"
if ($outputText -match '(?m)^\s*not ok\b') {
  throw 'Planner pgTAP reported one or more failed assertions.'
}

$ErrorActionPreference = "Stop"

# Agentic Kit one-line installer for Windows PowerShell

$RepoUrl = if ($env:AGENTIC_KIT_REPO) { $env:AGENTIC_KIT_REPO } else { "https://github.com/dubbyding/agentic-kit.git" }
$Branch = if ($env:AGENTIC_KIT_BRANCH) { $env:AGENTIC_KIT_BRANCH } else { "main" }
$InstallDir = if ($env:AGENTIC_KIT_HOME) { $env:AGENTIC_KIT_HOME } else { Join-Path $HOME ".agentic-kit-cli" }
$BinDir = if ($env:AGENTIC_KIT_BIN_DIR) { $env:AGENTIC_KIT_BIN_DIR } else { Join-Path $HOME ".local\bin" }
$Targets = $env:AGENTIC_KIT_TARGETS
$SkipGlobal = $env:AGENTIC_KIT_SKIP_GLOBAL -eq "1"
$NoModifyPath = $env:AGENTIC_KIT_NO_MODIFY_PATH -eq "1"

function Write-Log($msg) { Write-Host "[agentic-kit] $msg" }

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  throw "git is required but was not found in PATH."
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js (>= 22.18) is required. Install from https://nodejs.org/"
}

$NodeMajor = [int](node -p 'Number(process.versions.node.split(".")[0])')
if ($NodeMajor -lt 22) {
  throw "Node.js >= 22.18 is required for native TypeScript execution."
}

if (Test-Path (Join-Path $InstallDir ".git")) {
  Write-Log "Updating existing installation in $InstallDir..."
  git -C $InstallDir fetch origin $Branch --depth 1
  git -C $InstallDir checkout $Branch 2>$null
  git -C $InstallDir pull --ff-only origin $Branch
} else {
  Write-Log "Cloning $RepoUrl ($Branch) into $InstallDir..."
  if (Test-Path $InstallDir) { Remove-Item -Recurse -Force $InstallDir }
  git clone --depth 1 --branch $Branch $RepoUrl $InstallDir
}

New-Item -ItemType Directory -Force -Path $BinDir | Out-Null
$Entry = Join-Path $InstallDir "bin\agentic-kit.mjs"

foreach ($ShimName in @("agentic-kit", "akit")) {
  $CmdShim = Join-Path $BinDir "$ShimName.cmd"
  "@echo off`r`nnode `"$Entry`" %*`r`n" | Set-Content -Path $CmdShim -Encoding ASCII
}
Write-Log "Installed CLI shims in $BinDir"

if (-not $NoModifyPath) {
  $UserPath = [Environment]::GetEnvironmentVariable("Path", "User")
  $Parts = if ($UserPath) { $UserPath -split ";" | Where-Object { $_ } } else { @() }
  if (-not ($Parts -contains $BinDir)) {
    $NewPath = ($Parts + $BinDir) -join ";"
    [Environment]::SetEnvironmentVariable("Path", $NewPath, "User")
    $env:Path = "$BinDir;$env:Path"
    Write-Log "Added $BinDir to User PATH."
  }
}

if (-not $SkipGlobal) {
  Write-Log "Installing global agentic-kit skills & rules across harnesses..."
  if ($Targets) {
    node $Entry install-global --targets $Targets
  } else {
    node $Entry install-global
  }
}

Write-Log "Running environment doctor check..."
node $Entry doctor $InstallDir

Write-Host "`nDone! Bootstrap any folder with:`n  agentic-kit init C:\path\to\your-workspace"

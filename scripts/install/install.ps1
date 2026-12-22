# Trades-Runtime one-click installer for Windows PowerShell.
# Author: Aziel Eliab. Local-first. Does not start a shop pilot.
$ErrorActionPreference = "Stop"
$Origin = if ($env:TRADES_RUNTIME_ORIGIN) { $env:TRADES_RUNTIME_ORIGIN } else { "https://trades-runtime.vibelock.workers.dev" }
$Port = if ($env:TRADES_RUNTIME_PORT) { $env:TRADES_RUNTIME_PORT } else { "8787" }
$Root = if ($env:TRADES_RUNTIME_HOME) { $env:TRADES_RUNTIME_HOME } else { Join-Path $HOME "trades-runtime" }

Write-Host "Trades-Runtime installer"
Write-Host "live_backends false. pilot_started false. Local desk only."

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Write-Host "Node.js 20 or newer is required. Install Node, then re-run this script."
  exit 1
}

New-Item -ItemType Directory -Force -Path $Root | Out-Null
Set-Location $Root

if (-not (Test-Path "package.json")) {
  Write-Host "Downloading the optional pack from $Origin/download"
  Invoke-WebRequest -Uri "$Origin/download" -OutFile "trades-runtime.tgz"
  tar -xzf trades-runtime.tgz
  if (Test-Path "package") {
    Copy-Item -Path "package\*" -Destination $Root -Recurse -Force
  }
}

if (-not (Test-Path "package.json")) {
  Write-Host "Could not find trades-runtime package.json in $Root"
  exit 1
}

npm install

$ollama = Get-Command ollama -ErrorAction SilentlyContinue
if ($ollama) {
  Write-Host "Ollama is installed."
  Write-Host "Optional model pull: ollama pull qwen2.5"
} else {
  Write-Host "Ollama is not installed. The desk still runs in deterministic mode."
  Write-Host "Install from https://ollama.com/download then: ollama serve; ollama pull qwen2.5"
}

Write-Host "Starting local desk on http://127.0.0.1:$Port"
Start-Process "http://127.0.0.1:$Port"
npx tsx src/cli.ts desk --port $Port

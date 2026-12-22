/** Installer text served by the public Worker and mirrored under scripts/install/. */

export const INSTALL_SH = `#!/bin/sh
# Trades-Runtime one-click installer for macOS and Linux.
# Author: Aziel Eliab. Local-first. Does not start a shop pilot.
set -eu

ORIGIN="\${TRADES_RUNTIME_ORIGIN:-https://trades-runtime.vibelock.workers.dev}"
PORT="\${TRADES_RUNTIME_PORT:-8787}"
ROOT="\${TRADES_RUNTIME_HOME:-$HOME/trades-runtime}"

echo "Trades-Runtime installer"
echo "live_backends false. pilot_started false. Local desk only."

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20 or newer is required. Install Node, then re-run this script."
  exit 1
fi

NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "Node.js 20 or newer is required. Found $(node -v)."
  exit 1
fi

mkdir -p "$ROOT"
cd "$ROOT"

if [ ! -f package.json ]; then
  echo "Downloading the optional pack from $ORIGIN/download"
  curl -fsSL "$ORIGIN/download" -o trades-runtime.tgz
  tar -xzf trades-runtime.tgz
  if [ -d package ]; then
    cp -R package/. .
  fi
fi

if [ ! -f package.json ]; then
  echo "Could not find trades-runtime package.json in $ROOT"
  exit 1
fi

npm install

if command -v ollama >/dev/null 2>&1; then
  echo "Ollama is installed."
  if ! curl -fsS "http://127.0.0.1:11434/api/tags" >/dev/null 2>&1; then
    echo "Start Ollama with: ollama serve"
  fi
  echo "Optional model pull: ollama pull qwen2.5"
else
  echo "Ollama is not installed. The desk still runs in deterministic mode."
  echo "Install from https://ollama.com/download then: ollama serve && ollama pull qwen2.5"
fi

echo "Starting local desk on http://127.0.0.1:$PORT"
npx tsx src/cli.ts desk --port "$PORT" &
DESK_PID=$!
sleep 2

if command -v open >/dev/null 2>&1; then
  open "http://127.0.0.1:$PORT" || true
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://127.0.0.1:$PORT" || true
else
  echo "Open http://127.0.0.1:$PORT"
fi

wait "$DESK_PID"
`;

export const INSTALL_PS1 = `# Trades-Runtime one-click installer for Windows PowerShell.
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
    Copy-Item -Path "package\\*" -Destination $Root -Recurse -Force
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
`;

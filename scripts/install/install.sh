#!/bin/sh
# Trades-Runtime one-click installer for macOS and Linux.
# Author: Aziel Eliab. Local-first. Does not start a shop pilot.
set -eu

ORIGIN="${TRADES_RUNTIME_ORIGIN:-https://trades-runtime.vibelock.workers.dev}"
PORT="${TRADES_RUNTIME_PORT:-8787}"
ROOT="${TRADES_RUNTIME_HOME:-$HOME/trades-runtime}"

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

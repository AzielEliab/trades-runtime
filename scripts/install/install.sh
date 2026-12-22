#!/bin/sh
# Trades-Runtime one-click installer for macOS and Linux.
# Author: Aziel Eliab. Local-first. Does not start a shop pilot.
set -eu

ORIGIN="${TRADES_RUNTIME_ORIGIN:-https://trades-runtime.vibelock.workers.dev}"
PORT="${TRADES_RUNTIME_PORT:-8787}"
ROOT="${TRADES_RUNTIME_HOME:-$HOME/trades-runtime}"

echo "Trades-Runtime installer"
echo "live_backends false. pilot_started false. Local desk only."

case "$ORIGIN" in
  https://*) ;;
  http://127.0.0.1|http://127.0.0.1:*|http://localhost|http://localhost:*) ;;
  *)
    echo "TRADES_RUNTIME_ORIGIN must be https:// (http://127.0.0.1 or http://localhost only for local testing)."
    exit 1
    ;;
esac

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

sha256_file() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$1" | awk '{print $1}'
  else
    node -e "const fs=require('fs'); const c=require('crypto'); process.stdout.write(c.createHash('sha256').update(fs.readFileSync(process.argv[1])).digest('hex'))" "$1"
  fi
}

if [ ! -f package.json ]; then
  echo "Downloading the optional pack from $ORIGIN/download"
  curl -fsSL "$ORIGIN/download" -o trades-runtime.tgz
  curl -fsSL "$ORIGIN/download.sha256" -o trades-runtime.tgz.sha256
  EXPECTED=$(awk '{print $1}' trades-runtime.tgz.sha256 | tr 'A-F' 'a-f')
  ACTUAL=$(sha256_file trades-runtime.tgz | tr 'A-F' 'a-f')
  if [ -z "$EXPECTED" ] || [ "$EXPECTED" != "$ACTUAL" ]; then
    echo "SHA-256 mismatch for trades-runtime.tgz. Refusing to extract."
    exit 1
  fi
  echo "SHA-256 verified: $ACTUAL"
  tar -xzf trades-runtime.tgz
  if [ -d package ]; then
    cp -R package/. .
  fi
fi

if [ ! -f package.json ]; then
  echo "Could not find trades-runtime package.json in $ROOT"
  exit 1
fi

if [ ! -f npm-shrinkwrap.json ] && [ ! -f package-lock.json ]; then
  echo "npm-shrinkwrap.json or package-lock.json is required for npm ci."
  exit 1
fi

npm ci --ignore-scripts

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

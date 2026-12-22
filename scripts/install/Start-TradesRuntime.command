#!/bin/sh
# Double-click launcher for macOS. Starts the local desk on port 8787.
cd "$(dirname "$0")/../.."
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20 or newer is required."
  exit 1
fi
if [ ! -d node_modules ]; then
  npm install
fi
( sleep 2; open "http://127.0.0.1:8787" ) &
npx tsx src/cli.ts desk --port 8787

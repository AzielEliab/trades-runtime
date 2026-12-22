@echo off
REM Double-click launcher for Windows. Starts the local desk on port 8787.
setlocal
cd /d "%~dp0\..\.."
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20 or newer is required.
  exit /b 1
)
if not exist node_modules (
  npm install
)
start "" "http://127.0.0.1:8787"
npx tsx src/cli.ts desk --port 8787

@echo off
cd /d "%~dp0"

if not exist "dist\app.js" (
  if not exist "node_modules\three" (
    echo Installing local dependencies...
    call npm install
    if errorlevel 1 (
      echo Failed to install dependencies. Make sure Node.js is installed.
      pause
      exit /b 1
    )
  )
)

echo Starting Ant Wars: Donut Defense (Publish Build)... Close this window to stop the game.
node "%~dp0scripts\serve.mjs" --open
if errorlevel 1 (
  echo Failed to start the game server.
  pause
  exit /b 1
)

@echo off
setlocal
cd /d "%~dp0..\backend"
if not exist ".venv\Scripts\pythonw.exe" (
  echo Install the local Python environment first. See docs\WINDOWS_DESKTOP.md
  pause
  exit /b 1
)
start "" ".venv\Scripts\pythonw.exe" -m app.desktop

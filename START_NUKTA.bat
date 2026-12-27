@echo off
setlocal
cd /d "%~dp0"
if not exist "backend\.venv\Scripts\python.exe" (
  echo The backend environment is missing. Install the dependencies in README.md first.
  pause
  exit /b 1
)
if not exist "frontend\node_modules\.bin\vite.cmd" (
  echo The frontend dependencies are missing. Run npm.cmd ci in the frontend folder.
  pause
  exit /b 1
)
set "VITE_NUKTA_FULL_WORKSPACE=0"
set "VITE_NUKTA_EXPERIMENTAL=0"
echo Building the local academic interface...
pushd "frontend"
call npm.cmd run build
if errorlevel 1 (
  popd
  echo The interface build failed. See the messages above.
  pause
  exit /b 1
)
popd
pushd "backend"
".venv\Scripts\python.exe" -m app.academic_start %*
if errorlevel 1 (
  popd
  echo Startup failed. See the message above and the troubleshooting steps in README.md.
  pause
  exit /b 1
)
popd

@echo off
setlocal
cd /d "%~dp0backend" || goto failed
title NUKTA Academic
echo Starting NUKTA Academic...
set "ENV_DIR=.venv"
if not exist ".venv\Scripts\python.exe" goto prepare
call :compatible ".venv\Scripts\python.exe"
if not errorlevel 1 goto run
echo Keeping the incompatible .venv and checking a separate .venv-academic...
set "ENV_DIR=.venv-academic"
if not exist "%ENV_DIR%\Scripts\python.exe" goto prepare
call :compatible "%ENV_DIR%\Scripts\python.exe"
if not errorlevel 1 goto run
echo Both virtual environments are unusable. Move them aside and try again.
goto failed

:prepare
echo Preparing the local Python environment for first use...
for %%V in (3.15 3.14 3.13 3.12 3.11) do (
  call :compatible py.exe -%%V
  if not errorlevel 1 (
    py.exe -%%V -m venv "%ENV_DIR%"
    if errorlevel 1 goto failed
    goto run
  )
)
call :compatible python.exe
if errorlevel 1 (
  echo Install 64-bit Python 3.11 through 3.15 with pip and the Python launcher.
  goto failed
)
python.exe -m venv "%ENV_DIR%"
if errorlevel 1 goto failed

:run
"%ENV_DIR%\Scripts\python.exe" -u -m app.academic_start %*
if errorlevel 1 goto failed
exit /b 0

:compatible
%* -c "import sys, sqlite3; sys.exit(not ((3,11) <= sys.version_info[:2] <= (3,15) and sys.maxsize > 2**32 and sqlite3.sqlite_version_info >= (3,35)))" >nul 2>&1
exit /b %errorlevel%

:failed
echo.
echo NUKTA could not start. Check the message above and README.md.
echo First setup requires Python, Node.js with npm, and an internet connection.
if not defined NUKTA_TEST_RUN pause
exit /b 1

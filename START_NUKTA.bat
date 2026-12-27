@echo off
setlocal
cd /d "%~dp0backend" || goto failed
title NUKTA Academic
echo Starting NUKTA Academic...
if exist ".venv\Scripts\python.exe" goto run
echo Preparing the local Python environment for first use...
where.exe py.exe >nul 2>&1
if errorlevel 1 (
  python.exe -m venv .venv
) else (
  py.exe -3 -m venv .venv
)
if errorlevel 1 goto failed

:run
".venv\Scripts\python.exe" -u -m app.academic_start %*
if errorlevel 1 goto failed
exit /b 0

:failed
echo.
echo NUKTA could not start. Check the message above and README.md.
echo First setup requires Python, Node.js with npm, and an internet connection.
if not defined NUKTA_TEST_RUN pause
exit /b 1

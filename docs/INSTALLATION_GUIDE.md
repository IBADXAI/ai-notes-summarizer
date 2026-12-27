# Install and run Nukta

The verified environment uses Windows x64, Python 3.15, Node.js 24 and local Chrome. Extract the source package into a writable directory. Obtain the free package dependencies once. The app runs with those dependencies installed and Internet disconnected.

## Backend

Run from the extracted project in PowerShell.

~~~powershell
Set-Location backend
python.exe -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
# Optional for local English MP3
.\.venv\Scripts\python.exe -m pip install -r requirements-audio.txt
if (!(Test-Path -LiteralPath '.env')) {
    $nuktaKey = .\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
    (Get-Content -LiteralPath .env.example) -replace '^JWT_SECRET=$', "JWT_SECRET=$nuktaKey" |
        Set-Content -LiteralPath .env -Encoding ascii
}
$env:OLLAMA_ENABLED = 'false'
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log
~~~

Existing .env files are preserved. For an isolated demo use an absolute unused database path via DATABASE_PATH before launching. A new installation defaults to its own backend/notes.db. Work with a copy when rehearsing recovery from existing data.

## Frontend

In another PowerShell terminal at the project root, use the lockfile to install and build.

~~~powershell
Set-Location frontend
npm.cmd ci --no-audit --no-fund
$env:VITE_NUKTA_EXPERIMENTAL = '0'
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 5173 --strictPort
~~~

Open [Nukta](http://127.0.0.1:5173) and check the [API health](http://127.0.0.1:8000/api/health) if the page cannot connect. The [API reference](http://127.0.0.1:8000/docs) is local. Stop the processes with Ctrl+C. Use one hostname consistently. See [offline setup](OFFLINE_SETUP.md) for disconnected installation and audio prerequisites.

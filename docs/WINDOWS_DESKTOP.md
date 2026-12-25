# Windows desktop development edition

The desktop uses the Python Tk toolkit as a native launcher and the production React workspace in the default browser. One process owns the loopback server and its worker. An installed Python with Tk is required. No hosted installer, online licence check or background service runs.

## Run here

From the checkout, install backend requirements, build the frontend and open `desktop\Nukta.cmd`. The console equivalent is `Set-Location backend` followed by `.\.venv\Scripts\python.exe -m app.desktop`. On first run, review the private directories before pressing **Start Nukta**. Later runs start automatically. Stop the server to change settings. Closing the browser alone leaves the launcher running. Closing the launcher waits for owned tasks to finish.

The dashboard opens at http://127.0.0.1:8765 after a successful database health check. The launcher fails safely on a port conflict. It never attaches to or kills a different server. To serve an isolated profile for a local demonstration without Tk, use `.\.venv\Scripts\python.exe -m app.desktop --serve "$env:LOCALAPPDATA\Nukta\Demo" --port 8766`. Stop with Ctrl+C. This command keeps optional inference disabled.

## Storage and recovery

The first run uses a separate database under %LOCALAPPDATA%\Nukta\Data by default. It never silently imports the development database. Settings in %LOCALAPPDATA%\Nukta\desktop.json identify the data and speech model folders. Each data folder has a separate signing key. Keep it private. Use **Back up** while stopped and save a new file outside the installation. Use **Restore a copy** to copy a trusted backup into a fresh folder. To adopt an existing development database, restore a verified copy of it this way.

Choose **Copy to new drive** to make a checked SQLite copy in a fresh folder on another local drive, such as D. Press Start to save the selection and sign in again. If the new location fails, reselect the original folder. No source or backup is removed. Select an empty folder to start over without deleting anything. Use Settings for account erasure. Remove downloaded exports separately. Avoid synced drives, locations inside the application and shared folders. The destination volume must support hard links.

**Save & check engines** checks installed Windows voices, the optional MP3 encoder and, when enabled, the configured local Ollama tag. It does not test voice quality or load weights. Select a trusted whisper.cpp CLI and installed weights in the speech model folder for notebook WAV input. Speech weights can live on a different drive. Ollama runs independently. Its existing model store is controlled by that service's OLLAMA_MODELS environment, outside Nukta. The launcher neither moves its files nor restarts that daemon.

## Build and install

Prepare a trusted private folder of Windows wheels with the same Python version and architecture. On a connected setup machine, the following downloads only free package dependencies. Skip the audio requirement and -Audio switch if unnecessary. Review terms before distribution.

```powershell
$wheelhouse = Join-Path $env:LOCALAPPDATA 'Nukta\Wheels'
python.exe -m pip download --only-binary=:all: --dest $wheelhouse -r backend/requirements.txt -r backend/requirements-audio.txt
Push-Location frontend
npm.cmd ci --no-audit --no-fund
npm.cmd run build
Pop-Location
.\desktop\Install-Nukta.ps1 -Wheelhouse $wheelhouse -Audio
```

Run the installer from a clean trusted build. It copies application modules and production assets into a new user-level folder and installs wheels with --no-index. It requires no registry entry or administrator account. Set -Destination to a fresh folder for a side-by-side upgrade. Verify startup and recovery before retiring the prior install. If local script execution is prohibited, use the source run instructions. No script execution policy change is required by the application.

## Uninstall and editions

Stop the launcher and close its browser tab. Remove only the installation folder (default %LOCALAPPDATA%\Programs\Nukta) after verifying its absolute path. User data, downloaded files, settings, engines, model directories, backups and the Python installation remain separately managed. An interrupted installation can be left intact while a fresh destination is tested.

The offline feature catalogue in backend/app/editions.py separates Free, Pro, Campus and Development. Development includes every implemented feature. The matrix describes a possible future offering. It does not implement institutional dashboards or charge users. Teacher authority still requires a local role. Future paid editions would require an independently reviewed signed entitlement manifest, an established verification library, expiry and recovery policy and server-side checks. An offline client cannot guarantee timely revocation, accurate clocks or resistance to modification. This build includes no payments, signature scheme, remote licensing or restrictions on development.

This is a source-based user installation. Signed installers, testing on a fresh physical Windows system, a second physical volume and commercial redistribution review remain open. See [dependency notes](DEPENDENCY_LICENSES.md).

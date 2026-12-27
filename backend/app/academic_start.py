"""Serve the academic frontend and API on one owned loopback port."""
import argparse
import os
import secrets
import shutil
import subprocess
import sys
import time
import webbrowser
from importlib import metadata
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
FRONTEND = BACKEND.parent / "frontend"


def install_if_needed(filename):
    requirements = (BACKEND / filename).read_text().splitlines()
    for line in requirements:
        if not line or line.startswith("#"):
            continue
        package, version = line.split("==")
        try:
            if metadata.version(package) == version:
                continue
        except metadata.PackageNotFoundError:
            pass
        print(f"Installing {filename} into the project environment...")
        options = ["--retries", "1", "--timeout", "15"] if filename == "requirements-audio.txt" else []
        subprocess.run([sys.executable, "-m", "pip", "install", "--disable-pip-version-check",
                        *options, "-r", filename], cwd=BACKEND, check=True)
        break


def prepare():
    if sys.prefix == sys.base_prefix:
        raise RuntimeError("Use START_NUKTA.bat to run in the project virtual environment.")
    install_if_needed("requirements.txt")
    try:
        install_if_needed("requirements-audio.txt")
    except subprocess.CalledProcessError:
        print("MP3 encoder unavailable. Audio Notes will be hidden.")

    config = BACKEND / ".env"
    if not config.exists() and not os.getenv("JWT_SECRET"):
        with config.open("x", encoding="ascii") as file:
            file.write("JWT_SECRET=" + secrets.token_urlsafe(48) + "\n")

    page = FRONTEND / "dist/index.html"
    sources = [FRONTEND / name for name in ("index.html", "vite.config.ts", "package.json",
                                             "package-lock.json", "tsconfig.json")]
    for folder in ("src", "public"):
        sources.extend(p for p in (FRONTEND / folder).rglob("*") if p.is_file())
    assets = FRONTEND / "dist/assets"
    if (page.is_file() and any(assets.glob("index-*.js")) and any(assets.glob("AcademicDashboard-*.js"))
            and page.stat().st_mtime_ns > max(p.stat().st_mtime_ns for p in sources)):
        return
    npm = shutil.which("npm.cmd")
    if not npm:
        raise RuntimeError("Install Node.js with npm, then reopen START_NUKTA.bat.")
    if not (FRONTEND / "node_modules/.bin/vite.cmd").is_file():
        print("Installing the locked frontend dependencies...")
        subprocess.run([npm, "ci", "--prefer-offline", "--no-audit", "--no-fund"],
                       cwd=FRONTEND, check=True)
    print("Building the academic interface...")
    subprocess.run([npm, "run", "build"], cwd=FRONTEND, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-browser", action="store_true", help="Print the ready URL without opening Chrome")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    try:
        prepare()
        from .config import Settings
        from .desktop import DesktopServer
    except (OSError, RuntimeError, ImportError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Setup failed. {error}\n")
    try:
        settings = Settings(cookie_secure=False)  # Launcher uses loopback HTTP.
    except ValueError:
        parser.exit(1, "Configure backend/.env from .env.example as shown in README.md.\n")
    try:
        app = DesktopServer(settings, args.port)
    except OSError:
        parser.exit(1, f"Cannot start on port {args.port}. Check for another NUKTA window or use START_NUKTA.bat --port 8766.\n")
    except ValueError:
        parser.exit(1, "The frontend build is missing or invalid. Run the launcher from the project folder.\n")
    try:
        app.start()
        print(f"NUKTA Academic ready at {app.url}", flush=True)
        print("Keep this window open. Press Ctrl+C to stop.", flush=True)
        if not args.no_browser and not webbrowser.open(app.url):
            print(f"Open {app.url} in Chrome.", flush=True)
        while app.thread.is_alive():
            time.sleep(.5)
    except RuntimeError:
        parser.exit(1, "The interface or local API did not become ready. Check the database, permissions and dependencies.\n")
    except KeyboardInterrupt:
        pass
    finally:
        app.stop()


if __name__ == "__main__":
    main()

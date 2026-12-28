"""Serve the academic frontend and API on one owned loopback port."""
import argparse
import errno
import json
import os
import secrets
import shutil
import sqlite3
import subprocess
import sys
import time
import webbrowser
from contextlib import closing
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


def check_node():
    node = shutil.which("node.exe")
    npm = shutil.which("npm.cmd")
    if node and npm:
        raw = subprocess.check_output([node, "-p", "process.versions.node"], text=True)
        major, minor, *_ = map(int, raw.strip().split("."))
        if (major == 20 and minor >= 19) or (major, minor) >= (22, 12):
            return npm
    raise RuntimeError("Install Node.js 20.19+ (20.x) or 22.12 or newer with npm, then restart.")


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
    npm = check_node()
    modules = FRONTEND / "node_modules"
    locked = json.loads((FRONTEND / "package-lock.json").read_text(encoding="utf-8"))["packages"]
    direct = {**locked[""]["dependencies"], **locked[""]["devDependencies"]}

    def installed(name):
        package = modules / name / "package.json"
        return (package.is_file() and json.loads(package.read_text(encoding="utf-8"))["version"]
                == locked["node_modules/" + name]["version"])

    if (not all(installed(name) for name in direct)
            or not all((modules / ".bin" / exe).is_file() for exe in ("vite.cmd", "tsc.cmd"))):
        print("Installing the locked frontend dependencies...")
        subprocess.run([npm, "ci", "--prefer-offline", "--no-audit", "--no-fund"],
                       cwd=FRONTEND, check=True)
    print("Building the academic interface...")
    subprocess.run([npm, "run", "build"], cwd=FRONTEND, check=True)


def select_database(settings, existing):
    if existing:
        settings.database_path = existing
    path = settings.database_file
    if existing or path.exists():
        if not path.is_file():
            raise ValueError("Existing database not found. Check the full path.")
        with closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)) as db:
            if not db.execute("SELECT 1 FROM sqlite_master WHERE type='table' "
                              "AND name IN ('users','summaries')").fetchone():
                raise ValueError("The selected file is not a NUKTA database.")
    elif path != (BACKEND / "notes.db").resolve() and not os.getenv("NUKTA_TEST_RUN"):
        raise ValueError("Configured database is missing. Check DATABASE_PATH in backend/.env.")
    else:
        print("Creating a new, empty local workspace.")
    print(f"Local workspace {settings.workspace} | Database {path}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-browser", action="store_true", help="Print the ready URL without opening Chrome")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--database", type=Path, help="Open an existing NUKTA database by full path for this run")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("Port must be between 0 and 65535.")
    try:
        prepare()
        from .config import Settings
        from .desktop import DesktopServer
    except (OSError, RuntimeError, ImportError, subprocess.CalledProcessError, ValueError, KeyError) as error:
        parser.exit(1, f"Setup failed. {error}\n")
    try:
        settings = Settings(cookie_secure=False)  # Launcher uses loopback HTTP.
    except ValueError:
        parser.exit(1, "Check backend/.env. Keep the original JWT_SECRET (32+ characters) and DATABASE_PATH.\n")
    try:
        select_database(settings, args.database)
        try:
            app = DesktopServer(settings, args.port)
        except OSError as exc:
            if exc.errno not in (errno.EADDRINUSE, errno.EACCES) and getattr(exc, "winerror", None) not in (10048, 10013):
                raise
            print(f"Port {args.port} is busy. Using a free port. Follow the URL below.")
            app = DesktopServer(settings, 0)
    except (OSError, ValueError, sqlite3.Error) as error:
        parser.exit(1, f"Could not open the workspace. {error}\n")
    try:
        app.start()
        url = app.url + "/dashboard"
        print(f"NUKTA Academic ready at {url}", flush=True)
        print("Keep this window open. Press Ctrl+C to stop.", flush=True)
        if not args.no_browser and not webbrowser.open(url):
            print(f"Open {url} in Chrome.", flush=True)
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

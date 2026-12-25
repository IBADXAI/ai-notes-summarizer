"""One local process owns the API, frontend and worker. No external installer or server."""
import json
import os
import secrets
import socket
import threading
import time
from dataclasses import asdict, dataclass
from http.client import HTTPConnection
from pathlib import Path
from uuid import uuid4

import uvicorn
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import narration, ollama
from .backup import snapshot
from .config import ROOT, Settings
from .main import create_app

VERSION = "0.1.0"
HOST = "127.0.0.1"
PORT = 8765
DIST = ROOT.parent / "frontend" / "dist"


def local(value):
    path = Path(value).expanduser()
    if not path.is_absolute() or str(path).startswith("\\\\"):
        raise ValueError("Choose an absolute folder on a local drive.")
    path = path.resolve()
    if os.name == "nt":
        import ctypes
        if ctypes.windll.kernel32.GetDriveTypeW(path.anchor) not in (2, 3):
            raise ValueError("Choose a local fixed or removable drive.")
    return path


@dataclass(frozen=True)
class Profile:
    data: str
    models: str
    model: str = "qwen2.5:7b"
    enabled: bool = False
    whisper: str = ""
    weights: str = ""

    @property
    def database(self):
        return local(self.data) / "notes.db"

    def settings(self):
        directory = local(self.data)
        models = local(self.models)
        if directory.is_relative_to(ROOT.parent) or models.is_relative_to(ROOT.parent):
            raise ValueError("Choose private data and model folders outside the application.")
        directory.mkdir(parents=True, exist_ok=True)
        models.mkdir(parents=True, exist_ok=True)
        key = directory / "session.key"
        if not key.exists():
            with key.open("x", encoding="ascii") as file:
                file.write(secrets.token_urlsafe(48))
        executable = local(self.whisper) if self.whisper else None
        weights = local(self.weights) if self.weights else None
        if executable and (not executable.is_file() or executable.suffix.lower() != ".exe"):
            raise ValueError("Select a trusted local whisper.cpp executable.")
        if weights and (not weights.is_relative_to(models) or not weights.is_file()):
            raise ValueError("Select an installed speech model inside the chosen model folder.")
        return Settings(_env_file=None, database_path=self.database, cookie_secure=False,
                        jwt_secret=key.read_text(encoding="ascii").strip(), ollama_enabled=self.enabled,
                        ollama_model=self.model, whisper_model=weights, whisper_executable=executable)

    def save(self, path):
        path.parent.mkdir(parents=True, exist_ok=True)
        temp = path.with_name(uuid4().hex + ".tmp")
        temp.write_text(json.dumps(asdict(self), indent=2), encoding="utf-8")
        temp.replace(path)

    @classmethod
    def read(cls, path):
        if path.is_file():
            return cls(**json.loads(path.read_text(encoding="utf-8")))
        return cls(str(path.parent / "Data"), str(path.parent / "Models"))


def inspect_engines(settings):
    results = []
    if settings.ollama_enabled:
        try:
            ollama.check_local_model(settings)
            results.append("GGUF metadata accepted")
        except ollama.OllamaUnavailable:
            results.append("Model unavailable or over budget")
    else:
        results.append("Extractive mode")
    try:
        results.append(f"{len(narration.installed())} desktop voices")
        narration.encoder()
        results.append("MP3 available")
    except Exception:
        results.append("Audio tools incomplete")
    results.append("WAV paths set" if settings.whisper_executable and settings.whisper_model
                   else "WAV transcription unconfigured")
    return "  ·  ".join(results)


def desktop_app(settings, dist=DIST):
    root = dist.resolve(strict=True)
    page = root / "index.html"
    if not page.is_file():
        raise ValueError("Build the frontend first.")
    app = create_app(settings)

    @app.get("/", include_in_schema=False)
    @app.get("/login", include_in_schema=False)
    @app.get("/signup", include_in_schema=False)
    @app.get("/dashboard", include_in_schema=False)
    def ui():
        return FileResponse(page, headers={"Content-Security-Policy": (
            "default-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; "
            "frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; "
            "img-src 'self' data: blob:; media-src 'self' blob:; form-action 'self'"
        )})

    app.mount("/", StaticFiles(directory=root), name="desktop")
    return app


class DesktopServer:
    def __init__(self, settings, port=PORT, dist=DIST):
        self.app = desktop_app(settings, dist)
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        try:
            if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
                self.sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            self.sock.bind((HOST, port))
        except OSError:
            self.sock.close()
            raise
        self.port = self.sock.getsockname()[1]
        self.url = f"http://{HOST}:{self.port}"
        self.server = uvicorn.Server(uvicorn.Config(
            self.app, host=HOST, port=self.port, access_log=False, proxy_headers=False,
            log_level="warning", log_config=None, timeout_keep_alive=2,
        ))
        self.thread = threading.Thread(target=self.server.run, kwargs={"sockets": [self.sock]})

    def healthy(self):
        connection = HTTPConnection(HOST, self.port, timeout=2)
        try:
            connection.request("GET", "/api/health")
            result = connection.getresponse()
            return result.status == 200 and json.loads(result.read()) == {"status": "ok"}
        except (OSError, ValueError):
            return False
        finally:
            connection.close()

    def start(self):
        self.thread.start()
        deadline = time.monotonic() + 90
        while self.thread.is_alive() and time.monotonic() < deadline:
            if self.server.started and self.healthy():
                return
            time.sleep(0.08)
        self.stop()
        raise RuntimeError("Startup failed. Check data access and close any other instance.")

    def stop(self):
        self.server.should_exit = True
        if self.thread.is_alive():
            self.thread.join()
        self.sock.close()


def copy_database(source, folder):
    directory = local(folder)
    if directory.is_relative_to(ROOT.parent):
        raise ValueError("Choose a private folder outside the application.")
    if (directory / "session.key").exists():
        raise ValueError("Choose a new folder for a separate restored profile.")
    snapshot(local(source), directory / "notes.db")


def main():
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--serve", type=Path, help="Serve a separate private data directory without the launcher")
    parser.add_argument("--port", type=int, default=PORT)
    args = parser.parse_args()
    if args.serve is None:
        from .launcher import run
        run()
        return
    profile = Profile(str(args.serve), str(args.serve / "Models"))
    node = DesktopServer(profile.settings(), args.port)
    try:
        node.start()
        print(node.url, flush=True)
        while node.thread.is_alive():
            time.sleep(0.5)
    except KeyboardInterrupt:
        pass
    finally:
        node.stop()


if __name__ == "__main__":
    main()

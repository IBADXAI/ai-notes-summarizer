"""Serve one React build and the API on the same loopback socket."""
import json
import socket
import threading
import time
from http.client import HTTPConnection

import uvicorn
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .config import ROOT
from .main import create_app

HOST = "127.0.0.1"
PORT = 8765
DIST = ROOT.parent / "frontend" / "dist"


def desktop_app(settings, dist=DIST):
    root = dist.resolve(strict=True)
    page = root / "index.html"
    if not page.is_file():
        raise ValueError("Build the frontend first.")
    app = create_app(settings)

    @app.get("/", include_in_schema=False)
    @app.get("/login", include_in_schema=False)
    @app.get("/signup", include_in_schema=False)
    @app.get("/forgot-password", include_in_schema=False)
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
            for path, expected in (("/api/health", {"status": "ok"}), ("/api/auth/session", None)):
                connection.request("GET", path)
                result = connection.getresponse()
                if result.status != 200 or json.loads(result.read()) != expected:
                    return False
            connection.request("GET", "/login")
            page = connection.getresponse()
            return page.status == 200 and bool(page.read())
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

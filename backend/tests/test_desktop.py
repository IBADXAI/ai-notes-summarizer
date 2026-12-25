import json
import os
from http.client import HTTPConnection

import pytest

from app.desktop import DesktopServer, Profile, copy_database
from app.editions import BASIC, ADVANCED, INSTITUTION, Edition, entitled


def call(node, path, data=None, cookie=""):
    c = HTTPConnection("127.0.0.1", node.port, timeout=10)
    try:
        c.request("GET" if data is None else "POST", path, json.dumps(data) if data else None,
                  {"Content-Type":"application/json", "Cookie":cookie})
        r = c.getresponse()
        return r.status, r.read(), r.headers.get("Set-Cookie","").split(";")[0]
    finally:
        c.close()


def test_owned_server_restart_conflict_relocation(tmp_path):
    web = tmp_path / "dist"
    web.mkdir()
    (web / "index.html").write_text("Test UI")
    path = tmp_path/"profile.json"
    p = Profile.read(path)
    p.save(path)
    assert Profile.read(path) == p
    node = DesktopServer(p.settings(), 0, web)
    node.start()
    creds = dict(email="desktop@example.com", password="desktop-test")
    try:
        assert node.healthy()
        assert call(node, "/dashboard")[:2] == (200, b"Test UI")
        assert call(node, "/notes.db")[0] == 404
        with pytest.raises(OSError):
            DesktopServer(p.settings(), node.port, web)
        assert node.healthy()
        code, _, cookie = call(node, "/api/auth/register", creds)
        assert code == 201
    finally:
        node.stop()
    assert not node.thread.is_alive() and not node.healthy()
    second = DesktopServer(p.settings(), 0, web)
    second.start()
    try:
        assert call(second, "/api/auth/me", cookie=cookie)[0] == 200
    finally:
        second.stop()
    other = Profile(str(tmp_path/"other"), p.models)
    copy_database(p.database, other.data)
    with pytest.raises(FileExistsError):
        copy_database(p.database, other.data)
    restored = DesktopServer(other.settings(), 0, web)
    restored.start()
    try:
        assert call(restored, "/api/auth/me", cookie=cookie)[0] == 401
        assert call(restored, "/api/auth/login", creds)[0] == 200
    finally:
        restored.stop()
    assert p.database.exists() and other.database.exists()
    assert "session.key" not in path.read_text()


def test_development_features_and_limits():
    for f in BASIC | ADVANCED | INSTITUTION:
        assert entitled(f)
        assert entitled(f, Edition.CAMPUS)
        assert entitled(f, Edition.PRO) == (f not in INSTITUTION)
        assert entitled(f, Edition.FREE) == (f in BASIC)
    assert not entitled("unknown")


@pytest.mark.skipif(os.name != "nt", reason="Windows desktop toolkit")
def test_first_run_ui_does_not_write_before_setup(tmp_path):
    import tkinter as tk
    from app.launcher import Launcher
    root = tk.Tk()
    root.withdraw()
    panel = Launcher(root, tmp_path/"settings.json")
    root.update_idletasks()
    assert panel.open.cget("text") == "Start Nukta"
    assert "First run" in panel.status.get()
    assert not panel.path.exists()
    panel.close()

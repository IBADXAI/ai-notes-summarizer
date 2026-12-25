"""Tk desktop controls. All file choices and health results stay on the machine."""
import os
import tkinter as tk
import webbrowser
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tkinter import filedialog, messagebox, ttk

from .backup import snapshot
from .desktop import DesktopServer, Profile, VERSION, copy_database, inspect_engines, local


class Launcher:
    def __init__(self, root, path):
        self.root, self.path = root, path
        self.pool = ThreadPoolExecutor(max_workers=1)
        self.node = None
        self.busy = False
        self.inputs = []
        self.status = tk.StringVar()
        self.summary = tk.StringVar()
        current = Profile.read(path)
        self.fields = {k: tk.StringVar(value=getattr(current, k))
                       for k in ("data", "models", "model", "whisper", "weights")}
        self.enabled = tk.BooleanVar(value=current.enabled)
        root.title(f"Nukta  ·  Development {VERSION}")
        root.minsize(690, 510)
        root.protocol("WM_DELETE_WINDOW", self.close)
        frame = ttk.Frame(root, padding=24)
        frame.pack(fill="both", expand=True)
        frame.columnconfigure(1, weight=1)
        ttk.Label(frame, text="Nukta", font=("Georgia", 25, "bold")).grid(row=0, column=0, sticky="w")
        ttk.Label(frame, text=f"Development {VERSION}    /    Offline workspace").grid(row=0, column=1, sticky="w")
        ttk.Label(frame, text="Choose private local folders outside this installation. Start opens your browser.",
                  wraplength=630).grid(row=1, columnspan=3, sticky="w", pady=(8, 16))

        def browse(key):
            if key in {"data", "models"}:
                value = filedialog.askdirectory(title="Choose a local folder")
            else:
                value = filedialog.askopenfilename(title="Choose a trusted installed file",
                    initialdir=self.fields["models"].get() if key == "weights" else None)
            if value:
                self.fields[key].set(value)
                self.storage()

        for i, (name, key) in enumerate([
            ("Application data", "data"), ("Speech models", "models"), ("Local Ollama tag", "model"),
            ("whisper.cpp CLI", "whisper"), ("Whisper weights", "weights"),
        ], 2):
            ttk.Label(frame, text=name).grid(row=i, column=0, sticky="w")
            field = ttk.Entry(frame, textvariable=self.fields[key], width=48)
            field.grid(row=i, column=1, sticky="ew", padx=12, pady=5)
            self.inputs.append(field)
            if key != "model":
                button = ttk.Button(frame, text="Browse", command=lambda k=key: browse(k))
                button.grid(row=i, column=2, sticky="ew")
                self.inputs.append(button)
        enabled = ttk.Checkbutton(frame, text="Use an installed local Ollama model when available",
                                  variable=self.enabled)
        enabled.grid(row=7, columnspan=3, sticky="w", pady=(10, 4))
        self.inputs.append(enabled)
        ttk.Label(frame, text="Optional engines stay off until configured. No automatic downloads.",
                  wraplength=610).grid(row=8, columnspan=3, sticky="w")
        tools = ttk.Frame(frame)
        tools.grid(row=9, columnspan=3, sticky="w", pady=(16, 8))
        for label, action in [("Save & check engines", self.check), ("Back up", self.backup),
                              ("Restore a copy", self.restore), ("Copy to new drive", self.relocate)]:
            button = ttk.Button(tools, text=label, command=action)
            button.pack(side="left", padx=(0, 8))
            self.inputs.append(button)
        ttk.Label(frame, textvariable=self.summary).grid(row=10, columnspan=3, sticky="w")
        ttk.Label(frame, textvariable=self.status, wraplength=630, foreground="#254566").grid(
            row=11, columnspan=3, sticky="w", pady=10)
        actions = ttk.Frame(frame)
        actions.grid(row=12, columnspan=3, sticky="w", pady=6)
        self.open = ttk.Button(actions, text="Start Nukta", command=self.start)
        self.open.pack(side="left")
        self.stop = ttk.Button(actions, text="Stop server", command=self.shutdown, state="disabled")
        self.stop.pack(side="left", padx=10)
        self.storage()
        self.status.set("Ready to start." if path.exists() else
                        "First run. Choose storage and start to create a separate local database.")
        if path.is_file():
            root.after(200, self.start)

    def profile(self):
        return Profile(**{k: v.get().strip() for k, v in self.fields.items()}, enabled=self.enabled.get())

    def storage(self):
        try:
            db = self.profile().database
            self.summary.set(f"Database size    {db.stat().st_size / 1048576:.2f} MiB" if db.is_file()
                             else "New database on first start")
        except (OSError, ValueError):
            self.summary.set("Choose a local directory.")

    def task(self, text, work, success):
        if self.busy:
            return
        self.busy = True
        for widget in [*self.inputs, self.open, self.stop]:
            widget.configure(state="disabled")
        self.status.set(text)
        future = self.pool.submit(work)

        def finish():
            if not future.done():
                self.root.after(100, finish)
                return
            self.busy = False
            try:
                success(future.result())
            except FileExistsError:
                self.status.set("Destination already exists. Choose a new file or folder.")
            except OSError:
                self.status.set("Check folder access, free space, the frontend build and port 8765.")
            except Exception:
                self.status.set("Could not finish. Check the local settings, database and selected files.")
            self.storage()
            self.open.configure(state="normal", text="Open Nukta" if self.node else "Start Nukta")
            self.stop.configure(state="normal" if self.node else "disabled")
            for widget in self.inputs:
                widget.configure(state="disabled" if self.node else "normal")

        finish()

    def check(self):
        p = self.profile()
        def inspect():
            info = inspect_engines(p.settings())
            p.save(self.path)
            return info
        self.task("Checking installed engines…", inspect, self.status.set)

    def start(self):
        if self.node:
            webbrowser.open(self.node.url)
            return
        p = self.profile()
        def launch():
            node = DesktopServer(p.settings())
            node.start()
            try:
                p.save(self.path)
            except Exception:
                node.stop()
                raise
            return node
        def ready(node):
            self.node = node
            self.status.set("Running at " + node.url + "   ·   Close this launcher to stop.")
            webbrowser.open(node.url)
        self.task("Starting the local workspace…", launch, ready)

    def shutdown(self, closing=False):
        def done(_):
            self.node = None
            self.status.set("Stopped. It is safe to back up or switch storage.")
            if closing:
                self.root.after_idle(self.close)
        self.task("Finishing local tasks…", self.node.stop, done)

    def close(self):
        if self.busy:
            self.root.after(250, self.close)
        elif self.node:
            self.shutdown(True)
        else:
            self.pool.shutdown(wait=False)
            self.root.destroy()

    def backup(self):
        target = filedialog.asksaveasfilename(title="New private database backup", defaultextension=".db")
        if target:
            p = self.profile()
            self.task("Verifying backup…", lambda: snapshot(p.database, local(target)),
                      lambda _: self.status.set("Backup verified. Store it privately."))

    def restore(self):
        source = filedialog.askopenfilename(title="Select your trusted Nukta backup", filetypes=[("SQLite", "*.db")])
        if source:
            self.relocate(source)

    def relocate(self, source=None):
        target = filedialog.askdirectory(title="Choose a new private folder for this copy")
        if target:
            p = self.profile()
            def copied(_):
                self.fields["data"].set(target)
                self.status.set("Copy verified. Start to use it. The previous directory remains intact.")
            self.task("Checking and copying the database…",
                      lambda: copy_database(source or p.database, target), copied)


def run():
    root = tk.Tk()
    try:
        Launcher(root, Path(os.environ["LOCALAPPDATA"]) / "Nukta" / "desktop.json")
    except Exception:
        root.withdraw()
        messagebox.showerror("Nukta", "Check the desktop settings file and permissions.")
        root.destroy()
        return
    root.mainloop()

"""Serve the academic frontend and API on one owned loopback port."""
import argparse
import time
import webbrowser

from .config import Settings
from .desktop import DesktopServer, PORT


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-browser", action="store_true", help="Print the ready URL without opening Chrome")
    parser.add_argument("--port", type=int, default=PORT)
    args = parser.parse_args()
    try:
        settings = Settings(advanced_features=False, ollama_enabled=False)
    except ValueError:
        parser.exit(1, "Configure backend/.env from .env.example as shown in README.md.\n")
    try:
        app = DesktopServer(settings, args.port)
    except OSError:
        parser.exit(1, f"Cannot start on port {args.port}. Close its current server and retry.\n")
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
        parser.exit(1, "The local API did not become healthy. Check the database, permissions and dependencies.\n")
    except KeyboardInterrupt:
        pass
    finally:
        app.stop()


if __name__ == "__main__":
    main()

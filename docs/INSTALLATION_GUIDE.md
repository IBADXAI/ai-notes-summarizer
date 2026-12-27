# Windows installation and startup

Extract the source ZIP to a writable folder. Use the [one-time setup commands](../README.md#install-once-on-windows) with Python 3.15, Node.js 24 and Chrome. The tested setup is Windows x64. Install the optional audio requirements and an English Windows desktop voice to enable Audio Notes.

Double-click **START_NUKTA.bat**. It uses backend\.venv, builds the frontend from local packages, starts the API and frontend on 127.0.0.1, checks database health and opens http://127.0.0.1:8765. Stop with Ctrl+C.

|Symptom|Action|
|---|---|
|Missing backend environment or frontend packages|Run the corresponding one-time setup from the README.|
|Signing secret error|Generate backend/.env using the setup instructions. Keep the existing secret for an existing installation.|
|Port already in use|Close the existing server or run .\START_NUKTA.bat --port 8766 in PowerShell. Use its printed URL.|
|Browser cannot connect|Keep the launcher window open. Test /api/health at the printed address and use the same hostname.|
|Audio Notes is absent|Check installed English desktop speech and backend/requirements-audio.txt. Restart after installation.|
|No text could be extracted|Use a readable PDF, DOCX, PPTX or TXT. For scanned pages, import an image and review OCR results.|

The default database is backend/notes.db. Existing .env and data stay local. Read [privacy and backups](SECURITY_AND_PRIVACY.md) before recovery. For an offline setup see [dependency preparation](OFFLINE_SETUP.md).

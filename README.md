# NUKTA Academic v1.0

**Intelligent AI Study Assistant**

BS Artificial Intelligence university submission · December 2026

NUKTA turns lecture documents into summaries, cited answers, practice quizzes and flashcards. Its academic contribution is an explainable adaptive summarizer that selects source evidence under a reading-time budget. The default runtime uses local extractive NLP and SQLite.

|Section|What it does|
|---|---|
|Dashboard|Shows uploaded document counts, saved generated summaries and recent work.|
|My Documents|Imports, previews, searches, organizes and removes private sources by notebook.|
|AI Summarizer|Offers Standard Summary, Smart Adaptive Summary, coverage repair, saved notes and PDF, DOCX and TXT exports.|
|Ask Nukta|Retrieves evidence from selected documents and opens the original passage.|
|Study Tools|Builds source-based MCQs and flashcards with local scores and review scheduling.|
|Audio Notes|Generates a downloadable English MP3 from a saved summary when Windows speech and the optional encoder are installed.|

## Install once on Windows

Use Python 3.15, Node.js 24 and local Chrome. Extract the ZIP to a writable folder. Open PowerShell in that folder.

~~~powershell
Set-Location backend
python.exe -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
# Optional for Audio Notes
.\.venv\Scripts\python.exe -m pip install -r requirements-audio.txt
if (!(Test-Path -LiteralPath '.env')) {
    $nuktaKey = .\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
    (Get-Content -LiteralPath .env.example) -replace '^JWT_SECRET=$', "JWT_SECRET=$nuktaKey" |
        Set-Content -LiteralPath .env -Encoding ascii
}
Set-Location ..\frontend
npm.cmd ci --no-audit --no-fund
~~~

Use an existing virtual environment and .env when working in the original checkout. Keep your database, credentials and downloads private. For a clean rehearsal set DATABASE_PATH to a new absolute path before startup. See the [offline setup guide](docs/OFFLINE_SETUP.md) for a disconnected installation.

## Start and stop

Double-click **START_NUKTA.bat**. It builds the interface, starts the API and static frontend in one local process, waits for database health and opens **http://127.0.0.1:8765**. Keep its window open. Use Ctrl+C to stop. The launcher uses the installed dependencies and creates no account automatically.

### Manual fallback

Run these commands in the project folder. This serves the same build at the same URL.

~~~powershell
Push-Location frontend
$env:VITE_NUKTA_FULL_WORKSPACE = '0'
$env:VITE_NUKTA_EXPERIMENTAL = '0'
npm.cmd run build
Pop-Location
Set-Location backend
.\.venv\Scripts\python.exe -m app.academic_start
~~~

If the app cannot connect, confirm that the terminal reports a ready URL and open the same hostname and port. Close any program occupying port 8765 or pass --port 8766 to the launcher in a terminal. API health is at http://127.0.0.1:8765/api/health. See the [installation guide](docs/INSTALLATION_GUIDE.md).

## Demonstrate and defend

- [Six-minute demonstration](docs/UNIVERSITY_DEMO_GUIDE.md) and [sample lecture](examples/Foundations.txt)
- [Academic SRS](docs/ACADEMIC_SRS.md), [architecture](docs/ACADEMIC_ARCHITECTURE.md) and [user manual](docs/USER_MANUAL.md)
- [Adaptive algorithm](docs/ADAPTIVE_ALGORITHM.md), [evaluation results](docs/EVALUATION_REPORT.md) and [limitations](docs/RESULTS_LIMITATIONS.md)
- [Final test report](docs/FINAL_TEST_REPORT.md), [technical viva guide](docs/VIVA_TECHNICAL_GUIDE.md) and [developer guide](docs/DEVELOPER_GUIDE.md)

## Dataset methodology

The frozen benchmark contains 300 records from SciTLDR and arXiv. The evaluation suite replays five published extractive predictions. Four separate labeled educational cases compare TF-IDF and adaptive selection with the same 30-word cap. See the included data manifest and provenance in evaluation/data/dataset_stats.json. Existing datasets and original predictions are preserved. No study with human learners has been conducted.

The academic profile defers live model inference, advanced exam planning, tutoring, Viva Simulator, microphone features, community exchange, interactive maps, Content Studio and commercial distribution. No paid API, cloud inference, external storage or model download is needed.

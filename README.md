# Nukta · AI Notes Summarizer

Use the [Windows launcher and offline installer](docs/WINDOWS_DESKTOP.md) to run the built workspace on port 8765 with a separate local profile. From a prepared checkout, open `desktop\Nukta.cmd`.

**Find the point. Keep what matters.** See the [project status](docs/PROJECT_STATUS.md), [requirements](docs/SRS.md), [technical audit](docs/AUDIT.md) and [offline policy](docs/ZERO_COST_POLICY.md) for the incremental learning platform work. Development edition, local use only.

Nukta is a private academic workspace for reading lecture notes, making source-based summaries and studying with flashcards. The folded page represents a notebook. The terracotta dot marks the essential point.

## Demo walkthrough

1. Start the two local servers below and open the [sign-in screen](http://127.0.0.1:5173). Click the navy notebook or focus it and press Enter. The cover opens, a page turns and a worked biology example appears. Close it the same way.
2. Create an account or log in. Select **Try Sample Notes** for a Machine Learning lecture. This uses the same local extraction, cleanup, summary and save routes as a pasted document. **Restore my notes** returns to an existing pasted draft.
3. Choose a length and style. Select **Generate Summary**, check the engine and compare the result with the full source. Change the title and save.
4. Choose **Study flashcards**. Use Space on the card to reveal its source passage and the arrow keys to move. **Review again** keeps the card in rotation, **Mark as learned** skips it during grading. Shuffle and restart are available. Progress lasts for the open session.
5. Open **My Library** to search, sort, switch views, study again, rename, export or delete. Check **How Nukta Works** to demonstrate the seven stages, explore the five scored samples and discuss limitations.
6. Create a notebook under **My Notebooks** and add a short lecture. Open **Ask Nukta**, select the source and ask about a definition. Open the quote to verify the wording.
7. In **Exam Intelligence**, mark the lecture as course notes. Enter its concepts one per line, plus a topic absent from the lecture. Build a revision plan and inspect the missing evidence. Optionally select past papers separately and [save this setup](docs/EXAM_INTELLIGENCE.md).
8. Start a [mock examination](docs/LEARNING_PROFILE.md). Review the supporting sentences. A small number of responses shows counts only. Reset the notebook's quiz history from its review section.
9. For [persistent practice](docs/SPACED_REPETITION.md), open **Flashcards**. Add cards from the lecture, a saved summary or a graded mistake. Rate due cards and reload to check the next dates. Practice all leaves the schedule unchanged.
10. Open **Viva** for a [practice defence](docs/PRACTICE_VIVA.md). Choose a document or a source file free of credentials. Respond to a question, inspect its assessed terms and challenge a disputed score. The final report excludes disputed responses.
11. On Windows use [Audio Studio](docs/AUDIO_STUDIO.md) to review a script, choose an installed desktop voice and generate a local MP3. The optional FFmpeg wheel is pinned in backend/requirements-audio.txt. Use two voices for a podcast. Click transcript lines to seek and reopen the recording from My Library.
12. Try [offline dictation](docs/VOICE_DIALOGUE.md) in Ask Nukta or Viva on Windows. Press Start recording, check the transcript, then choose Use transcript. Only submitting saves the text as part of the session. Listen to an answer and interrupt it with Stop speech.
13. Choose a lecture and a two-column CSV in [Content Studio](docs/CONTENT_STUDIO.md). Prepare a five-slide deck, check each source, edit a section and download a PPTX. Save two versions and reopen the first one.
14. In [Knowledge Maps](docs/KNOWLEDGE_MAPS.md), select two notebooks that cover related concepts. Compare a cited connection with a dashed suggestion, inspect the passages and export a local SVG.
15. Use two synthetic accounts for [Knowledge Exchange](docs/KNOWLEDGE_EXCHANGE.md). Preview and explicitly approve one concept, download the JSON and import it manually under the other account. Review the suggested supplement and test local withdrawal.
16. Open [Learning Insights](docs/LEARNING_INSIGHTS.md), compare a week with its preceding week, select a chart bar and download a local report. The audio player records playback time only when explicitly enabled.
17. In **How Nukta Works**, compare the [recorded experiments](docs/EVALUATION_REPORT.md). Select the database lecture and examine a missed paraphrase. Inspect the expected source line before discussing what ROUGE or exact citation matches can establish.
18. Select **Run example** on that same page. Step through [the local demonstration](docs/PIPELINE_DEMO.md), adjust the simulated responses and compare the selected sentences at three reading budgets.

The default setup can use an already installed Ollama model. For fast, repeatable classroom demonstrations, run the following in the API terminal before starting Uvicorn. This setting only affects that PowerShell process and its children.

```powershell
$env:OLLAMA_ENABLED = 'false'
```

Use a new terminal to return to the settings from your existing `backend/.env`.

## Architecture and features

| Part | Implementation | Where to start |
| --- | --- | --- |
| 1. Benchmark | Stream two public test splits, clean the source and reference pairs, then sample across lengths | [Dataset methodology](#dataset-methodology) |
| 2. Accounts and storage | FastAPI, bcrypt, JWT sessions, SQLAlchemy and private SQLite history | [Configuration and sessions](#configuration-and-sessions) and [Data ownership](#data-ownership) |
| 3. Dashboard | Protected React and TypeScript workspace, Vite, Tailwind CSS, light and dark themes | [Start the installed project](#start-the-installed-project) |
| 4. Ingestion | Upload a PDF, DOCX or TXT or paste text, normalize and preview the result | [Document workspace](#document-workspace) |
| 5. Summarization | Local Ollama or offline TF-IDF, overlapping chunks, source passages, terms and takeaways | [Local summarization](#local-summarization-and-zero-extra-cost-policy) |
| 6. Review, export and evaluation | Search and reopen notes, review the factuality notice, download and score summaries | [Saved notes and exports](#saved-notes-and-exports) and [Quality evaluation](#quality-evaluation) |
| 7. Verification and delivery | Automated checks, run instructions and cost audit | [Verification](#verification) and [Zero-extra-cost audit](#zero-extra-cost-audit) |

The browser sends same-origin `/api` requests through Vite to FastAPI. The API verifies the session against SQLite, extracts text in memory and passes the cleaned source to the local summarizer. The workspace keeps the draft until you change the source or leave the page. Saving creates an owner-scoped row. Export streams a file back to the browser.

Evaluation runs separately against temporary SQLite storage. The teaching view imports the recorded predictions and dataset statistics from the repository. Keep these two JSON files available when building the frontend. The running application needs neither the source benchmark nor the Python dataset packages.

## Start the installed project

Open two PowerShell terminals in the `AI Major` folder. The installed workspace already has `backend/.venv`, `backend/.env`, and `frontend/node_modules`. For a fresh checkout, follow [First-time installation](#first-time-installation) first.

**Terminal 1 — API**

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**Terminal 2 — web app**

```powershell
Set-Location frontend
npm.cmd run dev
```

Open [the app](http://127.0.0.1:5173), select **Sign up**, enter a name, email, and password, then select **Create account**. Registration signs you in immediately. Use the moon or sun button to change the theme and **Log out** to end your session. Stop a server with Ctrl+C in its terminal.

| Local service | Address |
| --- | --- |
| React app | [http://127.0.0.1:5173](http://127.0.0.1:5173) |
| Interactive API documentation | [Swagger UI](http://127.0.0.1:8000/docs) and [ReDoc](http://127.0.0.1:8000/redoc) |
| API and database health check | [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health) |
| API through Vite | [http://127.0.0.1:5173/api/health](http://127.0.0.1:5173/api/health) |

Use the same hostname throughout. Browsers treat `localhost` and `127.0.0.1` as distinct cookie hosts.

## Document workspace

For persistent sources, go to **My Notebooks**. Create a notebook with a subject, colour and optional cover text. Edit it to pin or archive. Open it to choose files, drop a batch or try **Add sample lecture**. Confirm local retention, then import. Click a filename to see the text and structural references. Use the checkboxes to organize folders and tags, move or remove files, or **Prepare summary** from several sources. **Generate Summary** uses the real local pipeline. Notebook deletion removes its sources. Saved summaries and queued jobs have separate lifetimes.

Notebook imports also accept Markdown, CSV, PPTX, PNG and JPEG. Images use the installed Windows OCR language. OCR confidence is unknown, so review and edit the transcription. Scanned PDFs require individual page images. WAV requires an existing local whisper.cpp CLI and model configured through WHISPER_EXECUTABLE and WHISPER_MODEL. Only 16 kHz mono 16-bit PCM WAV within the upload limit is accepted. No transcription model was downloaded or tested. Batch cancellation stops remaining files once the current file finishes.

### Ask Nukta

Choose a notebook, check the sources you want to use and enter a question. Try “What is regression?” on the sample. An answer consists of exact source passages. Click a citation to inspect the highlighted text at its recorded location. Try a comparison across two selected files, save an answer as a separate note, or search previous questions. Changing sources starts a new conversation. Removing, moving or correcting a linked source invalidates its conversations. Deleting a conversation leaves separately saved notes alone.

Retrieval uses local sparse term counts with BM25 and TF-IDF cosine similarity. No embedding download is needed. Optional Ollama ranking may only reorder matching passages. The search can miss synonyms or return a passage that mentions a topic without answering the question. Inspect the evidence before relying on it.

### Quick notes on Home

**Background summaries** on Home lets you queue a job after explicitly agreeing to retain the full source. Open the same section to check status, cancel, retry, read or remove a job. Save its summary separately to keep it in My Library. Inactive jobs expire after 24 hours by default. Ordinary quick generation remains transient. One heavy summary runs at a time. Use one API process per database.

The first startup with an existing database creates a verified backup before upgrading. See [backup and non-overwriting recovery](docs/DATABASE_SCHEMA.md), [queue endpoints](docs/API_REFERENCE.md) and [model budgets](docs/MODEL_REQUIREMENTS.md). Backups may contain private sources and remain until removed by their owner.

1. Choose **Upload file** and drag a single PDF, DOCX, or TXT into the drop area, or select **Browse files**. The file limit is 10 MB (10,485,760 bytes).
2. Alternatively, choose **Paste text** and paste or type notes. After a brief pause, the app sends the text to the same authenticated endpoint as a UTF-8 TXT file.
3. Review **Source Text Preview**. The preview scrolls independently. **Copy** copies the cleaned text. Switching input methods preserves both sources until you clear them, reload the page, or leave the dashboard.
4. Choose a **Summary Length** and **Summary Style**, then click **Generate Summary**. The default is **Medium** with **Bullet Points**. Longer documents can take several minutes on a CPU.
5. Review **Generated Summary** and **Key Terms & Important Points**. Use **Copy** to copy the summary. Changing the source, length, or style clears the previous result.

Uploading or generating alone does not save the document. **Clear** removes the current source and preview. Saved notes stay in history until you delete them.

| Input | Extraction |
| --- | --- |
| PDF | PyMuPDF reads embedded text in page order. Unlock protected files first. Image-only scans need OCR before upload. |
| DOCX | python-docx reads body paragraphs and table rows in order. Explicit page breaks separate paragraphs. The expanded archive limit is 50 MB. |
| TXT | UTF-8 with or without a byte order mark, or UTF-16 / UTF-32 with a byte order mark. |

The cleaner normalizes Unicode to NFC, collapses horizontal whitespace, removes stray control and replacement characters, and converts line endings to LF. Page breaks become blank lines. Runs of blank lines collapse to one. Word counts use whitespace-separated tokens. Character counts include spaces and newlines and measure Unicode code points in the cleaned text. The extracted text limit is 10,485,760 characters.

## Saved notes and exports

**Adaptive revision** appears after generation. Set reading speed in Settings and enter study and practice time. You can provide a topic, syllabus importance, self-assessed weakness and historical occurrence between 0 and 1. Unknowns stay blank. Compare the same word budget under both selectors. Click evidence links to check the source, save the adaptive draft or explicitly download a private comparison log. See the [algorithm](docs/ADAPTIVE_ALGORITHM.md) and [research design](docs/RESEARCH_METHODOLOGY.md).

After generating a summary, open **Review coverage & repair summary**. Enter one syllabus topic per line and set a total word limit. **Check coverage** compares topic phrases and definitions with the draft. Inspect the source link, restore individual supported omissions or apply **Repair automatically**. A separate draft can be saved with the original preserved. For other study formats choose definitions, possible formulas, selected topics, headings, executive or exam revision. These are extractive heuristics. A missing phrase may have a synonym. A match does not establish mastery or correct mathematics.

**Personal notes** are stored with a saved summary and excluded from exports. Generation timing measures elapsed client request time, including local transport. The review table compares the original with the selected material. Reopen a saved revision to inspect its original text. The interactive coverage report and citation buttons are available while the source preview is open.

1. Check the **AI Limitations & Factuality Notice** on each generated or reopened summary. Verify names, numbers, and claims against the original material before using a summary for study or citation.
2. Edit the **Summary title**. It starts with the uploaded filename or a short excerpt from pasted text. Select **Save Summary** to add it to **My Library**.
3. Select the **My Library** tab. Search by title, filename, snippet, summary, key term, or takeaway. **Open** displays the saved result without rerunning the model. Expand the source details to review the excerpt. The trash button asks for confirmation before permanent deletion. Return to **Home** to continue your draft. You can also use the arrow keys when a tab has focus.
4. Use **PDF**, **DOCX**, or **TXT** on either an unsaved result or a reopened note. Downloads contain the title, summary, terms and definitions, takeaways, and a verification reminder. They omit the source snippet and account information.

By default the local SQLite database stores up to the first 500 characters of cleaned text alongside the summary, source metadata, generation settings, and timestamps. The original file stays on your device. For a short source the snippet can contain all of its text. Export uses ReportLab, python-docx, and UTF-8 text encoding in memory. No conversion service or API key is involved.

## Analytics and study data

The result compares cleaned input words with selected sentence words, excluding bullet markers and layout headings. Compression is the retained fraction, rounded by the API to four decimal places and capped at 1. Percentage reduction equals 100 times one minus the fraction. The dashboard reports the mean reduction over saved summaries with a recorded ratio. Each summary contributes equally. Word totals and saved time use rows with source counts. A dash marks unavailable measurements.

In **Settings**, choose 100–400 words per minute (default 200), opt out of keeping a separate source excerpt with new summaries and reduce motion. Reading and excerpt preferences are per account in this browser. Reduced motion applies to this browser including sign-in. Clearing site data resets them. Summaries and definitions may still contain verbatim text.

Reading times use the chosen speed. They are estimates rounded independently to seconds. Saved time uses the nonnegative difference in word counts before rounding. No reading behavior is tracked. **Compare with source** has the full cleaned input while generating or reviewing the current draft. A reopened note only has the saved excerpt. Terms, supporting passages and points come from the same summary response. Studying uses no inference.

## Local summarization and zero-extra-cost policy

### Optional local model setup

1. Install the free Ollama runtime on the same machine. Start the desktop app or run `ollama serve` in its own terminal if the local service is stopped.
2. Run `ollama list`. If the model is missing and you want to use it, `ollama pull qwen2.5:7b` downloads the local weights once. This optional public download needs a network connection and several GB of free disk space. Skip it to use the built-in engine.
3. Set `OLLAMA_ENABLED=true` and `OLLAMA_MODEL=qwen2.5:7b` in `backend/.env`, or use another installed local GGUF model. Restart the API and generate a summary. The engine badge identifies which path actually ran.
4. To run without any model server, set `OLLAMA_ENABLED=false` and restart the API. The Python engine requires no weights or external service.

### How generation works

- The model client connects directly to `127.0.0.1:11434` using Python's standard library. It checks installed model metadata at `/api/show` before sending notes to `/api/generate`. It accepts simple local GGUF model names and tags. Cloud tags, remote aliases, URLs, HTTP redirects, and proxy settings cannot redirect notes to a cloud provider.
- The app uses no commercial LLM credentials or billable API. It never pulls a model. A missing model, unavailable server, timeout, or malformed response triggers local extraction from the original document, even if a previous chunk succeeded.
- The service groups sentences into chunks of about 1,200 words, with up to 150 words of shared context. A byte limit also bounds very long tokens. For long documents it selects representative sentences per chunk, deduplicates overlap, and recursively condenses the evidence before the final summary.
- Ollama selects and orders numbered passages. Only validated source passages become displayed facts. TF-IDF sentence scoring narrows dense chunks for CPU inference and drives the offline fallback. Terms have short source excerpts as definitions, preferring explicit definitions. Takeaways use source sentences. A sparse source can yield fewer than six terms or three useful takeaways. Review the original for missing context.

## First-time installation

The project was tested on Windows with Python 3.15, Node.js 24, npm 11, and Chrome. SQLite comes with Python. The backend and frontend run independently.

### Backend

Run the following from the project root in PowerShell.

```powershell
Set-Location backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
if (-not (Test-Path -LiteralPath .env)) {
    $key = .\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
    (Get-Content -LiteralPath .env.example) -replace '^JWT_SECRET=$', "JWT_SECRET=$key" |
        Set-Content -LiteralPath .env -Encoding ascii
}
```

For macOS or Linux, use the following in a terminal at the project root.

```sh
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.txt
if [ ! -f .env ]; then
  .venv/bin/python -c "import secrets; print('JWT_SECRET=' + secrets.token_urlsafe(48))" > .env
fi
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

`requirements-dev.txt` includes the runtime dependencies and API test tools. For runtime only, install `requirements.txt`. The API creates its SQLite file and missing tables at startup.

### Frontend

Open a second terminal at the project root. In PowerShell, use `npm.cmd` if the execution policy blocks `npm.ps1`.

```sh
cd frontend
npm ci
npm run dev
```

Vite proxies `/api` to a loopback HTTP backend and preserves the browser's Host header. The browser sends all app requests to the same origin. If you change the local API port, set `API_TARGET` in the frontend terminal before running Vite, for example `$env:API_TARGET = 'http://127.0.0.1:8002'` in PowerShell.

## Project structure

```text
AI Major/
├── backend/
│   ├── app/
│   │   ├── main.py            FastAPI startup, request checks, health endpoint
│   │   ├── config.py          Environment settings
│   │   ├── database.py        SQLite engine and per-request SQLAlchemy sessions
│   │   ├── models.py          Users, summaries, and login sessions
│   │   ├── schemas.py         Input validation and response fields
│   │   ├── auth.py            bcrypt, JWTs, signed-in user dependency
│   │   ├── documents.py       File extraction, text cleanup, and counts
│   │   ├── summarizer.py      Authenticated generation, chunking, and synthesis
│   │   ├── ollama.py          Loopback model verification and structured inference
│   │   ├── extractive.py      TF-IDF, key terms, and supporting excerpts
│   │   ├── exports.py         In-memory PDF, DOCX, and TXT downloads
│   │   └── summaries.py       Owner-scoped summary operations
│   ├── tests/                 Auth, data isolation, and document tests
│   ├── .env.example           Configuration template
│   └── requirements*.txt      Pinned Python dependencies
├── frontend/
│   ├── src/
│   │   ├── main.tsx           React Router and session checks
│   │   ├── AuthPage.tsx       Login and signup forms
│   │   ├── StudyScene.tsx     Hinged notebook and authored lecture example
│   │   ├── Flashcards.tsx     Review queue, flip, shuffle and progress
│   │   ├── Engine.tsx         Pipeline and evaluation charts
│   │   ├── metrics.ts         Reading estimates and saved-note aggregation
│   │   ├── Modal.tsx          Native dialogs and focus handling
│   │   ├── Dashboard.tsx      Protected dashboard and saved summaries
│   │   ├── DocumentWorkspace.tsx  File drop area, editor, and preview
│   │   ├── SummaryWorkspace.tsx   Controls, progress, and generation
│   │   ├── SummaryView.tsx    Results, verification notice, save, and export
│   │   ├── SavedHistory.tsx   Search, reopen, and confirm deletion
│   │   ├── useSavedNotes.ts   User-scoped history requests
│   │   ├── useTextPreview.ts  Uploads and cancellation of superseded requests
│   │   ├── Brand.tsx          App identity and theme switch
│   │   ├── api.ts             Typed JSON requests and errors
│   │   ├── styles.css         Design tokens, Tailwind, themes and authentication
│   │   └── *.css              Scene, workspace, reading, flashcards and engine styles
│   ├── public/                Local artwork and favicon
│   ├── e2e/                   Playwright browser tests
│   ├── vite.config.ts         React, Tailwind, and API proxy
│   └── package-lock.json      Reproducible npm install
├── evaluation/
│   ├── build_benchmark.py     Public test split streaming, cleaning and sampling
│   ├── requirements.txt       Builder dependencies only
│   ├── evaluate_summaries.py  Offline API evaluation, ROUGE and report generation
│   ├── test_evaluation.py     Metric and benchmark integrity tests
│   ├── data/
│   │   ├── benchmark.json     300 source and reference pairs
│   │   ├── dataset_stats.json Provenance, sampling method and checksum
│   │   └── predictions.json   Five generated summaries and scores
│   └── evaluation_report.md   Automated scores, human rubric and edge checks
└── .gitignore
```

The React frontend uses TypeScript, Vite, Tailwind CSS, Lucide icons, and locally bundled fonts. Local Fontsource packages supply Newsreader headings, Inter interface text, Caveat handwriting and JetBrains Mono numbers. See [the artwork notes](frontend/ILLUSTRATION.md) for the original SVG geometry and CSS 3D construction.

## Configuration and sessions

Settings come from `backend/.env` or the process environment. Environment variables take precedence.

| Setting | Default | Purpose |
| --- | --- | --- |
| `JWT_SECRET` | Required | Random signing secret of at least 32 characters. Changing it invalidates existing JWTs. |
| `COOKIE_SECURE` | `false` | Allows local HTTP development. Set to `true` when serving over HTTPS. |
| `DATABASE_PATH` | `notes.db` | SQLite path relative to `backend/`, or an absolute file path in an existing directory. |
| `OLLAMA_ENABLED` | `true` | Set to `false` to always use the Python engine. |
| `OLLAMA_MODEL` | `qwen2.5:7b` | Name and tag of an installed local model. |
| `OLLAMA_TIMEOUT_SECONDS` | `90` | Per-generation request timeout, in seconds. Valid values are above zero and at most 600. |

- Registration normalizes email addresses to lowercase and stores a salted bcrypt hash. Passwords must contain at least 8 characters and fit within 72 UTF-8 bytes. Some characters occupy several bytes.
- Registration and login set an HS256 JWT in the `notes_session` cookie with `HttpOnly`, `SameSite=Strict`, and path `/api`. The default session lasts up to 12 hours. **Remember me for 30 days** requests a persistent 30-day cookie on login.
- Each JWT carries a user ID, session ID, issue time, and expiry. The API checks the signature, expiry, and matching active row in `login_sessions`. Logout deletes that row and clears the cookie. Other devices keep their own sessions. New logins clear expired rows.
- The UI checks the session on startup, on window focus, and once a minute while visible. The API checks authentication on every protected request. Only the theme and sidebar preferences go into local storage.
- State-changing browser requests with a mismatched Origin receive `403`. Vite preserves the local Host header and serves the frontend and `/api` from the same origin.

## Data ownership

| Table | Main fields |
| --- | --- |
| `users` | `id`, unique `email`, optional `name`, `password_hash`, `created_at` |
| `summaries` | `id`, indexed `user_id`, title, content, source metadata and snippet, terms, takeaways, engine, chunk count, compression, length, style, and UTC timestamps |
| `login_sessions` | random session `id`, `user_id`, `expires_at` |
| `summary_jobs` | owner, private input, state, attempt, result and timestamps |

Owner foreign keys reference `users.id` with cascading deletion. Summary creation takes the owner from the authenticated session. The API rejects a caller-supplied `user_id`. List queries filter by owner. Reads, updates, exports, and deletes match both the requested ID and the signed-in user. A missing summary and a summary owned by another account return the same `404`.

## API reference

Send JSON bodies with `Content-Type: application/json` for authentication and summaries. Upload documents as `multipart/form-data`. The browser manages the session cookie. In the interactive API docs, run registration or login first and use the same browser for subsequent requests.

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/api/health` | Checks database connectivity and returns `{"status":"ok"}` |
| POST | `/api/auth/register` | Accepts `email`, `password`, optional `name`. Returns the user and sets a cookie with status `201` |
| POST | `/api/auth/login` | Accepts `email`, `password`, optional `remember_me`. Returns the user and sets a cookie |
| GET | `/api/auth/session` | Returns the user or JSON `null` for a guest |
| GET | `/api/auth/me` | Requires a valid session and returns the user |
| POST | `/api/auth/logout` | Revokes the current session and returns `204` |
| POST | `/api/documents/upload` | Accepts one multipart field named `file`. Returns a cleaned text preview for a signed-in user |
| POST | `/api/summarize` | Generates a local summary and key information for the signed-in user |
| GET | `/api/summaries` | Lists the current user's summaries in order of latest update |
| POST | `/api/summaries` | Saves a title, content, and optional note details with status `201` |
| POST | `/api/summaries/export/{format}` | Downloads a supplied draft without creating a history entry |
| GET | `/api/summaries/{id}/export/{format}` | Downloads an owned note. Formats are `pdf`, `docx`, and `txt` |
| GET | `/api/summaries/{id}` | Reads an owned summary |
| PATCH | `/api/summaries/{id}` | Changes `title`, `content`, or both |
| DELETE | `/api/summaries/{id}` | Deletes an owned summary and returns `204` |

### Document upload

In [the API docs](http://127.0.0.1:8000/docs), choose **POST /api/documents/upload**, select **Try it out**, choose a file and execute. A successful upload returns HTTP `200` with a response like this.

```json
{
  "filename": "meeting.txt",
  "text": "Project notes\n\nReview on Friday.",
  "word_count": 5,
  "character_count": 32
}
```

Errors include a JSON `detail` message. An empty file returns `400`, an unauthenticated request returns `401`, an oversized source returns `413`, and an unsupported extension returns `415`. A missing file, corrupt document, unreadable encoding, password-protected PDF, or document without extractable text returns `422`.

### Generate a summary

Send this JSON to `POST /api/summarize` using the authenticated session cookie.

```json
{
  "text": "Runoff is water that flows over the ground. Paved surfaces increase runoff. Trees can slow runoff during storms.",
  "title": "Water cycle",
  "length": "medium",
  "style": "bullet_points"
}
```

Only `text` is required. The optional `title` provides a topic hint of up to 200 characters. Length accepts `short`, `medium`, or `long`. Style accepts `bullet_points` or `structured_headings`. Missing or invalid sessions return `401`. Invalid options or unreadable input return `422`.

| Response field | Meaning |
| --- | --- |
| `summary` | Text formatted as Markdown bullets or titled sections |
| `key_terms` | Up to 10 objects with `term` and a source-backed `definition`, targeting 6–10 |
| `key_takeaways` | Array of important source statements, targeting 3–5 |
| `engine_used` | `ollama` or `extractive` |
| `chunk_count` | Original source chunks, excluding later merge passes |
| `compression_ratio` | Fraction of source words retained, excluding formatting and section labels. For example, 0.35 appears as 35% of source. |

### Saved summaries

All summary endpoints require authentication. Titles allow 1–200 characters and content allows 1–100,000 characters after trimming. Timestamps use UTC. Errors return a JSON `detail` message. Invalid credentials or a missing session return `401`, duplicate registration returns `409`, and invalid input returns `422`.

The save and draft export endpoints accept the same JSON. Supply `title` and `content`. The field `summary` is also accepted in place of `content`, so you can include the fields returned by `POST /api/summarize`. For uploads, include `source_type: "file"`, `filename`, and `file_size` in bytes. Optional counts are `source_word_count` and `source_character_count`. Here is an example for pasted text.

```json
{
  "title": "Project meeting",
  "content": "- Review the first prototype on Friday.",
  "source_type": "paste",
  "source_snippet": "Review the first prototype on Friday. Collect feedback from the team.",
  "key_terms": [{"term": "prototype", "definition": "The first version to review on Friday."}],
  "key_takeaways": ["Collect feedback from the team."],
  "engine_used": "extractive",
  "chunk_count": 1,
  "compression_ratio": 0.5,
  "length": "short",
  "style": "bullet_points"
}
```

## Dataset methodology

[benchmark.json](evaluation/data/benchmark.json) contains **300 test records in 2,932,065 UTF-8 bytes**. Each record has a stable ID, repository name, test split, cleaned source, source word count and a separate reference. SciTLDR records also include a paper ID. [dataset_stats.json](evaluation/data/dataset_stats.json) records the exact revisions, source URLs, fields, licenses, filters, counts, length ranges, sampling seed and SHA-256 checksum.

| Public test split | Input and reference | Scanned | Eligible | Selected | Selected input words |
| --- | --- | ---: | ---: | ---: | ---: |
| [SciTLDR](https://huggingface.co/datasets/allenai/scitldr) · `Abstract` | Join `source` sentences in order and use the first nonempty `target` | 618 | 614 | 200 | 67–292 |
| [arXiv summarization](https://huggingface.co/datasets/ccdv/arxiv-summarization) · `document` | `article` and `abstract` | 6,440 | 3,882 | 100 | 2,492–6,792 |

1. [build_benchmark.py](evaluation/build_benchmark.py) reads the pinned public Parquet test files through Hugging Face `datasets` with `streaming=True` and `token=False`. The SciTLDR Parquet conversion lets the builder read the data without executing a remote dataset script. It scans both test splits, which transfers more than the final JSON size.
2. The builder decodes HTML entities, normalizes Unicode and whitespace, removes control characters and separator noise, and labels missing formulas and citations. It drops duplicate sources, identical input and reference pairs, and references shorter than five words. It keeps complete cleaned inputs. SciTLDR pairs require at least 40 source words and at most 3,200 combined UTF-8 bytes. arXiv pairs require at least 2,400 source words and at most 41,000 combined bytes.
3. Pandas sorts each eligible set by word count and ID and samples without replacement across four equally populated length bands using seed 42. Each band contributes 50 SciTLDR and 25 arXiv records. This exercises both short and multi-chunk generation while keeping the file below 5 MB. The size limits exclude very long papers, and scientific articles cover only part of the range of student notes.

[SciTLDR metadata](https://huggingface.co/datasets/allenai/scitldr/blob/main/dataset_infos.json) lists Apache-2.0, although the Hub tag is unknown. The [arXiv dataset card](https://huggingface.co/datasets/ccdv/arxiv-summarization/blob/main/README.md) does not specify a dataset license. Check the rights for the source papers before redistributing the subset.

### Rebuild the subset only when needed

The included JSON supports fully offline evaluation. Rebuilding requires internet access for free public data downloads. From the project root, use a separate environment so the app does not need the dataset packages.

```powershell
python -m venv evaluation\.venv
evaluation\.venv\Scripts\python.exe -m pip install -r evaluation\requirements.txt
evaluation\.venv\Scripts\python.exe evaluation\build_benchmark.py
```

On macOS or Linux use `python3 -m venv evaluation/.venv` and replace `evaluation\.venv\Scripts\python.exe` with `evaluation/.venv/bin/python`. The builder disables implicit Hub credentials and telemetry. Its local cache is ignored by Git.

## Quality evaluation

After installing the backend development requirements, run the following at the project root. No running server, Ollama installation, Hub account or builder environment is needed.

```powershell
backend\.venv\Scripts\python.exe evaluation\evaluate_summaries.py
backend\.venv\Scripts\python.exe -m pytest -q evaluation
```

On macOS or Linux run `backend/.venv/bin/python evaluation/evaluate_summaries.py` followed by `backend/.venv/bin/python -m pytest -q evaluation`.

[evaluate_summaries.py](evaluation/evaluate_summaries.py) verifies the benchmark checksum, creates an isolated temporary SQLite database, registers a test user and calls the actual authenticated FastAPI route in process. It passes only the source and generation options. Three SciTLDR abstracts and two arXiv papers are chosen by length before scoring. The run fixes the engine to local Python extraction, with **Medium** length and **Bullet Points**. No reference is sent to the summarizer.

| Five-sample macro mean | ROUGE-1 F1 | ROUGE-2 F1 | ROUGE-L F1 | Source words retained | Reduction |
| --- | ---: | ---: | ---: | ---: | ---: |
| Local extractive | 0.2516 | 0.0876 | 0.1566 | 37.34% | 62.66% |

The helper calculates F1 from clipped unigram and bigram counts and the longest common subsequence. It uses lowercase ASCII alphanumeric tokens, skips placeholder markers and applies no stemming. Each document has equal weight. The two long inputs needed four and five chunks. All six API checks passed, including a short source, a long source, an empty file, corrupt PDF and DOCX files and an unsupported extension.

Read the [evaluation report](evaluation/evaluation_report.md) for individual scores, API results and the human checklist. Compare the [generated summaries](evaluation/data/predictions.json) with their sources by ID. Copy the checklist before rerunning because the script regenerates the report. Human scores remain blank until review. Five documents provide a small regression check. ROUGE measures wording overlap and cannot establish factuality or indicate how Ollama performs.

## Verification

See the [screen captures, measured performance and implementation inventory](docs/verification.md) for the local verification run.

Run these commands from the project root in PowerShell.

```powershell
backend\.venv\Scripts\python.exe evaluation\evaluate_summaries.py
backend\.venv\Scripts\python.exe -m pytest -q evaluation
Set-Location backend
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pip check
Set-Location ..\frontend
.\node_modules\.bin\tsc.cmd --noEmit
npm.cmd run build
npm.cmd run test:e2e
```

- Pytest uses isolated SQLite files. It covers authentication, ownership, document extraction, single and multi-chunk summaries, fallback behavior, and rejection of non-local model requests.
- The build checks TypeScript and produces `frontend/dist/`.
- Playwright builds the app and starts an isolated API on port 8001 and a preview on port 5174. Tests use a unique temporary database and fresh accounts. They cover the account flow, redirects, theme switch, drag and drop, paste, copying cleaned text, upload errors, and mobile scrolling. By default Playwright runs local Chrome. To use its bundled Chromium, run `npx playwright install chromium` and set `PW_CHANNEL=chromium` in the test environment.
- Browser tests force the offline engine, verify both summary styles, watch for requests outside loopback, and exercise saving, searching, reopening, downloading, and deleting notes. API tests read back all three export formats and verify cross-account denial.
- The added Playwright tests cover notebook controls, the sample pipeline, chart calculations, cancellation, card review, nested dialogs, library sorting and saved titles. Automated axe checks cover representative states. They supplement manual keyboard and screen-reader testing. For a Vite development-server check, set `$env:NUKTA_DEV_TEST='1'` and run `.\node_modules\.bin\playwright.cmd test study` inside `frontend`.
- The normal development database is `backend/notes.db`. Virtual environments, dependency folders, secrets, SQLite files, test outputs, Hugging Face caches, and Parquet data are excluded from Git.

## Zero-extra-cost audit

| Area | Verified behavior |
| --- | --- |
| App and storage | Loopback Vite and FastAPI, bundled fonts, local SQLite and local file parsing |
| Developer documentation | `fastapi-offline` serves Swagger UI and ReDoc assets locally. A content policy blocks external asset requests |
| Summarization | Installed Ollama weights on loopback or the Python engine. No paid API or cloud model key |
| Exports | In-memory ReportLab PDF, python-docx DOCX and UTF-8 TXT |
| Evaluation | Public dataset download only during an explicit rebuild. Offline generation, scoring, report and tests |
| External service cost | **0 paid APIs, 0 commercial cloud keys, 0 billable services, £0.00 in service fees** |

Installing open-source dependencies, optionally downloading weights and rebuilding the dataset can use the network. No user documents go to the dataset repositories. The generated JWT secret is local application configuration. Keep `backend/.env` private.

## Interaction, performance and limitations

The dashboard, flashcards and pipeline load in separate JavaScript chunks. The book uses CSS perspective, separate cover and page hinges, a repeating texture, and pointer-driven pitch and yaw. The upload pocket and flashcards use independent 3D rotations. There is no render loop or WebGL allocation. A flat fallback and reduced-motion rules preserve the controls. The only repeating animation during generation represents work in progress. It reports no percentage.

- Keyboard users can navigate the tabs with arrows, Home and End. Escape dismisses the top dialog. Mobile uses top navigation. The large preview and comparison panels scroll independently.
- **Cancel** aborts the browser request and discards late results. A synchronous Python or Ollama call already underway may finish on the server.
- Output quality depends on source wording. Short inputs may retain every word and may have no useful cards. Very long documents may lose context during reduction. Definitions can be contextual excerpts. Read the original before citing.
- Image-only scans need separate OCR. Layout-heavy PDFs can yield unexpected reading order. Export font coverage depends on the local fonts available to ReportLab.
- Saved notes are local to the account and SQLite file. Protect local files and backups. No sync or cloud account recovery is provided.
- Library search and sorting currently operate on the entire account list in browser memory. Reloading clears unsaved drafts and study progress.
- **How Nukta Works** is an educational walkthrough. Its charts summarize recorded extractive results. Rebuild the frontend after regenerating the evaluation to include changed scores.

## Troubleshooting

- **Unable to connect to the server** — Check both health links above. Verify the API is on port 8000 and that Vite is using the right target.
- **Missing JWT secret** — Create `backend/.env` from the template and generate a random value with `python -c "import secrets; print(secrets.token_urlsafe(48))"`. Restart FastAPI.
- **Login succeeds but the session disappears** — Use the same host in every tab. Check that `COOKIE_SECURE=false` for local HTTP.
- **Port in use** — Reuse the running server or stop it before starting a second instance. The test suite requires ports 8001 and 5174 to be free.

Startup snapshots older databases before upgrading through revision 14. Existing titles, content, timestamps, IDs and ownership are preserved. Older notes can be reopened and exported without generation metadata. See [security, account export, deletion and backup recovery](docs/SECURITY_AND_PRIVACY.md).

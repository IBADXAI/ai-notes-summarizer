# AI Notes Summarizer

A local full-stack app for private note summaries. Sign in to upload documents or paste notes, review cleaned text, and view saved summaries on a light or dark dashboard.

The workspace cleans source text and generates summaries locally. It uses the installed Ollama model when available and includes a pure-Python offline option. Generated results stay in the current workspace. Summaries explicitly saved through the separate API appear on the dashboard after a refresh.

## Start the installed project

Open two PowerShell terminals in the `AI Major` folder. The installed workspace already has `backend/.venv`, `backend/.env`, and `frontend/node_modules`. For a fresh checkout, follow [First-time installation](#first-time-installation) first.

**Terminal 1 — API**

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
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
| FastAPI interactive documentation | [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs) |
| API and database health check | [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health) |
| API through Vite | [http://127.0.0.1:5173/api/health](http://127.0.0.1:5173/api/health) |

Use the same hostname throughout. Browsers treat `localhost` and `127.0.0.1` as distinct cookie hosts.

## Document workspace

1. Choose **Upload file** and drag a single PDF, DOCX, or TXT into the drop area, or select **Browse files**. The file limit is 10 MB (10,485,760 bytes).
2. Alternatively, choose **Paste text** and paste or type notes. After a brief pause, the app sends the text to the same authenticated endpoint as a UTF-8 TXT file.
3. Review **Source Text Preview**. The preview scrolls independently. **Copy** copies the cleaned text. Switching input methods preserves both sources until you clear them, reload the page, or leave the dashboard.
4. Choose a **Summary Length** and **Summary Style**, then click **Generate Summary**. The default is **Medium** with **Bullet Points**. Longer documents can take several minutes on a CPU.
5. Review **Generated Summary** and **Key Terms & Important Points**. Use **Copy** to copy the summary. Changing the source, length, or style clears the previous result.

The app processes each request without adding the original file or extracted text to SQLite. **Clear** removes the current source and its preview. Saving a summary is a separate API operation.

| Input | Extraction |
| --- | --- |
| PDF | PyMuPDF reads embedded text in page order. Unlock protected files first. Image-only scans need OCR before upload. |
| DOCX | python-docx reads body paragraphs and table rows in order. Explicit page breaks separate paragraphs. The expanded archive limit is 50 MB. |
| TXT | UTF-8 with or without a byte order mark, or UTF-16 / UTF-32 with a byte order mark. |

The cleaner normalizes Unicode to NFC, collapses horizontal whitespace, removes stray control and replacement characters, and converts line endings to LF. Page breaks become blank lines. Runs of blank lines collapse to one. Word counts use whitespace-separated tokens. Character counts include spaces and newlines and measure Unicode code points in the cleaned text. The extracted text limit is 10,485,760 characters.

## Local summarization and zero-extra-cost policy

Run the API and web app as usual. If Ollama is already installed, `ollama list` shows the available models. The default is `qwen2.5:7b`. You can select an installed model in `backend/.env` and restart the API. Set `OLLAMA_ENABLED=false` for the deterministic Python path without model requests.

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
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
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
│   │   └── summaries.py       Owner-scoped summary operations
│   ├── tests/                 Auth, data isolation, and document tests
│   ├── .env.example           Configuration template
│   └── requirements*.txt      Pinned Python dependencies
├── frontend/
│   ├── src/
│   │   ├── main.tsx           React Router and session checks
│   │   ├── AuthPage.tsx       Login and signup forms
│   │   ├── Dashboard.tsx      Protected dashboard and saved summaries
│   │   ├── DocumentWorkspace.tsx  File drop area, editor, and preview
│   │   ├── SummaryWorkspace.tsx   Controls, progress, summaries, and key information
│   │   ├── useTextPreview.ts  Uploads and cancellation of superseded requests
│   │   ├── Brand.tsx          App identity and theme switch
│   │   ├── api.ts             Typed JSON requests and errors
│   │   └── styles.css         Tailwind CSS and responsive layout
│   ├── public/                Local artwork and favicon
│   ├── e2e/                   Playwright browser tests
│   ├── vite.config.ts         React, Tailwind, and API proxy
│   └── package-lock.json      Reproducible npm install
└── .gitignore
```

The React frontend uses TypeScript, Vite, Tailwind CSS, Lucide icons, and locally bundled fonts. The [notebook illustration and prompt](frontend/ILLUSTRATION.md) are included in the project.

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
- The UI checks the session on startup, on window focus, and once a minute while visible. The API checks authentication on every protected request. Only the theme preference goes into local storage.
- State-changing browser requests with a mismatched Origin receive `403`. If you deploy behind a proxy, preserve the public host and scheme. Serve the frontend and `/api` on the same origin.

## Data ownership

| Table | Main fields |
| --- | --- |
| `users` | `id`, unique `email`, optional `name`, `password_hash`, `created_at` |
| `summaries` | `id`, indexed `user_id`, `title`, `content`, `created_at`, `updated_at` |
| `login_sessions` | random session `id`, `user_id`, `expires_at` |

Both foreign keys reference `users.id` with cascading deletion. Summary creation takes the owner from the authenticated session. The API rejects a caller-supplied `user_id`. List queries filter by owner. Reads, updates, and deletes match both the requested ID and the signed-in user. A missing summary and a summary owned by another account return the same `404`.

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
| POST | `/api/summaries` | Saves a supplied `title` and `content` with status `201` |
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

To try the summary API after signing in, use **POST /api/summaries** in [the API docs](http://127.0.0.1:8000/docs) with this sample body. Refresh the dashboard to see the entry.

```json
{
  "title": "Project meeting",
  "content": "Review the first prototype on Friday and collect feedback from the team."
}
```

## Verification

Run these commands from the project root in PowerShell.

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pip check
Set-Location ..\frontend
npm.cmd run build
npm.cmd run test:e2e
```

- Pytest uses isolated SQLite files. It covers authentication, ownership, document extraction, single and multi-chunk summaries, fallback behavior, and rejection of non-local model requests.
- The build checks TypeScript and produces `frontend/dist/`.
- Playwright builds the app and starts an isolated API on port 8001 and a preview on port 5174. Tests use `backend/playwright.db` and fresh accounts. They cover the account flow, redirects, theme switch, drag and drop, paste, copying cleaned text, upload errors, and mobile scrolling. By default Playwright runs local Chrome. To use its bundled Chromium, run `npx playwright install chromium` and set `PW_CHANNEL=chromium` in the test environment.
- Browser tests force the offline engine, verify both summary styles, watch for requests outside loopback, and check loading, failure, and retry behavior.
- The normal development database is `backend/notes.db`. Virtual environments, dependency folders, secrets, SQLite files, test outputs, Hugging Face caches, and Parquet data are excluded from Git.

## Troubleshooting

- **Unable to connect to the server** — Check both health links above. Verify the API is on port 8000 and that Vite is using the right target.
- **Missing JWT secret** — Create `backend/.env` from the template and generate a random value with `python -c "import secrets; print(secrets.token_urlsafe(48))"`. Restart FastAPI.
- **Login succeeds but the session disappears** — Use the same host in every tab. Check that `COOKIE_SECURE=false` for local HTTP.
- **Port in use** — Reuse the running server or stop it before starting a second instance. The test suite requires ports 8001 and 5174 to be free.

This setup targets local development. Before public deployment, configure HTTPS, use a deployment-specific signing secret, add rate limiting for authentication, and plan database backups and schema migrations. Startup creates missing tables and leaves existing schemas unchanged.

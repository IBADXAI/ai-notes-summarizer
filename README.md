<p align="center"><img src="frontend/public/mark.svg" width="68" alt="NUKTA"></p>

# NUKTA Academic

**A local study assistant for turning lecture notes into a revision plan.** Import a document, choose a reading time, and inspect the source behind each adaptive selection. The application uses extractive NLP, local Windows speech and SQLite. No paid service or language model download is required.

[Project report](docs/ACADEMIC.pdf) · [Roman Urdu viva guide](docs/ROMAN_URDU.pdf) · [Checklist](docs/REQUIREMENTS.md) · [Test report](docs/TEST_REPORT.md) · [Screenshots](docs/SCREENSHOTS.md)

![Two selections under the same 40-word limit](docs/screenshots/adaptive.png)

## Start on Windows

1. Use 64-bit Python 3.11–3.15 with pip and Node.js with npm (20.19+ on the 20.x line, or 22.12+). The tested pair was Python 3.15.0 and Node.js 24.21.0.
2. Extract the whole ZIP, or use the existing checkout. Double-click **START_NUKTA.bat**. Allow internet access on first use. It prepares `backend/.venv`, installs dependencies from the requirements and npm lock files, creates a private signing secret if needed and builds the interface.
3. Keep the launcher open. Use the dashboard URL it prints, usually `http://127.0.0.1:8765/dashboard`. If the port is busy it uses a free one. Sign up once in a fresh workspace. Use **Log in** for an existing account.
4. Press **Ctrl+C** in that window to stop. Subsequent launches reuse the local environment and build. No internet is needed for normal study after setup.

Optional audio needs a working English desktop voice and the local FFmpeg encoder. The tab is hidden if its test fails. A missing optional dependency may trigger a setup retry. Audio failure does not block the other tools.

## Try the example

- Open **My Documents**, create a notebook called **Applied ML**, import [Foundations.txt](examples/Foundations.txt) with consent and open the filename to inspect it. Select the file and click **Prepare summary**. For temporary input, paste directly in **AI Summarizer**.
- Generate a short standard summary, compare it with the source and save it. Download **PDF**, **DOCX** or **TXT** from the result or a saved note.
- In **Smart Adaptive Summary**, enter `Classification`, tick **Important for my course** and use `0.2` minutes. Both columns allow 40 words. Open the paragraph 3 citation to verify the definition.
- In **Study Tools**, select the document for an MCQ quiz or generate flashcards. Rate a card after revealing its answer. In **Audio Notes**, choose a saved summary and generate an MP3.

| Private workspace | Source-based practice |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Practice quiz](docs/screenshots/quiz.png) |

## How the comparison works

The standard summarizer ranks source sentences with TF-IDF, discounts repetition and merges long inputs. It supports three lengths, bullets, structured headings, important points and a glossary. The adaptive screen compares a fixed-budget TF-IDF baseline with a greedy selection that rewards high-priority topics, definitions and new coverage while penalising redundancy. The user marks course importance and difficulties. Optional exam scores are available to the algorithm and are unset in the interface.

On the [four existing educational cases](evaluation/data/educational_cases.json) at 30 words per selection, mean weighted coverage was **43.19% baseline** and **59.70% adaptive**. Reference unigram F1 averaged 0.4610 and 0.5141. Adaptive coverage fell in the database case. The supplied priorities also enter the score. These results do not establish learning gains.

**Check every summary against the source.** Selection can omit qualifiers. Use selectable text for PDF. Files are limited to 10 MiB each. Adaptive input has stricter limits than standard input. MCQs need at least two suitable definitions. The academic edition has no chat or document question-answering service.

## Accounts and recovery

Each project copy normally uses its own `backend/notes.db`. Relative `DATABASE_PATH` values resolve from `backend`, independent of the launch directory. A clean distribution intentionally has no accounts. The sign-in code should match the workspace code printed in the launcher. The code is a path identifier, never a password.

If login fails, check that path and the printed port first. Close stale tabs, allow local cookies and use the exact password including spaces. Email case and surrounding whitespace are normalised. If the launcher reports an invalid secret, check the original private `backend/.env` and any environment overrides. Preserve `JWT_SECRET` across restarts. A changed secret invalidates signed sessions.

These PowerShell examples run from the project root. Replace the sample database path with an existing local file. Selecting it affects only the current run.

```powershell
.\START_NUKTA.bat --no-browser --port 8766
.\START_NUKTA.bat --database "C:\Study\NUKTA\backend\notes.db"
```

To recover a known database, make a separate verified copy before opening it. Use a fresh destination name each time. Never launch directly against the only backup. The following commands use the standard environment.

```powershell
Push-Location backend
.\.venv\Scripts\python.exe -m app.backup backup notes.db backups\before-demo.db
.\.venv\Scripts\python.exe -m app.backup restore backups\before-demo.db restored-demo.db
Pop-Location
.\START_NUKTA.bat --database "$PWD\backend\restored-demo.db"
```

Recovery preserves the old credentials. There is no email reset or administrator override. Use your own password manager or a verified earlier database whose password you know. Keep the original safe. A new registration creates a separate account.

## Code and verification

| Location | Purpose |
|---|---|
| [backend/app](backend/app) | FastAPI, SQLAlchemy, SQLite, parsers, local selection, practice and exports |
| [frontend/src](frontend/src) | React, TypeScript, CSS and same-origin API requests |
| [backend/tests](backend/tests) and [frontend/e2e](frontend/e2e) | Isolated pytest and Chrome journeys |
| [evaluation](evaluation) | Annotated teaching examples and browser download checks |
| [docs](docs) | [English source](docs/ACADEMIC.md), [Roman Urdu source](docs/ROMAN_URDU.md), evidence and screenshots |

**28 December 2026** · 44 backend tests and four Chrome tests passed on Windows. The production build passed. All 12 sampled downloads were reopened and compared. Follow [the repeatable test commands](docs/TEST_REPORT.md#repeat-on-windows) for details, limitations and the optional strict MP3 check.

In development, `npm.cmd run dev` in `frontend` proxies `/api` to port 8765. Set `API_TARGET` to the launcher's actual loopback origin if the port changed. The regular launcher needs no separate Vite server.

## Privacy

The server listens on loopback. Passwords use bcrypt. Signed HttpOnly cookies are checked against revocable sessions. Documents and summaries are scoped to their owners. SQLite contents, backups and exports are ordinary local files. Protect the computer account and keep `.env`, databases, private lectures, generated files and backups out of Git. Use sample data for demonstrations.

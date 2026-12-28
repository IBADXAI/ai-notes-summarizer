<p align="center">
  <img src="frontend/public/mark.svg" width="68" height="68" alt="NUKTA open book">
</p>

# NUKTA Academic

**Find the point. Keep what matters.** Turn lecture notes into a revision plan for the time you have, with a source you can check for every adaptive selection.

![Windows desktop browser](docs/badges/windows.svg)
![Python 3.15.0](docs/badges/python.svg)
![React 19.3.1](docs/badges/react.svg)
![SQLite 3.53.4](docs/badges/sqlite.svg)

[Start on Windows](#start-on-windows) · [Academic report](docs/ACADEMIC.pdf) · [Roman Urdu viva guide](docs/ROMAN_URDU.pdf) · [Test evidence](docs/TEST_REPORT.md)

![NUKTA dashboard with two example documents and two saved summaries](docs/screenshots/dashboard.png)

## Contents

[Overview](#overview) · [Screenshots](#screenshots) · [Installation](#start-on-windows) · [First study session](#first-study-session) · [Architecture](#architecture) · [Adaptive algorithm](#adaptive-summarization) · [Evaluation](#evaluation) · [Stack](#technology-stack) · [Directory layout](#directory-layout) · [Testing](#testing) · [Accounts and recovery](#accounts-and-recovery) · [Privacy and limits](#privacy-and-limits) · [Roadmap](#roadmap) · [Developer](#developer)

## Overview

A short summary can still skip the one definition a student needs before an exam. NUKTA lets the student set a reading time, identify important topics and compare the sentences a general ranker chose with a selection tailored to those priorities. Opening a citation takes the student back to the source.

The application runs in a Windows browser with a local Python server. The study workflow uses extractive algorithms and works offline after setup.

| Stage | What you can do |
| --- | --- |
| Collect | Organise lectures into notebooks. Import selectable PDF, DOCX, TXT, PPTX, Markdown or CSV files. Preview cleaned text or paste notes directly. |
| Summarize | Choose Short, Medium or Long with bullets or headings. Inspect key terms, important points and the original text. |
| Prioritise | Compare TF-IDF and adaptive summaries under the same word cap. Inspect evidence, omitted topics and score contributions. |
| Keep | Save and reopen notes. Export drafts or saved summaries to PDF, DOCX and UTF-8 TXT. |
| Practise | Answer source-based MCQs, review feedback, create flashcards and rate recall to schedule the next review. |
| Listen | Play and download MP3s of saved summaries when a compatible Windows English voice and encoder are available. |

## Screenshots

These Chrome captures use a disposable account and the [sample lectures](examples). The [full gallery](docs/SCREENSHOTS.md) includes registration, recovery, dark mode, mobile layout, flashcards and audio.

| Local sign-in | Notebook workspace |
| --- | --- |
| ![Local login with a recovery link](docs/screenshots/login.png) | ![Imported example lectures](docs/screenshots/documents.png) |
| **Standard summary** | **Same-budget adaptive comparison** |
| ![Summary, word counts and export controls](docs/screenshots/standard.png) | ![Different sentences from the same lecture under a 40-word cap](docs/screenshots/adaptive.png) |

## Start on Windows

Use a writable folder on 64-bit Windows. Install 64-bit Python 3.11–3.15 with pip and SQLite 3.35 or newer, plus Node.js 20.19+ on the 20.x line or 22.12+ with npm. The verified combination is Python 3.15.0 and Node.js 24.21.0. Allow internet access for the first dependency installation.

### One-click startup

1. Extract the entire ZIP or open the existing checkout. Double-click **[START_NUKTA.bat](START_NUKTA.bat)**.
2. Wait for **NUKTA Academic ready**. The launcher prepares Python, installs missing dependencies, builds the interface and opens the dashboard. If needed, open the printed URL yourself. The usual address is `http://127.0.0.1:8765/dashboard`. A busy port triggers a free port.
3. Keep the window open. Use **Ctrl+C** in that window to stop the server. Start the same copy next time to return to the same workspace.

### Manual startup

Run these commands in PowerShell from a **fresh project root**. The manual path uses the same launcher module to create the private configuration, validate SQLite and serve the production build. Skip virtual environment creation if it already exists.

```powershell
py -3.15 -m venv backend\.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
# Optional Windows audio
.\backend\.venv\Scripts\python.exe -m pip install -r backend\requirements-audio.txt
Push-Location frontend
npm.cmd ci
npm.cmd run build
Pop-Location
Push-Location backend
.\.venv\Scripts\python.exe -m app.academic_start --no-browser
Pop-Location
```

Open the URL printed by the server. Substitute your installed Python version for `-3.15` when necessary. If the batch launcher has selected `.venv-academic` to preserve an incompatible environment, use that name in the commands below.

## First study session

1. Create a demo account, save its private recovery code and select **I’ve saved my code**.
2. In **My Documents**, create a notebook and import [Foundations.txt](examples/Foundations.txt). Open the file to inspect the extracted lecture, select it and choose **Prepare summary**.
3. Generate a **Short** summary. Compare with the source and save it.
4. Choose **Smart Adaptive Summary**. Enter `Classification`, check **Important for my course** and set **Study minutes** to `0.2`. Generate the comparison.
5. Both columns use 40 words in this example. The adaptive column includes the missing classification definition. Open its paragraph 3 citation, then save or download the result.
6. In **Study Tools**, select the same lecture for a quiz or make a flashcard. Reopen either saved summary from **Dashboard**.

For a temporary draft, go straight to **AI Summarizer**, paste text and choose **Preview text**. Saving a summary retains a source excerpt. A quiz needs a retained notebook document.

## Architecture

The launcher serves the production frontend and API on one loopback address. The browser sends relative requests to `/api`. Both the file reader and summary engines run on the same computer as the browser.

```mermaid
flowchart TD
    Launcher["START_NUKTA.bat"] --> Server["Uvicorn and FastAPI on 127.0.0.1"]
    Browser["React and TypeScript in the browser"] <-->|"Static assets and local HTTP"| Server
    Server --> Access["Session and ownership checks"]
    Access --> Import["File extraction and text cleanup"]
    Access --> Notes["Standard and adaptive selectors"]
    Access --> Review["Quizzes and review scheduling"]
    Access --> Output["PDF, DOCX, TXT and optional MP3"]
    Access <-->|"SQLAlchemy"| Database[("Local SQLite workspace")]
```

### Study workflow

```mermaid
flowchart LR
    Upload["Import lecture"] --> Preview["Inspect source"]
    Paste["Paste notes"] --> Preview
    Preview --> Standard["Standard ranking"]
    Preview --> Adapt["Set topics and minutes"]
    Adapt --> Compare["Compare equal word budgets"]
    Standard --> Check["Check against the source"]
    Compare --> Check
    Check --> Export["Download draft"]
    Check --> History["Save to history"]
    History --> Export
    History --> Audio["Optional audio"]
    Upload --> Study["Quizzes and flashcards"]
```

## Adaptive summarization

The [standard engine](backend/app/extractive.py) ranks source sentences using term frequency, inverse document frequency and adjustments for topic frequency, title, position and length. The [long-document pipeline](backend/app/summarizer.py) merges overlapping chunks. The usual length presets control sentence count.

The [adaptive engine](backend/app/adaptive.py) asks a different question. **Which whole sentences fit a given reading time and cover important material missing from a general summary?** Its comparison uses the same word cap for both selectors.

### 1. Set the budget and measure omissions

For $m$ minutes, $p$ reserved practice minutes and $v$ words per minute, the cap is

$$
B = \max(0,\lfloor (m-p)v \rfloor).
$$

The interface uses $v=200$ and $p=0$. The baseline scans TF-IDF ranks and takes distinct sentences that fit. Each supported topic receives a gap of 0 for full coverage, 0.5 for partial coverage or 1 for omission. An unsupported topic has no evidence to select.

### 2. Compute a priority for each topic

For the available signals $A_t$ of topic $t$, the priority is a weighted average.

$$
P_t = \frac{\sum_{k \in A_t} w_k x_{t,k}}{\sum_{k \in A_t} w_k}
$$

| Signal | Default weight | Source |
| --- | ---: | --- |
| Course importance | 0.30 | Student selection |
| Coverage gap | 0.25 | Baseline compared with the source |
| Weakness | 0.30 | Student self-assessment |
| Exam importance | 0.15 | Optional API input |

Unchecked inputs are unknown and their weights drop out. A supplied zero still counts. For the missing classification definition marked important, the available weights give $(0.30 + 0.25) / 0.55 = 1$.

### 3. Select evidence within the remaining budget

The candidate pool starts with the top 300 ranks, supporting sentences and direct prerequisites. At each step the selector recomputes

$$
S_i = \frac{q_i}{L_i^{0.3}}\left(0.50P_i + 0.25R_i + 0.15D_i + 0.10C_i - 0.30J_i\right).
$$

- $P_i$ is the highest newly covered topic priority, or zero. $R_i$ is one minus the zero-based rank divided by the number of ranked sentences.
- $D_i$ marks a definition or formula. $C_i$ marks any new topic. $J_i$ is the greatest keyword Jaccard similarity to an earlier choice.
- $L_i$ counts words. Reliability $q_i$ is 1 for ordinary text and 0.65 for legacy unverified OCR lines.

The algorithm skips duplicates, unmet direct prerequisites, candidates over budget and similarity above 0.8. It takes the highest positive score, breaks ties by source order and updates coverage. It returns the selection in source order, with a 100-sentence limit. If no topic has usable evidence, it returns the baseline. Greedy selection can miss a better combination.

## Evaluation

The [existing evaluation set](evaluation/data/educational_cases.json) contains four English lessons with eight lines each, reference summaries and weighted concepts linked to source lines. All four cases from commit `7972392` were included. The older retrieval queries are unused. The repository records no separate dataset licence or independent verification of reference authorship.

The experiment sets **30 words per method** using 0.5 minutes at 60 words per minute. Each supplied priority is used as both course importance and weakness. A concept counts once if the output contains a supporting line. Weighted coverage divides the weight of covered concepts by the total supported weight. Reference F1 uses case-folded unigram multiset overlap. Each lesson contributes equally to the mean.

| Lesson | Baseline coverage | Adaptive coverage | Baseline F1 | Adaptive F1 |
| --- | ---: | ---: | ---: | ---: |
| Model evaluation | 60.00% | 78.57% | 0.3478 | 0.4681 |
| Relational databases | 48.15% | 34.57% | 0.6087 | 0.3922 |
| Descriptive statistics | 13.98% | 60.22% | 0.2667 | 0.5417 |
| Search and traversal | 50.62% | 65.43% | 0.6207 | 0.6545 |
| **Macro mean** | **43.19%** | **59.70%** | **0.4610** | **0.5141** |

Coverage improved in three lessons. In the database lesson the adaptive selection omitted the foreign-key definition. The selector had access to the evaluation priorities, and four short lessons cannot establish general effectiveness or learning gains. All 22 selected sentence instances matched the source lines, but a verbatim sentence can still lose context. See the [per-case evidence and human review checklist](docs/TEST_REPORT.md#equal-budget-experiment).

## Technology stack

Versions below were checked in the local test environment. Dependency specifications live in [Python requirements](backend/requirements.txt), [audio requirements](backend/requirements-audio.txt), [test requirements](backend/requirements-dev.txt) and the [npm lockfile](frontend/package-lock.json).

| Layer | Verified versions |
| --- | --- |
| Runtime and build | Python 3.15.0, Node.js 24.21.0, npm 11.19.0, Vite 8.4.5 |
| Interface | React 19.3.1, TypeScript 7.1.2, Lucide React 1.94.0 |
| Server and data | FastAPI 0.168.4, Uvicorn 0.58.0, SQLAlchemy 2.1.10, SQLite 3.53.4 |
| Authentication | bcrypt 5.1.0, PyJWT 2.15.1 |
| Documents and audio | PyMuPDF 1.28.2, python-docx 1.2.0, imageio-ffmpeg 0.8.2 |
| Verification | pytest 9.2.0, Playwright 1.66.1, Chrome 159.0.8154.58 |

## Directory layout

```text
START_NUKTA.bat          Windows entry point
backend/
  app/                   FastAPI routes, auth, extraction, selectors and exports
  tests/                 API, migration, algorithm and document tests
  requirements*.txt      Runtime, optional audio and test dependencies
frontend/
  public/                NUKTA artwork and logo
  src/                   React workspaces, state and styles
  e2e/                   Chrome journeys and screenshot capture
evaluation/
  data/                  Four labelled evaluation cases
  check_downloads.py     Reopen and compare real browser exports
examples/                Sample lecture and syllabus for the demo
docs/                    Report, recovery guide, viva guide and evidence
```

## Testing

Run the launcher once to prepare dependencies, then stop it. Use an installed Chrome browser and leave port 8766 free. From PowerShell in the repository root, run

```powershell
Push-Location backend
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m pytest -q -rs
.\.venv\Scripts\python.exe -m pytest -q -s tests/test_adaptive.py
Pop-Location

Push-Location frontend
npm.cmd run build
$env:NUKTA_VERIFY_AUDIO = '1'
npm.cmd run test:e2e
Remove-Item Env:NUKTA_VERIFY_AUDIO
Pop-Location
.\backend\.venv\Scripts\python.exe evaluation\check_downloads.py
```

The strict audio flag requires Windows speech and FFmpeg. On an unsupported machine omit both lines referring to `NUKTA_VERIFY_AUDIO` and record MP3 as unverified. Browser tests use a separate temporary database. Generated files stay under `frontend/test-results`.

| Local run on 28 December 2026 | Result |
| --- | --- |
| Backend suite | 48 passed, no skips. One upstream PyMuPDF deprecation warning. |
| Production frontend | TypeScript and Vite build passed. |
| Chrome | 6 passed, no skips, including a reset across two browser sessions, mobile layouts, study workflows and strict audio. |
| File verification | All 12 PDF, DOCX and TXT downloads agreed within their four sets. A downloaded MP3 decoded to 13.34 seconds of mono audio. |
| Startup and persistence | Clean setup, busy-port fallback, remembered session and fresh login after restart passed. |

The [test report](docs/TEST_REPORT.md) explains what was verified, the [requirements checklist](docs/REQUIREMENTS.md) maps evidence to the brief, and the [academic report](docs/ACADEMIC.md) covers the database, quiz algorithm and flashcard schedule.

## Accounts and recovery

**Check the workspace first.** Each copy normally has its own `backend/notes.db`. The login screen displays a short identifier derived from the database path. Match it to the launcher window. A newly extracted source package starts empty. An identical email in another database can belong to an independent account.

- **Registering** gives you a private, single-use recovery code. Store it separately from the project.
- **If you can sign in**, select **Recovery code**, confirm the current password and issue a replacement.
- **Forgot password?** requires the account email, code and a different password entered twice. A successful reset revokes the account’s sessions, consumes the code and displays a new one. Sign in again.
- **If you have lost both the password and the code**, an administrator must independently verify ownership. A local elevated Windows console can issue a temporary code valid for 15 minutes. Follow the [administrator procedure](docs/RECOVERY.md) on a trusted installation. There is no email-only reset.

Emails are trimmed and case-normalised. Passwords preserve case and spaces. Allow local cookies and keep the original private `backend/.env`. A changed `JWT_SECRET` invalidates existing signed sessions. Relative `DATABASE_PATH` values resolve from `backend`.

### Back up or reopen a workspace

Stop older copies first. The upgrade to schema 15 takes a snapshot before adding recovery storage. Keep a separate private backup and use the updated launcher for upgraded files. To make and test a backup of the default database, choose unused destination names and run

```powershell
Push-Location backend
.\.venv\Scripts\python.exe -m app.backup backup notes.db backups\before-demo.db
.\.venv\Scripts\python.exe -m app.backup restore backups\before-demo.db restored-demo.db
Pop-Location
.\START_NUKTA.bat --database "$PWD\backend\restored-demo.db"
```

The restore creates a separate file. The `--database` option selects an existing file for one run. Never open the only backup as a working database.

## Privacy and limits

- The server listens on `127.0.0.1` over local HTTP. Files, summarization and speech stay on the computer. The launcher can contact package registries when dependencies are missing. No model download, paid API key or email service is needed.
- Passwords use salted bcrypt hashes. Recovery uses a digest of a random 128-bit code. A signed HttpOnly, SameSite Strict cookie identifies a revocable session. The API verifies record ownership. These controls assume a trusted local machine.
- SQLite, backups and exports are ordinary files. Protect the Windows account and disk. Keep personal data, secrets, recovery codes and screenshots containing them out of Git.
- The extraction rules work best on English text. Scanned PDFs need external text recognition. A summary can omit a qualifying sentence. Verify important claims in the original lecture.
- Adaptive input is limited to 500,000 characters and 5,000 readable sentences. Audio is limited to 6,000 readable characters per saved summary. The audio tab stays hidden if the voice probe fails.

## Roadmap

- Evaluate on more permission-cleared lectures with independent references and blinded readability reviews.
- Measure how often a selected sentence loses a condition or prerequisite, then test improvements under the same reading budget.
- Study recall after revision with and without prioritised summaries.

## Developer

**[Ibad Kashif](https://github.com/IBADXAI)** · BS Artificial Intelligence · CUSIT Peshawar

[Project repository](https://github.com/IBADXAI/ai-notes-summarizer) · [Step-by-step Roman Urdu guide](docs/ROMAN_URDU.md)

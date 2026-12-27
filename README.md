# NUKTA Academic

A local Windows study assistant for lecture documents. The main contribution is **Smart Adaptive Summary**, an explainable algorithm that selects source sentences for a student's available reading time and topic priorities.

[Roman Urdu guide and viva practice](docs/ROMAN_URDU.md) · [Printable guide](docs/ROMAN_URDU.pdf) · [Test results and evaluation](docs/TEST_REPORT.md)

## Run on Windows

1. Extract the whole ZIP to a writable local folder. The tested setup uses Windows x64, Python 3.15 with pip, Node.js 24 with npm and Chrome. Make sure Python and npm are available on PATH.
2. Double-click **START_NUKTA.bat**. Allow a few minutes and internet access for the first installation. It creates `backend/.venv` and a private `backend/.env` when missing, installs the locked frontend packages and builds the interface. Subsequent starts reuse the installation and unchanged build.
3. Keep the command window open. Once ready, NUKTA opens **http://127.0.0.1:8765**. Select **Sign up** to create a local account or log in. Stop with **Ctrl+C** in the command window.

The same server serves React and the FastAPI endpoints under `/api`. Study sessions use local processing and SQLite. No paid API, external account or model download is required.

## Five-minute demonstration

1. **My Documents** → **New notebook**. Name it `Applied ML`, create it and open it. Choose [Foundations.txt](examples/Foundations.txt), tick the storage consent box, click **Import sources** and dismiss the status. PDF with selectable text, DOCX, PPTX, TXT, Markdown and CSV are supported up to 10 MiB per file.
2. Tick the file → **Prepare summary** → **Standard Summary** → **Short** → **Generate Summary** → **Save Summary**.
3. **Smart Adaptive Summary** → enter `0.2` study minutes and `Classification` as Topic 1. Tick **Important for my course**. Generate and compare the two 40-word selections. The adaptive draft includes the definition of classification. Click the paragraph 3 citation to verify it, then save the summary.
4. In **Study Tools**, select the lecture, consent to saving quiz results and choose **Generate MCQ quiz**. Submit the answers. Under **Flashcards**, select the lecture, click **Add cards**, then **Review due cards**. Flip a card and rate it.
5. **Audio Notes** → choose a saved summary → **Generate MP3** → play and download. This section appears only after an English Windows desktop voice and the local MP3 encoder pass a synthesis and decoding check. Keep the summary under 6,000 characters for the demo.

## Source map

| Area | Start reading here |
|---|---|
| Startup and interface | `START_NUKTA.bat`, `backend/app/academic_start.py`, `desktop.py`, `frontend/src/AcademicDashboard.tsx` |
| Document storage | `backend/app/notebooks.py` and `ingestion.py` extract text and store passages with source locations. `database.py` and `models.py` retain earlier schema definitions for database compatibility. |
| Standard summary | `extractive.py` scores sentences using a TF-IDF variant. `summarizer.py` reduces long documents in chunks, filters near duplicates and restores source order. |
| **Adaptive selection** | [adaptive.py](backend/app/adaptive.py) → `compare` and `priority`. [repair.py](backend/app/repair.py) supplies evidence and coverage labels. [Adaptive.tsx](frontend/src/Adaptive.tsx) displays the equal-budget comparison. |
| Quizzes and flashcards | `questions.py` and `quiz.py` create and grade missing-term MCQs. `cards.py` extracts terms and schedules review using a modified SM-2 rule. |
| Verified audio | `academic.py`, `speech.ps1` and `narration.py` synthesize local speech, encode MP3 and check decoded audio for silence and duration. |

## Troubleshooting and privacy

- If the browser cannot connect, start the batch file and open the URL printed after **ready**. Check [API health](http://127.0.0.1:8765/api/health). Avoid opening HTML files directly. If the port is occupied, close the previous NUKTA window or run `.\START_NUKTA.bat --port 8766` in PowerShell and use the printed address.
- If first setup fails, check `python --version` and `npm.cmd --version` and rerun the launcher with internet access. Let the launcher create the secret. A manually created `backend/.env` needs a private random `JWT_SECRET` of at least 32 characters.
- If audio is hidden, check the installed English desktop voice and local Windows PowerShell access. To retry the encoder install, run `backend\.venv\Scripts\python.exe -m pip install -r backend\requirements-audio.txt` from the project folder and restart.
- Keep `backend/notes.db`, `.env`, backups, environments and test outputs private. They are excluded from the submission. A fresh extraction has its own accounts and data. Upload the extracted **source folder** to GitHub before running it, or use Git with the supplied `.gitignore`.

# Verification and evaluation

**28 December 2026 · Windows x64 · Python 3.15.0 · Node.js 24.21.0 · Chrome 159.0.8154.58**

## Release results

**48 backend tests passed in 39.42 seconds. Six Chrome tests passed in 54.5 seconds with audio required. No tests were skipped.** PyMuPDF emitted a typing deprecation warning. The production TypeScript and Vite build passed. The four-case evaluation was replayed separately.

| Area | Observed evidence |
|---|---|
| Setup | A clean Git archive in a folder with spaces created a virtual environment, installed pinned Python packages and locked npm dependencies, generated a private local secret and built with TypeScript and Vite 8.4.5. Package caches were available. `pip check` found no broken requirements. |
| Launcher | A missing explicit database was rejected. A clean archive at `e5e05bc` ran on ports 33170, 33188 and 33202 while 8765 was busy. A new account saved a pasted summary. A remembered session survived the first restart. After logout and another restart, a fresh login reopened that note. |
| Browser | Production UI and API shared a loopback URL. Chrome registered, reloaded, logged out, rejected a wrong password, logged in with an uppercased email and a password ending in a space, and exercised recovery from an interrupted session check. The main journey recorded no page errors or outside requests. |
| Privacy | Anonymous private requests failed. Another account could not access saved summaries, documents, quizzes, flashcards, audio or exports by ID. Tests also covered expiration, invalid cookies, logout revocation, cross-origin writes, duplicate email and legacy migration. |
| Recovery | Chrome replaced a code, checked password confirmation, rejected a stale code, reset the password in a second browser context and verified sign-out. Only the new password worked. Backend tests covered simultaneous redemption, expiry, invalid email/code pairs, session revocation and data preservation. The administrator test used SQLite with simulated elevation and terminal I/O. No live administrator reset was performed. |
| Migration | Two independent version 14 database copies were initialised twice. Each made one validated snapshot. All rows in all 25 existing tables matched the originals and the new code table was empty. Personal databases stayed unchanged. |
| Documents | API tests parsed PDF, DOCX, TXT, PPTX, CSV and Markdown. Cases included two-page PDF, table order, damaged ZIP, renamed binary, locked and image-only PDF, unsupported type, oversized input, blank and empty files. Chrome imported two TXT samples and exercised the separate temporary paste path. |
| Summaries | Three length presets, two styles, one-sentence input, overlapping chunks, duplicate reduction and empty input were checked. A 260-sentence fixture formed three chunks. Browser checks covered preview, comparison, save, reopen, source highlighting and both summary modes. |
| Downloads | Four Chrome outputs were reopened in three formats each. The standard note had 3 summary lines, adaptive 5, reopened adaptive 5 and the structured paste draft 4 including headings. All 12 files agreed after whitespace and Unicode normalisation. PDF used PyMuPDF, DOCX used python-docx and TXT used UTF-8. Separate tests covered long tokens, multipage output, owner checks and private field exclusion. |
| Revision | Chrome answered all four sample MCQs correctly, reviewed a manual card and generated source cards. Backend tests covered wrong answers, replay, ownership, scheduling, lapse and restart. |
| Audio | The strict Chrome run required audio. Both summary types played. FFmpeg decoded the downloaded standard MP3 at 24 kHz mono, 64 kb/s, duration 13.34 s and peak −2.3 dB. Tests also hid the tab when speech failed or no voice was available. |
| Layout | Chrome checked navigation at 375 × 812, authentication at 360 × 800 and desktop captures at 1280 × 720 and 1280 × 1024. A separate axe-core 4.14.1 scan found no violations in 17 page and theme checks. The scan covered the three authentication pages, code display, dashboard and workspace tabs. It was a spot check. [See the screenshots](SCREENSHOTS.md). |

The two restarts and final Chrome suite ran with pip index access disabled and npm in offline mode. The browser was restricted to loopback. This tests local operation with installed dependencies. A completely uncached installation, other operating systems, other browsers, a physical network disconnection and opening in desktop Microsoft Word were not tested. Browser automation used `--no-browser` and followed the ready URL. A separate test intercepted the operating system browser call to verify its destination.

## Login diagnosis

A previous checkout and an extracted submission each contained a separate registration for the same address. The databases passed integrity checks and had valid bcrypt record formats. Salts make hash comparison unsuitable for proving whether the passwords are different. No personal password was obtained or tried.

Before the fix, a controlled two-database test returned HTTP 200 for the intended password in one workspace and 401 for that same input in the other, where a different password was deliberately registered. With both apps on one host, copying the second cookie over the first caused a 401 on the first session. This reproduced two distinct failure modes. The evidence cannot establish which caused the reported personal rejection.

The launcher now prints the resolved path and a matching login-screen code. `--database` opens an existing workspace explicitly. It rejects missing files. New cookie names depend on the database path. Previously signed cookies still need a valid signature and live session. The client checks the session after login and ignores outdated background responses. The normal password check remains mandatory. Controlled returning users passed. Personal sign-in remains for the owner to verify locally. Existing users can enrol with their current password or follow the [administrator-assisted recovery procedure](RECOVERY.md).

## Evaluation source

We used the four pre-existing [educational evaluation documents](../evaluation/data/educational_cases.json), introduced in commit `7972392`. The file still has Git blob ID `14cc50efd0682891b4f389ec3580abbc5dc4188e`. This is the complete set of four English lessons and 32 lines. There was no sampling, model training or removal of weak results.

- `title` identifies the case. `lines` is the ordered input. `reference` is the stored comparison summary. The references were not generated for this run. Independent human authorship has not been established.
- Each `concepts` entry contains a topic, one-based support lines and a supplied priority. `queries` belongs to an older retrieval experiment and is unused here.
- No separate dataset licence is recorded for these project examples. No third-party licence or fresh permission for redistribution is claimed. The edition uses the existing educational-document option in the brief.
- [Previous evaluation evidence](VERIFICATION_2026-12-27.md) is retained. The older 300-record research benchmark and five stored predictions remain in Git history at `c193c02`. No results for those papers are presented as a new run or included in these four-case means.

## Equal-budget experiment

We set reading speed to 60 words/minute and time to 0.5 minutes for a **30-word maximum per method**. The baseline uses the standard TF-IDF ranking inside the comparison. The everyday length presets use a different size rule. The experiment supplies each concept weight as both course importance and weakness. Whole sentences may leave spare words.

Weighted coverage divides the weight of supported concepts hit by the total supported weight. Any one annotated supporting line counts once for that concept. Unsupported topics are excluded. Reference unigram F1 equals twice the multiset overlap divided by the total number of tokens across output and reference. We case-fold and use word tokens without stemming. Means give each lesson equal weight.

| Lesson | Words B / A | Baseline lines | Adaptive lines | Coverage B / A | Reference F1 B / A |
|---|---|---|---|---|---|
| Model evaluation | 29 / 30 | 1, 6, 7 | 4, 6, 7 | 60.00% / 78.57% | 0.3478 / 0.4681 |
| Relational databases | 25 / 30 | 3, 8 | 1, 5, 8 | 48.15% / 34.57% | 0.6087 / 0.3922 |
| Descriptive statistics | 24 / 27 | 3, 4 | 5, 6, 8 | 13.98% / 60.22% | 0.2667 / 0.5417 |
| Search and traversal | 30 / 27 | 1, 5, 8 | 3, 5, 7 | 50.62% / 65.43% | 0.6207 / 0.6545 |
| **Mean** | **27 / 28.5** | | | **43.19% / 59.70%** | **0.4610 / 0.5141** |

B means baseline and A means adaptive. All 22 returned sentence instances matched their cited source lines. This confirms extraction fidelity. A quotation can still omit context. The adaptive selector benefits from knowing the evaluation weights. Its weighted coverage improved in three cases and fell in the database lesson, where it dropped the foreign-key definition. There is no basis here for a general claim about grades, factual accuracy or learning gains.

### Checklist for a future human review

Use the source, reference and anonymised pair of summaries. Record pass, partial or fail with a source line and reason for each question. No human scores have been collected.

| Criterion | Review question |
|---|---|
| Factual consistency | Do names, values, negations and necessary conditions still agree with the source? |
| Coverage | Does the summary include the concepts needed to explain the reference? |
| Readability | Can the sentences be read in order without missing antecedents or unexplained transitions? |
| Conciseness | Does every sentence add information within the limit? |

## Repeat on Windows

Run the launcher once and close it. From the repository root use PowerShell with Chrome installed and port 8766 free.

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

The strict browser run requires an English Windows desktop voice and the optional encoder. Omit the environment variable on unsupported machines and record audio as unverified. Test databases are separate from personal records. Generated downloads and screenshots stay in the ignored `frontend/test-results` folder.

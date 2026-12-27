# NUKTA Academic | Verification and evaluation

Windows x64 · Python 3.15.0 · Node.js 24.21.0 · Chrome · 27 December 2026

## Release checks

**38 Python tests and 2 Chrome tests passed.** No tests were skipped on this PC. The tests use isolated databases. PyMuPDF emitted one Python typing deprecation warning.

| Check | Observed result |
|---|---|
| Startup | The Windows launcher served the interface and API from the same address. Chrome ran on port 8766 with a temporary database and verified sign-up, reload, sign-out and login. |
| Navigation | Chrome checked Dashboard, My Documents, AI Summarizer, Study Tools and Audio Notes. Without audio support, only the first four tabs appeared. |
| Upload | Tested TXT, PDF, DOCX, PPTX slide order, Markdown and CSV extraction. Checked malformed or oversized files, unsupported formats, duplicate text, user isolation and deletion. |
| Summaries | Generated and saved both modes. Verified that the 40-word adaptive selection included the definition of classification omitted by the equal-budget baseline. Reopened the adaptive summary. Checked different lengths and styles, chunk merging, priorities, repeatability, prerequisites, citations and reading limits. |
| Quiz and cards | Correct choices produced a full score. API tests checked incorrect answers, replay rejection and history. Chrome generated cards from the lecture, created a manual card, flipped and rated it. Tests checked review intervals after restart. |
| MP3 | Windows speech and the local encoder produced playable audio from both summary types. Chrome played, paused and downloaded the standard summary. FFmpeg decoded that download as 13.34 s, 24 kHz mono, 64 kb/s, peak −2.3 dB. Each generation checks for nonzero samples and a duration difference no greater than 0.1 s from the source WAV. |
| Failure handling | Tested a simulated session failure followed by retry, a failing speech renderer and a missing voice list. Audio Notes stayed hidden when unavailable. The main browser journey attempted no external requests. |

## What the adaptive comparison measures

The standard summarizer uses length presets. The **baseline inside Smart Adaptive Summary** uses the same word limit as the adaptive draft for a controlled comparison. Both select source sentences.

1. Start with a TF-IDF ranking. Check each topic's supporting sentence against the baseline. A full match gives a gap of 0, partial coverage 0.5 and omission 1.
2. Compute a weighted mean over available signals only. Default weights are course importance 0.30, gap 0.25, weakness 0.30 and exam signal 0.15. The academic interface leaves the exam signal unset. It sends 1 for a checked box and leaves unchecked signals unknown.
3. Greedily choose eligible sentences within the budget. The gain gives 0.50 to the highest uncovered topic priority, 0.25 to rank relevance, 0.15 to a definition or formula, and 0.10 to new coverage. It subtracts 0.30 times maximum keyword Jaccard similarity to prior selections. Divide by sentence word count raised to 0.3. Unverified legacy OCR lines have a 0.65 multiplier. Return selected sentences in source order. When no topic has usable evidence, return the baseline.

The existing [four annotated cases](../evaluation/data/educational_cases.json) use **30 words maximum** per method. The test gives the algorithm each annotated concept's weight as both course importance and weakness. Weighted coverage is the fraction of total supported concept weight represented by selected evidence lines.

| Case | Baseline words | Adaptive words | Baseline coverage | Adaptive coverage |
|---|---:|---:|---:|---:|
| Model evaluation | 29 | 30 | 60.0% | 78.6% |
| Relational databases | 25 | 30 | 48.1% | 34.6% |
| Descriptive statistics | 24 | 27 | 14.0% | 60.2% |
| Search and traversal | 30 | 27 | 50.6% | 65.4% |

Adaptive selection covered more priority weight in three examples and less in one. The small fixture supplies priorities to the algorithm and uses those priorities for scoring. This measures fit to supplied preferences. It cannot establish general accuracy or learning gains. Wording changes can defeat lexical search, and extracted sentences can lose context.

## Repeat on Windows

Run the launcher once, then stop it. From PowerShell at the project root, with Chrome and an English Windows desktop voice installed, run the following commands.

~~~powershell
Push-Location backend
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m pytest -q -rs
.\.venv\Scripts\python.exe -m pytest -q -s tests/test_adaptive.py
Pop-Location
Push-Location frontend
$env:NUKTA_VERIFY_AUDIO = '1'
npm.cmd run test:e2e
Pop-Location
~~~

The strict browser run requires audio. If speech support is missing, the regular app still provides the other study tools. Browser screenshots and the sample download go to the ignored `frontend/test-results` directory.

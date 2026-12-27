# Nukta · project status

## Academic v1.0 · 27 December 2026

- [x] Preserve main and the advanced-preserved-2026 branch. Work on nukta-academic-v1.
- [x] Reduce the interface to six sections, with Audio Notes gated on tested local prerequisites.
- [x] Start the production workspace through START_NUKTA.bat and verify the student journey.
- [x] Document the academic scope, installation, evaluation and oral defence.

Use the [academic SRS](ACADEMIC_SRS.md) and [test report](FINAL_TEST_REPORT.md). The wider product backlog below is historical context.

## December 2026 academic submission

The original product scope below is the development backlog. The university release uses the verified offline feature set documented in [the developer guide](DEVELOPER_GUIDE.md#academic-edition).

- [x] Freeze academic navigation and defer experimental capabilities.
- [x] Preserve word boundaries on new imports, link new Ask saves to their notebook and disable access logs in supported launch commands.
- [x] Run backend and evaluation checks, TypeScript, Vite and the Chrome workflow.
- [x] Prepare setup, user, developer, offline, demo and technical defence guides.
- [x] Rehearse installation, production build and the student workflow from a fresh source archive.

25 December 2026 · local development only. Start with the [audit](AUDIT.md), [specification](SRS.md) and [traceability matrix](REQUIREMENTS_TRACEABILITY.md). Use the linked prompts to resume. A status covers the complete requirement. A tested subset does not imply a phase is finished.

|Requirement|Phase and scope|Status|Evidence or next gap|
|---|---|---|---|
|FR-001|[00 · Audit and requirements](codex-prompts/phase-00.md)|Tested|See AUDIT.md for baseline and open risks|
|FR-002|[01 · Identity and navigation](codex-prompts/phase-01.md)|Tested|Retained original Nukta identity and desk. Home, Library, pipeline and Settings verified. Add new tabs only alongside working features.|
|FR-003|[02 · Persistence and jobs](codex-prompts/phase-02.md)|In progress|Version 1, recovery, API paging and summary worker tested. Add domain tables with their consumers. Summary library UI still loads all records.|
|FR-004|[03 · Private notebooks](codex-prompts/phase-03.md)|In progress|Notebook management, private sources, import, organization, search, preview, printed English OCR correction and combined summaries tested. WAV needs local whisper.cpp. No numeric OCR confidence or handwriting model.|
|FR-005|[04 · Ask Nukta](codex-prompts/phase-04.md)|In progress|Selected-source hybrid lexical retrieval, citation streaming, highlighting, history, follow-ups and abstention tested. Sparse term vectors only. Optional model reranking tested with mock selection.|
|FR-006|[05 · Summary repair](codex-prompts/phase-05.md)|In progress|Quick and multi-source coverage, six additional study modes, evidence, manual/automatic repair, original version and annotations tested. Saved coverage links and richer comparison tables remain open.|
|FR-007|[06 · Adaptive selection](codex-prompts/phase-06.md)|Tested|Experimental selector with observed gap, editable signals, equal budgets and local feedback log. Automatic history integration belongs to phases 07–08. No superiority claim.|
|FR-008|[07 · Exam intelligence](codex-prompts/phase-07.md)|Tested|Private setup, syllabus, summary comparison, historical counts, classifications and explicit whole marks, schedule, countdown, cited practice, graded mock and measured weakness. Matching uses explicit terms.|
|FR-009|[08 · Learning and assessments](codex-prompts/phase-08.md)|Tested|Verified resumable timed and untimed quizzes, feedback, adaptive targeting, minimum evidence, history and reset. Scenario and numeric recall require explicit evidence. Flashcard ratings tracked separately in FR-010.|
|FR-010|[09 · Spaced repetition](codex-prompts/phase-09.md)|Tested|Session cards preserved. Daily cards support sources, summaries, terms, errors, weak topics, manual input, review, ratings, keyboard, swipe, edit and erasure.|
|FR-011|[10 · Practice viva](codex-prompts/phase-10.md)|In progress|Inert source files, practice modes, difficulty, term rubrics, timing, follow-ups, disputes and reports tested. Six authored feedback styles. Multilingual model quality and semantic scoring remain unevaluated.|
|FR-012|[11 · Audio Studio](codex-prompts/phase-11.md)|In progress|Eight extractive script modes, two local English voices, chapter MP3s, seek, position, waveform, library, transcript export and cancellation tested. No Urdu voice installed. Long-form quality and pronunciation review pending.|
|FR-013|[12 · Voice dialogue](codex-prompts/phase-12.md)|Tested|Ask and Viva use local English dictation and speech, explicit capture, VAD, editable transcripts, optional WAV download and deletion. Synthetic input only. No physical microphone test.|
|FR-014|[13 · Content Studio](codex-prompts/phase-13.md)|Tested|Fourteen materials plus linked Audio Studio, saved versions, citations, notes, native CSV charts, seven exports and sample print layout. See CONTENT_STUDIO.md for scope.|
|FR-015|[14 · Knowledge maps](codex-prompts/phase-14.md)|Tested|Private notebook diagrams, connections, projected rotation, accessible outline, evidence, decisions, graded recall and SVG export. Bounded English phrase rules.|
|FR-016|[15 · Knowledge Exchange](codex-prompts/phase-15.md)|Tested|One approved item per manual pack, consent, duplicate and conflict checks, separate imports, group filters, feedback, local teacher review and local withdrawal. Heuristic screening requires human review. No external service.|
|FR-017|[16 · Learning Insights](codex-prompts/phase-16.md)|Tested|Subject and date filters, comparisons, activity chart, topic evidence, review dates, estimates, saved syllabus, opt-in playback and local reports. Legacy session counts and listening times stay unknown.|
|FR-018|[17 · Research evaluation](codex-prompts/phase-17.md)|In progress|Five exact replays, four labeled lectures, equal-budget comparison, 24 retrieval checks and UI tested. Live Qwen run blocked by low free memory. No human outcome study. See EVALUATION_REPORT.md.|
|FR-019|[18 · How Nukta Works](codex-prompts/phase-18.md)|Tested|Fourteen steps with explicit inputs, outputs, algorithms, limitations, two budgets and two simulated histories. See PIPELINE_DEMO.md.|
|FR-020|[19 · Motion and visual QA](codex-prompts/phase-19.md)|Tested|Review across 38 states, both themes and seven widths. Finite animations, idle and reduced-motion checks. See TEST_PLAN.md.|
|FR-021|[20 · Security and privacy](codex-prompts/phase-20.md)|Tested|Revision 14 and owner controls tested with disposable records, sessions, local withdrawals, backup and ZIP inspection. Independent review and encrypted storage remain open.|
|FR-022|[21 · Windows packaging](codex-prompts/phase-21.md)|In progress|Tk launcher, local server, backup controls, edition matrix, fresh offline user install, Chrome, shutdown and same-drive relocation tested. Real second volume, clean OS and complete uninstall remain open.|
|FR-023|[22 · Regression and performance](codex-prompts/phase-22.md)|In progress|Existing backend, evaluation and browser coverage. Full journey pending.|
|FR-024|[23 · Delivery and viva](codex-prompts/phase-23.md)|In progress|Existing startup README and prior verification. No release package.|

|Requirement|Cross-cutting obligation|Status|
|---|---|---|
|NFR-001|Preserve private data and working contracts through versioned upgrades and verified recovery.|In progress|
|NFR-002|Keep processing local and free of paid services, external telemetry and model pulls.|In progress|
|NFR-003|Require a current owner on every private operation and informed consent for retained material.|In progress|
|NFR-004|Remain useful on the CPU without a model. Bound memory, CPU, concurrency, text sizes and time.|In progress|
|NFR-005|Support keyboard, responsive themes, motion reduction and comprehensible errors.|In progress|
|NFR-006|Tie educational claims to verifiable evidence, identify uncertainty and preserve versions.|In progress|
|NFR-007|Reproduce research and distinguish evidence from speculation.|In progress|
|NFR-008|Ship only redistributable, verified components with notices and no private files.|Not started|
|NFR-009|Recover interrupted tasks safely with explicit states, no accidental replay and bounded retention.|Not started|
|NFR-010|Limit optional installations to informed choices.|Not started|

Status vocabulary is Not started, In progress, Implemented, Tested, Blocked and Deferred. Keep new features hidden until their main path and error states work. Do not install models automatically.

## Verification log

- 21 · desktop.py, launcher.py, editions.py, desktop scripts, tests and WINDOWS_DESKTOP.md. 3 backend desktop tests, offline installation from prepared wheels, pip check and installed Chrome sample passed. Fresh folders on C only. Automatic approval review blocked removing the temporary test installation. File inventory verified separate storage. No new runtime package.

- 20 · privacy.py, limits.py, auth, database, Settings, Privacy, tests and SECURITY_AND_PRIVACY.md. 115 backend, 10 evaluation, 3 targeted Chrome tests, TypeScript, build, visual checks at 7 widths and two migration passes. Fixed test assumptions about the card response, cookie path and counted streamed request. Tested local controls only.

- 19 · Dashboard, feedback, motion CSS, queue visibility, notebook labels, motion tests and visual configuration. 38 states across 532 viewport captures. Fixed desktop notebook and mobile tab accessible names plus dialog backdrop motion. Passed 8 initial targeted Chrome tests and 2 on rerun including motion, production build and accessibility checks on the affected tabs. Visual review used contact sheets. No new package.

- 18 · demonstration.py, extractive helpers, Engine and Walkthrough, API, browser tests and PIPELINE_DEMO.md. Passed 112 backend, 10 evaluation, build and 8 targeted Chrome tests. Verified no writes, model calls or personal inputs in this example. Inspected desktop and phone views including selected-step scrolling.

- 17 · 111 backend, 10 evaluation and 33 Chrome tests passed with the production build. The first full run passed 32 and hit one ambiguous Model evaluation label. Scoped the test to the heading and reran the suite. Reviewed the comparison and paraphrase miss in desktop and phone captures. The installed GGUF passed metadata checks but just 1,447 MiB was available against the 6,144 MiB budget. No LLM results. All original benchmark data preserved.

- 16 · 111 backend, 5 evaluation and 32 Chrome tests passed with TypeScript and production build. Rehearsed revision 13 twice on a disposable snapshot. Replaced an ES2023-only array call after type checking. Inspected weekly desktop and monthly phone charts. Centered the chosen day and corrected singular labels. Real player progression counted during explicit opt-in and seeking did not increase recorded time. Report download, subject scope and clearing evidence passed.

- 15 · 108 backend, 5 evaluation and 31 Chrome tests passed including the production build. Verified the revision 12 upgrade twice on the disposable intake copy and inspected desktop approval and dark mobile import. Tested exact bytes, malformed packs, two owners, feedback, role removal and local withdrawal. Added local text comparison and reran all 12 exchange backend cases and the browser suite. No physical cross-device test.

- 14 · 96 backend, 5 evaluation and 30 browser passes including the production build. Upgraded the disposable snapshot twice to revision 11. Tested inferred links, directions, low evidence, moved and deleted sources and two owners. Initial axe failure flagged label and accessible name mismatches. Corrected them, centered the selected mobile concept and regrouped the zoom buttons. Reviewed Chrome desktop and dark mobile captures. SVG parsed with and without passages.

- 13 · 93 backend, 5 evaluation and 29 Playwright passes with type check and production build. Revision 10 rehearsed twice against the isolated backup. Reopened each format, checked sample page bounds, inspected LibreOffice and browser output. Fixed chart baseline, revised mobile tab positioning and corrected the material selector in a browser test after a timeout. No external requests in the studio flow.

- 12 · 85 backend, 5 evaluation and 28 Playwright passes with type check and production build. Verified real Windows synthesis and dictation with a generated phrase. Fixed the end-of-stream recognition error and the network assertion for same-origin browser blobs. Reviewed the recording screen. Synthetic stream, permission denial and interruption passed. No physical microphone was accessed.

- 11 · 83 backend, 5 evaluation and 26 Playwright passes with type check and production build. Revision 9 upgraded twice against a disposable snapshot. A speed-control test selector failed first. After adjusting it, actual chapter seek rounding left the previous button disabled. Fixed with 10 ms playhead tolerance. Reviewed desktop studio, desktop player and dark phone results. Windows speech and FFmpeg generated and decoded complete and individual MP3s. Explicit cancellation prevented storage in a controlled renderer test.

- 10 · 78 backend, 5 evaluation and 25 browser passes with type check and production build. Verified revision 8 twice on the intake copy. Reviewed the desktop Urdu feedback and the dark mobile report. Checked a harmless sentinel file was never created by an uploaded Python example. No language model evaluation.

- 09 · 74 backend, 5 evaluation and 24 browser passes with type check and production build. Verified revision 7 twice against the isolated intake backup. Reviewed daily cards in desktop and phone captures. Initial browser edit test timed out on the prefilled label. Targeted the accessible textbox and passed the rerun and full suite. Synthetic touch through Chrome, no physical device test.

- 08 · 69 backend, 5 evaluation and 23 Playwright passes including TypeScript and production build. Reviewed desktop timed mode and dark phone results. Two targeted browser checks initially matched collapsed history. Scoped them to visible results and table cells before full rerun. Verified the revision 6 migration twice on an isolated backup. pip check and npm ls passed.

- 07 · 60 backend, 5 evaluation and 22 Playwright passes with type check and build. Reviewed desktop and dark phone captures, widened file role controls and added a scrolling cue. Reran the targeted three backend cases and exam browser flow after refinements. Verified revision 5 twice on a disposable backup including legacy fields and foreign keys.

- 06 · 57 backend, 5 evaluation and 21 Playwright tests passed with TypeScript and production build. Inspected the actual side-by-side drafts. Excluded heading-only lines and added a decimal budget and prerequisite test. Profiles use synthetic contrasting weaknesses, not student study outcomes.

- 05 · All 53 backend tests passed. Targeted repair browser flow passed. Full run initially had 19 passes and one ambiguous details selector in history. After specifying the filename, all 20 Playwright tests passed with type check and build. Inspected real repair table. Verified every original column on a disposable upgraded database.

- 04 · 45 backend and 5 evaluation tests passed. First browser check found ambiguous citation text in saved and active views. Targeted the visible citation button, then 19 Playwright tests passed with the production build. Inspected the chat in light desktop and dark mobile views. Migration rehearsal passed twice on a disposable intake snapshot.

- 03 · Backend 41 passed, installed packages consistent. Checked migration from version 1 and a disposable intake snapshot. The first Chrome run had 17 passes and one failure because Escape clears a focused search first. Verified both Escape steps in a targeted rerun, reviewed desktop and dark mobile captures, then passed all 18 with type check and production build. Real English Windows OCR read a rendered synthetic lecture. No WAV engine available for a real transcription.

- 02 · Backend 37 passed, evaluation 5 passed, type check and build passed, 17 Playwright tests passed. Inspected the queue at phone width. Upgraded a disposable snapshot twice and compared every legacy field without logging private values. Tested restored login and PDF, failed migration rollback, job interruption, stale results, two owners and cleanup. Live Ollama memory use remains unmeasured.

- 01 · TypeScript and production build passed. 16 Playwright tests passed including axe, keyboard, saved snippet opt-out and settings persistence. Captured both themes across all seven Settings widths. Inspected phone, tablet and desktop captures, adjusted panel padding and reran all 16 successfully. Chrome viewport simulation only.

- 00 · On baseline 871c0bd, backend 31 passed, evaluation 5 passed, Chrome 15 passed, type check and production build passed. See [audit](AUDIT.md). [Next session](NEXT_SESSION_HANDOFF.md).

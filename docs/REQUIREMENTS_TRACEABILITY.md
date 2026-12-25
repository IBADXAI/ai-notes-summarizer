# Requirements traceability

FR-007 maps to adaptive.py, Adaptive.tsx, test_adaptive.py and adaptive.spec.ts. Verify distinct choices for the same two definitions when weakness is reversed, decimal minute rounding, budget exhaustion, absent versus zero signals, prerequisite handling and downloaded run settings.

FR-006 maps to repair.py, Repair.tsx, test_repair.py and repair.spec.ts. The deterministic fixture covers all five states, missing evidence, exact-fit and too-small budgets. The browser flow checks individual and automatic restoration, source highlighting and a saved original with private notes.

FR-005, UC2 and NFR-006 map to retrieval.py, chat.py, test_chat.py and ask.spec.ts. Inspect quoted substrings in the reader, source selection on follow-ups, malicious input, no-hit behavior, second account denial and invalidation on source changes. Live model ranking is distinct from the mocked ID check.

FR-004 and UC2 source selection map to test_notebooks.py and notebooks.spec.ts. Windows OCR is tested using an in-memory rendered lecture. WAV checks cover the missing-engine path. Numeric confidence and handwriting quality remain unverified.

FR-003, NFR-001 and NFR-009 are exercised by backend/tests/test_storage_jobs.py and frontend/e2e/queue.spec.ts, with the original legacy case in test_history.py. The intake comparison used a disposable SQLite snapshot.

Each phase annex contains the detailed subcases. Tests in this table are acceptance targets. Actual evidence is in [project status](PROJECT_STATUS.md) and [baseline](AUDIT.md).

|ID|Starting code and test surfaces|Required verification|
|---|---|---|
|[FR-001](codex-prompts/phase-00.md)|README.md, docs/verification.md, evaluation/, backend/tests/, frontend/e2e/|Reconcile recorded scores and counts, run all suites and verify 24 standalone prompts and links.|
|[FR-002](codex-prompts/phase-01.md)|frontend/src/{Brand,StudyScene,AuthPage,Dashboard}.tsx, styles.css, scene.css, workspace.css, backend/app/exports.py|See preferences.spec.ts, scene.spec.ts, study.spec.ts and accessibility.spec.ts. Inspect actual captures at seven widths, keyboard-only open/turn/close, theme reload, reduced motion, axe and export round trips.|
|[FR-003](codex-prompts/phase-02.md)|backend/app/{database,models,main,auth,config,summaries,summarizer}.py, frontend/src/{api.ts,SummaryWorkspace.tsx}|Migrate a disposable legacy DB twice, log in, compare timestamps and exports, restore, interrupt, retry and deny a second account.|
|[FR-004](codex-prompts/phase-03.md)|backend/app/documents.py, backend/tests/test_documents.py, frontend/src/{Dashboard,DocumentWorkspace}.tsx, useTextPreview.ts|Drop multiple formats and sample, locate page/slide/paragraph/time, reject unreadable files and duplicates, verify move, archive and deletion across accounts.|
|[FR-005](codex-prompts/phase-04.md)|backend/app/{documents,extractive,ollama}.py, frontend/src/{Dashboard.tsx,api.ts}|Check exact locator and quote on annotated multi-source questions, deletion, irrelevant query, malicious instructions, no-model fallback and owner separation.|
|[FR-006](codex-prompts/phase-05.md)|backend/app/{summarizer,extractive,schemas,summaries}.py, frontend/src/{SummaryView,SummaryWorkspace,SavedHistory}.tsx|Exercise all five concept states and exact-fit and insufficient budgets, reopen original and verify every restored quote.|
|[FR-007](codex-prompts/phase-06.md)|backend/app/{extractive,summarizer}.py, evaluation/evaluate_summaries.py, frontend/src/SummaryWorkspace.tsx|Test absent vs zero signals, all unavailable, extreme weights, deterministic ties, zero budget, prerequisites and two contrasting learner profiles.|
|[FR-008](codex-prompts/phase-07.md)|[Exam Intelligence](EXAM_INTELLIGENCE.md), backend/app/exam.py, frontend/src/Exam.tsx|test_exam.py, exam.spec.ts cover hand counts, missing marks, unseen topics, durations, isolation and saved setup. Graded evidence follows with FR-009.|
|[FR-009](codex-prompts/phase-08.md)|[Learning profile](LEARNING_PROFILE.md), backend/app/{learning,questions,quiz,exam}.py, frontend/src/Learning.tsx|test_quiz.py, learning.spec.ts check answer keys, limited evidence, feedback modes, expiry, reassessment and deletion. Flashcard evidence follows in FR-010.|
|[FR-010](codex-prompts/phase-09.md)|[Spaced repetition](SPACED_REPETITION.md), frontend/src/{Flashcards,Cards}.tsx, backend/app/cards.py|test_cards.py and cards.spec.ts cover ratings, lapse, restart, due boundary, isolation, erasure, shuffle, keyboard and touch.|
|[FR-011](codex-prompts/phase-10.md)|[Viva rubric](PRACTICE_VIVA.md), backend/app/{ingestion,viva}.py, frontend/src/Viva.tsx|test_viva.py and viva.spec.ts cover complete, incomplete, disputed and strict scoring, inert code and session erasure. Language templates only.|
|[FR-012](codex-prompts/phase-11.md)|[Audio Studio](AUDIO_STUDIO.md), backend/app/{audio,audio_script,narration}.py, speech.ps1, frontend/src/{Studio,AudioPlayer}.tsx|test_audio.py and audio.spec.ts verify full and chapter decoding, timing, two voices, seeking, privacy, explicit cancellation and missing voice handling.|
|[FR-013](codex-prompts/phase-12.md)|[Voice dialogue](VOICE_DIALOGUE.md), backend/app/{voice.py,recognize.ps1,speech.ps1}, frontend/src/{Voice,Ask,Viva}.tsx|test_voice.py and voice.spec.ts exercise permission denial, synthetic input, cancellation, empty storage, speech interruption, unavailable recognition and the text path.|
|[FR-014](codex-prompts/phase-13.md)|backend/app/{content,publishing}.py, frontend/src/Content.tsx, backend/tests/test_content.py, frontend/e2e/content.spec.ts|[Content Studio](CONTENT_STUDIO.md) covers versions, citations, safe CSV, native charts, export readback and LibreOffice render checks.|
|[FR-015](codex-prompts/phase-14.md)|backend/app/maps.py, frontend/src/{Maps,ConceptGraph}.tsx, backend/tests/test_maps.py, frontend/e2e/maps.spec.ts|[Knowledge Maps](KNOWLEDGE_MAPS.md) covers source and inference labels, keyboard selection, review, SVG export, owner boundaries and deletion.|
|[FR-016](codex-prompts/phase-15.md)|backend/app/{exchange,teacher}.py, frontend/src/Exchange.tsx, backend/tests/test_exchange.py, frontend/e2e/exchange.spec.ts|[Manual packs](KNOWLEDGE_EXCHANGE.md) cover exact bytes, consent, private comparisons, malformed packs, teacher permissions and installation-local withdrawal.|
|[FR-017](codex-prompts/phase-16.md)|backend/app/insights.py, frontend/src/{Insights,InsightCharts,AudioPlayer}.tsx, backend/tests/test_insights.py, frontend/e2e/{insights,audio}.spec.ts|[Learning Insights](LEARNING_INSIGHTS.md) covers subject and date scopes, estimates, missing data, owner isolation, reset, playback timing, reports and interactive charts.|
|[FR-018](codex-prompts/phase-17.md)|evaluation/{compare_learning.py,test_learning.py,data/}, frontend/src/{Engine,Research}.tsx, frontend/e2e/research.spec.ts|[Results](EVALUATION_REPORT.md) include replay, labeled selection and retrieval errors, memory gate and human study limits.|
|[FR-019](codex-prompts/phase-18.md)|backend/app/{demonstration,extractive}.py, frontend/src/{Engine,Walkthrough}.tsx, backend/tests/test_demonstration.py, frontend/e2e/walkthrough.spec.ts|[Guided example](PIPELINE_DEMO.md) checks the teaching stages against actual functions, without model access or stored personal activity.|
|[FR-020](codex-prompts/phase-19.md)|frontend/src/{styles,scene,workspace,reading,audio}.css, JobQueue, Dashboard, frontend/visual, e2e/motion.spec.ts|[Seven-width review](TEST_PLAN.md#motion-and-layout-review), two themes, axe, keyboard, pause and idle checks.|
|[FR-021](codex-prompts/phase-20.md)|backend/app/{auth,config,main,documents,exports,database}.py, frontend/src/api.ts, backend/tests/|Test revoked and expired sessions, two owners for every resource, malformed inputs, offline traffic, export inspection and restored logins.|
|[FR-022](codex-prompts/phase-21.md)|README.md, frontend/{package.json,vite.config.ts}, backend/app/{main,database,config}.py|Test clean Windows install, drive change, offline restart, port conflicts, shutdown, uninstall preservation and entitlement matrix.|
|[FR-023](codex-prompts/phase-22.md)|backend/tests/, evaluation/test_evaluation.py, frontend/{e2e/,playwright.config.ts,package.json}|Run all 23 journey steps, type check, build, pytest, Playwright, consistency and configured lint checks, classify every failure and skip.|
|[FR-024](codex-prompts/phase-23.md)|README.md, docs/, backend/requirements.txt, frontend/package-lock.json|Reinstall from an inspected allowlisted package, run demo offline and reconcile every count, risk, notice and handoff.|
|NFR-001|02, 20 · database.py|Migrate a disposable copy twice and reopen original account and note with unchanged identity, content and dates.|
|NFR-002|All · ollama.py, vite.config.ts|Exercise auth, upload, generation, export and study with outbound requests monitored and Ollama disabled. Reject remote model aliases.|
|NFR-003|02–16, 20 · auth.py|Exercise two accounts plus a guest on every new endpoint. Inspect sharing bytes and deletion cascades.|
|NFR-004|02, 11, 12, 22 · config.py|Record timings and working set on target hardware. Stress a large input, cancel a job and verify capacity recovers.|
|NFR-005|01, 19, 22 · e2e/|Run axe and keyboard journeys, inspect both themes and seven widths. Include assistive technology review before release.|
|NFR-006|04–15 · extractive.py|Inspect quoted spans against source IDs, remove evidence and confirm abstention. No fabricated scores.|
|NFR-007|06, 17 · evaluation/|Record versioned inputs, budgets, actual engines, outputs, latency and sample counts. Separate human protocols.|
|NFR-008|00, 21, 23 · release archive|Inventory final artifacts, inspect archive and test an offline clean install with no preexisting account or weights.|
|NFR-009|02, 11, 22 · jobs|Interrupt during processing, restart, retry once, cancel and purge while checking other owners.|
|NFR-010|02, 21 · local model settings|Show installed state, verified license, download bytes, disk use, memory and device fit before explicit consent. Exercise refusal without a request.|

## Baseline regression mapping

- UC1 → FR-002/004/006/010/014. Run test_api, test_documents, test_summarizer, test_history and all original browser specs.
- UC2 → FR-003–005 and NFR-003/006. Require source selection and negative ownership tests.
- UC3 → FR-006–011 and FR-017. Require annotated concept and learning history fixtures.
- UC4 → FR-012/013. Require decoded media, permission, cancellation and fallback tests.
- UC5 → FR-016/021. Require byte-level export inspection and revocation cases.
- UC6 → FR-003/021/022. Require upgrade and restore using disposable copies.

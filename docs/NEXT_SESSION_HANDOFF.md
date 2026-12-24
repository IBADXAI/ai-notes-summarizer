# Session handoff

Read [status](PROJECT_STATUS.md), [audit](AUDIT.md), [requirements](SRS.md) and the applicable [phase prompt](IMPLEMENTATION_PLAN.md). The intake revision is 871c0bd. Use git diff --stat 871c0bd..HEAD for the full file list. The personal database has not been upgraded in place. A verified snapshot and tracked-source archive are outside Git under the local user's Nukta backup directory.

## Checkpoints

- 00 audit, baseline, policy and prompts under docs, test isolation and network instrumentation.
- 01 branded interface retained with changes to Dashboard, Settings, reader, motion, navigation and E2E coverage.
- 02 SQLite revision 1 and backup CLI, owner-filtered jobs, queue interface and resource settings.
- 03 SQLite revision 2, notebooks, ingestion, Windows OCR helper, Notebook UI and the shared lecture. Pillow and lxml were already installed and are now pinned directly. Local WAV transcription requires separately installed whisper.cpp CLI and weights.
- 04 revision 3, sparse retrieval, chat and citation UI. See the [test plan](TEST_PLAN.md) for commands. Latest checks through 04 were 45 backend, 5 evaluation and 19 Playwright passes plus TypeScript and Vite. Live Ollama reranking and real WAV decode remain unverified.

- 05 revision 4, repair.py, Repair.tsx, original versions, duration and annotations. 53 backend and 20 browser passes.
- 06 adaptive.py, Adaptive.tsx, comparison screen, algorithm and methodology documents. 57 backend, 5 evaluation and 21 Playwright passes plus type checking and production build.

- 07 revision 5, exam.py, Exam.tsx, exam.css, notebook warnings and exam tests. Verified the planning flow and explicit storage. 60 backend, 5 evaluation and 22 Playwright passes with build.

## Continue

Phase 08 should use the verified phase 07 source-backed questions to complete timed mocks, attempts and weakness. Replace the unknown assessment column only with measured evidence. Continue the remaining sequence in the ledger. Keep optional model management, private exports, backup retention and full release checks open.

Never send inputs or derivatives to other providers. Only free local processing and approved loopback routes are permitted. No paid APIs, billing, remote inference, automatic model downloads, synchronization, publication or push. Test against disposable copies, preserve existing accounts, environment and benchmark. Review Git status and stage only relevant changes.

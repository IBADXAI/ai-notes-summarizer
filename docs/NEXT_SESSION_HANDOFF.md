# Session handoff

The latest academic branch is nukta-academic-v1. The advanced implementation is preserved on advanced-preserved-2026 at 8cac220 and the earlier submission on main. Use START_NUKTA.bat and the [academic installation guide](INSTALLATION_GUIDE.md). The [academic checklist and evidence](FINAL_TEST_REPORT.md) are current. The earlier roadmap below describes the wider project.

## University submission

The academic scope is frozen at the December 2026 submission checkpoint. Use the [installation guide](INSTALLATION_GUIDE.md), [demo script](UNIVERSITY_DEMO_GUIDE.md) and [test report](FINAL_TEST_REPORT.md) for delivery. Follow the academic launch commands to disable inference and access logs. Preserve the original data and archived research outputs. The remaining product backlog below is for future development.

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

- 08 revision 6, quiz.py, questions.py, learning.py, Learning.tsx and exam integration with backend and browser tests. 69 backend, 5 evaluation and 23 browser passes with production build. See LEARNING_PROFILE.md for assumptions and limitations.

- 09 revision 7, cards.py, Cards.tsx, Flashcards.tsx, notebook and deletion warnings, README and review tests. 74 backend, 5 evaluation and 24 browser passes with production build. See SPACED_REPETITION.md.

- 10 revision 8, ingestion.py, viva.py, Viva.tsx, navigation and source warnings. 78 backend, 5 evaluation and 25 browser passes plus type check and build. PRACTICE_VIVA.md explains the rubric and language limits. Each phase has its own tests, documentation and checkpoint.

- 11 revision 9, audio.py, audio_script.py, narration.py, speech.ps1, Studio.tsx, AudioPlayer.tsx, styles and navigation. 83 backend, 5 evaluation and 26 Playwright tests passed with build and isolated upgrade. Real two-voice MP3 and chapter decoding passed. Optional imageio-ffmpeg 0.8.2 installed. Its FFmpeg reports GPLv3 or later. See AUDIO_STUDIO.md.

- 12 voice.py, recognize.ps1, speech.ps1, voice-worklet.js, Voice.tsx, Ask and Viva integration and tests. Installed English recognizer and synthetic audio verified. 85 backend, 5 evaluation and 28 browser passes with production build. Physical microphone quality untested. See VOICE_DIALOGUE.md.

- 13 revision 10, content.py, publishing.py, Content.tsx, content.css, navigation, dependency pins and export tests. Added python-pptx 1.0.2 and XlsxWriter 3.3.7. Verified 93 backend, 5 evaluation and 29 browser tests, production build, upgrade twice and synthetic LibreOffice renders. See CONTENT_STUDIO.md for the limits of source and layout checks.

- 14 revision 11, maps.py, Maps.tsx, ConceptGraph.tsx, maps.css, navigation, warnings, backend and browser tests. 96 backend, 5 evaluation and 30 browser passes plus builds, migration rehearsal and visual checks. No new dependencies. See KNOWLEDGE_MAPS.md for limits.

- 15 revision 12, exchange.py, teacher.py, Exchange.tsx, exchange.css, navigation, notebook warnings and tests. 108 backend, 5 evaluation and 31 browser passes plus type check, production build and upgrade rehearsal. No new dependencies. See KNOWLEDGE_EXCHANGE.md for permission and revocation limits.

- 16 revision 13, insights.py, Insights.tsx, InsightCharts.tsx, playback opt-in, summary links, quiz metadata and tests. 111 backend, 5 evaluation, 32 Chrome passes and production build. Verified isolated migration twice. No new dependencies. See LEARNING_INSIGHTS.md.

- 17 evaluation/compare_learning.py, test_learning.py, four fixtures, paraphrase probes, learning_results.json, Research.tsx, Engine integration, browser tests and research reports. All five original predictions reproduced exactly. 111 backend, 10 evaluation, 33 Chrome passes plus production build. Local Qwen metadata accepted but only 1,447 MiB free of 6,144 MiB required. No model weights loaded. See EVALUATION_REPORT.md.

- 18 demonstration.py, extractive helpers, Engine and Walkthrough, API, browser tests and PIPELINE_DEMO.md. Passed 112 backend, 10 evaluation, build and 8 targeted Chrome tests. Verified no writes, model calls or personal inputs in this example. Inspected desktop and phone views including selected-step scrolling.

- 19 Dashboard, feedback, motion CSS, queue visibility, notebook labels, motion tests and visual configuration. 38 states across 532 viewport captures. Fixed desktop notebook and mobile tab accessible names plus dialog backdrop motion. Passed 8 initial targeted Chrome tests and 2 on rerun including motion, production build and accessibility checks on the affected tabs. Visual review used contact sheets. No new package.

- 20 privacy.py, limits.py, auth, database, Settings, Privacy, tests and SECURITY_AND_PRIVACY.md. 115 backend, 10 evaluation, 3 targeted Chrome tests, TypeScript, build, visual checks at 7 widths and two migration passes. Fixed test assumptions about the card response, cookie path and counted streamed request. Tested local controls only.

- 21 desktop.py, launcher.py, editions.py, desktop scripts, tests and WINDOWS_DESKTOP.md. 3 backend desktop tests, offline installation from prepared wheels, pip check and installed Chrome sample passed. Fresh folders on C only. Automatic approval review blocked removing the temporary test installation. File inventory verified separate storage. No new runtime package.

## Continue

Next run phase 22 with a single continuous student journey, measured resources and full isolated regression suite. Keep private files out of all tests.

Windows desktop voices David and Zira and the MS-1033-80-DESK en-US recognizer are installed. No piper or whisper-cli was found on PATH. Use only local tools, no automatic weights or speech services. Keep optional model management, backup retention and full release checks open.

Never send inputs or derivatives to other providers. Only free local processing and approved loopback routes are permitted. No paid APIs, billing, remote inference, automatic model downloads, synchronization, publication or push. Test against disposable copies, preserve existing accounts, environment and benchmark. Review Git status and stage only relevant changes.

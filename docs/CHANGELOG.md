# Nukta change log

## NUKTA Academic v1.0 · 27 December 2026

- Reduced the workspace to Dashboard, My Documents, AI Summarizer, Ask Nukta, Study Tools and Audio Notes. Added a direct notebook-to-summary path and source-based MCQ practice.
- Added single-origin Windows startup and disabled deferred APIs and inference in the academic profile.
- Derived English MP3s directly from saved summaries. Verified decoder, playback and downloads.

## University submission · December 2026

- Default to the offline extractive engine. Keep Viva grading, voice dialogue, lecture transcription and Knowledge Exchange behind development settings.
- Prefer sentence and word boundaries when importing long sections. Link new Ask notes to their notebook for subject counts.
- Disable access logging in the academic launch commands. Add a continuous Chrome submission workflow, synthetic sample documents and submission guides.

## Phase 21 · 25 December 2026

Added a Windows Tk launcher, local production server, offline installation script, feature catalogue, startup checks and verified copy controls. Desktop and development data stay separate.

## Phase 20 · 25 December 2026

Added password-confirmed account data export, session controls, pack withdrawal and local account erasure. Added account numbering, request limits and host checks. SQLite revision 14.

## Phase 19 · 25 December 2026

Unified short feedback, loading, panel and fold timing. Paused polling on hidden panels. Added a visual regression suite and fixed reduced-motion backdrop and visible label mismatches.

## 2026-12-25 · 18
- Added a fourteen-step demonstration with a fixed lesson, real processing functions and explicitly simulated assessment inputs. Reading budgets and learner scenarios can be varied without persisting any results.

## 2026-12-25 · 17
- Replayed five original benchmark predictions exactly. Added four synthetic lessons, original and paraphrased retrieval checks, a common 30-word cap, separate memory and timing measurements, a recorded comparison screen and a consent protocol. The installed GGUF did not have sufficient available memory to run.

## 2026-12-25 · 16
- Added Learning Insights with observed daily activity, quiz and topic comparisons, review dates, syllabus phrase counts and local text reports. Revision 13 links future notebook summaries, tracks completed quiz groups, indexes activity and supports separate opt-in playback timing and deletion.

## 2026-12-25 · 15
- Added manual Knowledge Exchange packs and SQLite revision 12. A contributor reviews an exact JSON preview and confirms rights before export. Recipients can compare, accept, reject, report and rate individual items. Added local teacher moderation, withdrawal, group filters and history. No network publication.

## 2026-12-25 · 14
- Added Knowledge Maps with notebook hierarchies, interactive connections, projected perspective and a text outline. Linked recent quiz evidence and original passages. Added opt-in excerpts in SVG downloads and private decisions with source cleanup in revision 11.

## 2026-12-25 · 13
- Added Content Studio, source-based study materials, editable presentations and seven local export formats. Revision 10 records explicitly saved versions and invalidates them when their sources change. Added checks for unsupported slide counts, altered charts and stale drafts.

## 2026-12-25 · 12
- Added offline Windows dictation and local read-aloud to Ask Nukta and Viva. Added explicit microphone controls, activity detection, a time limit, editable transcripts, optional browser WAV download, cancellation and speech interruption. No new database tables or model downloads.

## 2026-12-25 · 11
- Added Audio Studio and private MP3 storage in SQLite revision 9. Windows desktop voices render approved scripts locally. The optional imageio-ffmpeg wheel supplies an encoder and decoder for normalized recordings, chapters and waveform inspection. Added synchronized text, export, playback position, rename, deletion and notebook invalidation.

## 2026-12-24 · 10
- Added inert code ingestion and resumable viva practice, partial and strict scoring, cited answers, challenges, localized study prompts and a cumulative report. Revision 8 stores consented sessions and invalidates them when a linked source changes.

## 2026-12-24 · 09
- Added persistent notebook flashcards, an SM-2 adaptation for daily review, four ratings, editing, swipe navigation, separate practice, history and reset. SQLite revision 7 records review events and invalidates cards when linked material is removed.

## 2026-12-24 · 08
- Added resumable and timed mock exams, six grounded question formats, difficulty selection, immediate or delayed feedback, practice history and reset. SQLite revision 6 stores outcomes without typed responses. Recent evidence with sufficient variety informs exam priorities and adaptive notes.

## 2026-12-24 · 07
- Added Exam Intelligence with editable chapter and topic extraction, evidence and historical marks, time budgets, countdown, adaptive notes and cited practice. SQLite revision 5 remembers an optional private setup per notebook. Changing a referenced source invalidates that setup.

## 2026-12-23 · 06
- Added deterministic time-budgeted TF-IDF and adaptive comparison, per-topic missing-signal normalization, direct prerequisite handling, OCR discount, local feedback and explicit JSON export. Documented scoring and study design.

## 2026-12-23 · 05
- Added local coverage analysis, budget-limited evidence restoration, source line and notebook citations and extractive study formats. Added private annotations, request time and a separate original in saved revisions.

## 2026-12-23 · 04
- Added Ask Nukta, selected-source sparse retrieval, optional Ollama ranking, conversation history and quote streaming with clickable evidence.
- Introduced revision 3 vectors and conversation ownership links. Source deletion, replacement or a move removes affected conversations. Updated notebook warnings accordingly.

## 2026-12-23 · 03
- Added private notebook management and consented batch import, preview, search, source selection, folder labels, tags and combined summaries. The sample lecture is shared with Home.
- Added PPTX slide ordering, CSV rows, Markdown headings, paragraph and PDF page references, installed Windows OCR and editable transcription. WAV is conditional on a separately installed local whisper.cpp engine.
- Promoted already installed Pillow and lxml to direct requirements. No weights installed or credentials added.

## 2026-12-23 · 02
- Introduced versioned SQLite startup, automatic verified pre-upgrade snapshots, non-overwriting backup/restore commands, history paging and an owner-filtered background summary queue.
- Added consent, state recovery, retry, cancellation, cleanup and a shared CPU slot. Configured optional model admission, threads, idle lifetime and CPU-only fallback.
- Verified against a disposable copy and new storage, queue and browser tests. Kept the synchronous quick path and the original evaluation data.

## 2026-12-23 · 01
- Renamed Workspace to Home. Preserved existing branded artwork, theme, export and study behavior. Used stable tab IDs and scrollable narrow navigation.
- Added per-account browser preferences for reading speed and snippet inclusion with a visible save disclosure. Added a browser-wide motion override that respects system preferences.
- Extended keyboard, storage, responsive and automated accessibility checks. No dependencies added.

## 2026-12-23 · 00
- Captured a reproducible pre-change baseline on the clean 871c0bd checkout, archived tracked source and verified a private database backup.
- Added a 30-section specification, architecture, ownership and API documentation, phase-specific acceptance scenarios and 24 standalone implementation prompts.
- Recorded the data, licensing, network and hardware constraints. No product data or benchmark changed.
- Added a test-only network guard and per-run Playwright database. The first guard also blocked Windows asyncio's internal loopback. Limited it to external destinations and reran tests.

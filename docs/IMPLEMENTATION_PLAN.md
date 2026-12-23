# Incremental implementation plan

Start from the [audit](AUDIT.md). Follow the numbered sequence. A partial pre-existing implementation does not close a phase. Check the [status ledger](PROJECT_STATUS.md) before each change.

|Phase and executable prompt|Prerequisites|Persistence and compatibility work|
|---|---|---|
|[00 · Audit and requirements](codex-prompts/phase-00.md)|clean inventory and isolated baseline|Inspect version, constraints and integrity read-only.|
|[01 · Identity and navigation](codex-prompts/phase-01.md)|00 and current visual inventory|Keep account and note storage unchanged.|
|[02 · Persistence and jobs](codex-prompts/phase-02.md)|01 and verified private backup|Version additive migrations, ownership FKs, indexes, preferences, jobs and restore into a new file.|
|[03 · Private notebooks](codex-prompts/phase-03.md)|02 and consent boundary|Add notebooks, folders, tags, source hashes, structural chunks and immutable anchors with cascading ownership.|
|[04 · Ask Nukta](codex-prompts/phase-04.md)|03 and stable chunk IDs|Index owner-scoped chunks and vectors, conversations, messages and citation links.|
|[05 · Summary repair](codex-prompts/phase-05.md)|04 and verifiable source references|Link immutable versions, annotations, highlights and concept evidence to owned sources.|
|[06 · Adaptive selection](codex-prompts/phase-06.md)|05 and labeled concepts|Record weights, available signals, budget, feedback and versioned run settings separately from fixtures.|
|[07 · Exam intelligence](codex-prompts/phase-07.md)|06 and editable outline|Link syllabus hierarchy, exam occurrences, marks, deadlines and plans to notebooks.|
|[08 · Learning and assessments](codex-prompts/phase-08.md)|07 and source-backed questions|Store attempts, rubrics, difficulty, response timing, confidence and revisable topic evidence.|
|[09 · Spaced repetition](codex-prompts/phase-09.md)|08 and persistent topic evidence|Persist cards, review events, intervals, ease, due timestamps and provenance.|
|[10 · Practice viva](codex-prompts/phase-10.md)|09 and assessment rubrics|Link practice sessions, question turns, rubric items, challenges and responses to source evidence.|
|[11 · Audio Studio](codex-prompts/phase-11.md)|10 plus compatible local speech engine and encoder|Track audio artifacts by owner, transcript spans, chapter boundaries, size, duration and playback position.|
|[12 · Voice dialogue](codex-prompts/phase-12.md)|11 and installed offline recognition|Keep raw input transient unless separately authorized and record deletion and retention choice.|
|[13 · Content Studio](codex-prompts/phase-13.md)|12 and verified evidence and export contracts|Persist editable artifact versions and references without copying private inputs into public metadata.|
|[14 · Knowledge maps](codex-prompts/phase-14.md)|13 and concept graph evidence|Add owner-scoped edges, supporting anchors, inference status and corrections.|
|[15 · Knowledge Exchange](codex-prompts/phase-15.md)|14 and independent sharing boundary|Separate approved snapshots, consent versions, provenance, reports, revocations and moderation from private storage.|
|[16 · Learning Insights](codex-prompts/phase-16.md)|15 and genuine study events|Index timestamped activity by owner, subject and event type with deletion propagation.|
|[17 · Research evaluation](codex-prompts/phase-17.md)|16 and frozen test fixtures|Keep annotated fixtures, run manifests and scores separate from user databases.|
|[18 · How Nukta Works](codex-prompts/phase-18.md)|17 and reproducible stage examples|Use public examples or isolated transient traces only.|
|[19 · Motion and visual QA](codex-prompts/phase-19.md)|18 and stable navigation|No storage change beyond motion preference.|
|[20 · Security and privacy](codex-prompts/phase-20.md)|19 plus regression fixtures for every data type|Enforce ownership constraints and retention, audit cascades and recovery, keep backup access local.|
|[21 · Windows packaging](codex-prompts/phase-21.md)|20 and approved local components|Separate app and private data paths, validate migration and relocation with rollback.|
|[22 · Regression and performance](codex-prompts/phase-22.md)|21 and isolated Windows test environment|Use disposable accounts and DBs only, fixture migrations and backup restores.|
|[23 · Delivery and viva](codex-prompts/phase-23.md)|22 and honest test ledger|Exclude personal files, environment, backups and local model assets from archives.|

## Change control

1. Read status, specifications, affected sources, tests and dependency terms. Identify risks and check Git. Back up private storage before migrations or large changes.
2. Implement the smallest complete flow, from owned data through real API to usable UI. Handle loading, empty, success, failure and cancellation. Keep unfinished routes hidden.
3. Add isolated checks, run relevant suites and build, inspect browser captures, correct failures and rerun. Record unmet environmental dependencies separately and continue independent work.
4. Reconcile interfaces, schema, traceability, progress and changelog. Review staged names and diff, exclude private and unrelated files, commit locally. Never publish. On interruption write [handoff](NEXT_SESSION_HANDOFF.md).

Keep version upgrades additive until recovery is verified. If compatibility fails, stop writers, preserve the failed file, restore into a separate path and verify with the matching application revision. Never overwrite the previous database in place.

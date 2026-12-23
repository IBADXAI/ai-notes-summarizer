# Phase 11 · Audio Studio (FR-012)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Validate scripts, serialize TTS, normalize chapters and encode real MP3 with cleanup on cancel. Provide script editing, installed voice controls, transcript seeking and library export.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 10 plus compatible local speech engine and encoder. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

backend/app/{exports,summarizer,config}.py, frontend/src/{Dashboard,SummaryView}.tsx. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Track audio artifacts by owner, transcript spans, chapter boundaries, size, duration and playback position. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Validate scripts, serialize TTS, normalize chapters and encode real MP3 with cleanup on cancel.

## Frontend changes

Provide script editing, installed voice controls, transcript seeking and library export. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Develop a complete offline document-to-audio educational system.

Use compatible local speech synthesis engines such as Piper or another suitable offline implementation.

Use locally installed FFmpeg or a suitable open-source audio processing library for audio conversion.

No external speech API is permitted.

Implement the following audio generation modes:

1. Original Document Narration
2. AI Lecture Explanation
3. Quick Audio Summary
4. Detailed Audio Summary
5. Two-Speaker Educational Podcast
6. Viva Questions and Answers
7. Personalized Weak Topic Revision
8. Chapter-Wise Narration

AUDIO GENERATION PIPELINE

Document extraction
Content selection
Local script generation
Source validation
Sentence segmentation
Local text-to-speech
Audio normalization
Chapter assembly
MP3 encoding
Playback and download

Support:

- Male and female narrator choices when compatible voices are installed
- English narration
- Urdu narration where supported by installed local models
- Roman Urdu script preparation with appropriate pronunciation handling
- Adjustable speaking speed
- Adjustable pauses
- Chapter selection
- Speaker selection
- Pronunciation dictionary
- Technical terminology handling
- Estimated audio duration
- Editable audio script before generation

Allow target durations:

- 5 minutes
- 10 minutes
- 15 minutes
- 20 minutes
- 30 minutes
- Full document
- Custom duration

Treat duration as an estimate and display actual generated duration.

TWO-SPEAKER PODCAST MODE

Create a natural educational conversation between two distinct locally available synthetic voices.

One speaker should explain the topic while the other asks relevant questions and requests clarification.

Validate podcast claims against the uploaded material.

Avoid unnecessary filler and fabricated facts.

AUDIO PLAYER

Implement:

- Play
- Pause
- Seek
- Previous chapter
- Next chapter
- Forward 10 seconds
- Rewind 10 seconds
- Volume control
- Playback speed
- Audio waveform
- Chapter markers
- Synchronized transcript using actual timing information
- Click-to-seek transcript
- Resume last playback position
- Background playback where supported

EXPORT REQUIREMENTS

- Download complete MP3
- Download individual chapter MP3 files
- Download transcript as TXT, PDF or DOCX
- Save generated audio in My Library
- Rename audio files
- Delete audio files
- Display file size and actual duration

Verify generated MP3 files using a real decoder or media inspection tool.

Handle missing voice models and encoders gracefully.

Never provide fake audio generation results or rename another file format to MP3.

## Testing requirements

Decode complete and chapter files, compare durations and seek offsets, distinguish speakers and reject another owner or unavailable voice. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-012. Decode complete and chapter files, compare durations and seek offsets, distinguish speakers and reject another owner or unavailable voice. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

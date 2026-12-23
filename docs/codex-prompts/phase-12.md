# Phase 12 · Voice dialogue (FR-013)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Use bounded local transcription and mutual exclusion with synthesis and model generation. Require push-to-talk, display live recording, edit transcript, interrupt speech and fall back to text.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 11 and installed offline recognition. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

backend/app/{config,main}.py, frontend/src/{Dashboard.tsx,api.ts}. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Keep raw input transient unless separately authorized and record deletion and retention choice. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Use bounded local transcription and mutual exclusion with synthesis and model generation.

## Frontend changes

Require push-to-talk, display live recording, edit transcript, interrupt speech and fall back to text. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Add interactive offline speech-based learning.

Use Whisper.cpp, a compatible local Whisper implementation, or another suitable offline speech recognition engine.

Implement:

- Microphone permission handling
- Push-to-talk
- Voice activity detection
- Recording indicator
- Live recording duration
- Stop and cancel recording
- Local speech transcription
- Editable transcription
- Source-grounded response generation
- Local voice response
- Follow-up voice questions
- Voice-based viva examination
- Text fallback
- Mute and resume

Provide an interruption control allowing the student to stop an ongoing AI response.

Do not record audio without explicit user action.

Do not persist raw microphone recordings by default.

Provide a clear option to save or delete recordings.

Optimize speech processing for CPU-only operation.

Prevent simultaneous heavy inference workloads from exhausting system memory.

## Testing requirements

Deny permission, cancel mid-recording, inspect storage, test offline turns, interruption and missing recognition. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-013. Deny permission, cancel mid-recording, inspect storage, test offline turns, interruption and missing recognition. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

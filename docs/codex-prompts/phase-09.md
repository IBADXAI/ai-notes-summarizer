# Phase 09 · Spaced repetition (FR-010)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Implement a documented scheduler with injected clock and transactional review events. Extend existing stack with editing, swipe, due queue, four ratings and session report.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 08 and persistent topic evidence. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

frontend/src/{Flashcards,SummaryView}.tsx, flashcards.css, backend/app/models.py. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Persist cards, review events, intervals, ease, due timestamps and provenance. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Implement a documented scheduler with injected clock and transactional review events.

## Frontend changes

Extend existing stack with editing, swipe, due queue, four ratings and session report. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Develop a complete flashcard study environment.

Generate flashcards from:

- Source documents
- Key terms
- Definitions
- Generated summaries
- Incorrect assessment answers
- Weak topics
- User-created content

Implement:

- Realistic CSS 3D card flipping
- Stacked card perspective
- Front and back content
- Source references
- Previous and next navigation
- Keyboard controls
- Touch gestures
- Shuffle
- Edit card
- Delete card
- Mark as learned
- Review again
- Study session progress
- Completion report
- Restart session

Implement an established local spaced-repetition scheduling method such as SM-2 or a documented equivalent.

Support review ratings:

- Again
- Hard
- Good
- Easy

Calculate scheduled review dates locally.

Provide daily review queues and overdue-card indicators.

Preserve progress across application restarts.

## Testing requirements

Use a fixed clock for all ratings, lapses, restart, overdue boundary, deletion, shuffle, keyboard and touch. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-010. Use a fixed clock for all ratings, lapses, restart, overdue boundary, deletion, shuffle, keyboard and touch. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

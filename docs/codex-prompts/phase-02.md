# Phase 02 · Persistence and jobs (FR-003)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Provide a single heavy worker, interruption recovery, resource limits, owner-only paging, cancellation and retry. Show real job state and recovery actions with explicit storage consent.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 01 and verified private backup. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

backend/app/{database,models,main,auth,config,summaries,summarizer}.py, frontend/src/{api.ts,SummaryWorkspace.tsx}. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Version additive migrations, ownership FKs, indexes, preferences, jobs and restore into a new file. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Provide a single heavy worker, interruption recovery, resource limits, owner-only paging, cancellation and retry.

## Frontend changes

Show real job state and recovery actions with explicit storage consent. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Refactor the application into a modular, maintainable architecture.

Preserve the existing React, TypeScript, FastAPI, SQLAlchemy, and SQLite stack.

Introduce appropriate modules for:

- Authentication
- User profiles
- Notebooks
- Documents
- Document chunks
- Source references
- Embeddings
- Conversations
- Summaries
- Assessments
- Flashcards
- Learning profiles
- Audio generation
- Knowledge maps
- Community contributions
- Analytics
- Background jobs
- User preferences
- Local model management

Implement database migrations using Alembic or an appropriate equivalent.

Design normalized relationships and foreign keys.

Preserve existing account IDs, passwords, saved summaries, timestamps, ownership, and authentication behavior.

Implement:

- Database versioning
- Safe migrations
- Backup and restore
- Migration validation
- Appropriate indexing
- Pagination
- Transaction management
- User-specific data isolation
- Reliable deletion of related data

Store persisted document content privately with user consent.

Use appropriate local protection for sensitive files and sensitive configuration.

Ensure private documents cannot appear in another user's results, vector searches, conversations, exports, or learning history.

Create a reliable background task system supporting:

- Queued
- Processing
- Completed
- Failed
- Cancelled
- Interrupted

Support cancellation, retry, cleanup, and recovery after unexpected application shutdown.

Clearly distinguish completed work from pending work.

## Testing requirements

Migrate a disposable legacy DB twice, log in, compare timestamps and exports, restore, interrupt, retry and deny a second account. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-003. Migrate a disposable legacy DB twice, log in, compare timestamps and exports, restore, interrupt, retry and deny a second account. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

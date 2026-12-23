# Phase 16 · Learning Insights (FR-017)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Aggregate real events with explicit denominators and export weekly and monthly reports. Add interactive filtered local charts, comparisons, formulas and empty states.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 15 and genuine study events. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

frontend/src/{metrics.ts,Dashboard.tsx,Engine.tsx}, backend/app/summaries.py. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Index timestamped activity by owner, subject and event type with deletion propagation. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Aggregate real events with explicit denominators and export weekly and monthly reports.

## Frontend changes

Add interactive filtered local charts, comparisons, formulas and empty states. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Build a professional learning analytics dashboard using real application data.

Display:

- Total notebooks
- Uploaded documents
- Saved summaries
- Source words processed
- Average compression ratio
- Estimated reading time saved
- Completed assessments
- Assessment performance
- Topic-wise performance
- Weak concepts
- Strong concepts
- Revision history
- Syllabus coverage
- Flashcard progress
- Scheduled reviews
- Audio listening duration
- Study activity
- Improvement over time

Implement:

- Interactive charts
- Date filters
- Subject filters
- Comparison views
- Weekly reports
- Monthly reports
- Downloadable progress reports

Use locally bundled chart libraries.

Provide helpful empty states for new users.

Never fabricate activity metrics or performance scores.

Clearly explain how each calculated statistic is derived.

## Testing requirements

Cross-check counts, ratios and time filters against known events, missing data, reset and another account. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-017. Cross-check counts, ratios and time filters against known events, missing data, reset and another account. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

# Phase 07 · Exam intelligence (FR-008)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Classify historical questions, match topics to evidence and schedule revision under the budget. Show separate source, summary and demonstrated coverage, editable topics, countdown and mock exam.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 06 and editable outline. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

backend/app/{documents,summarizer}.py, frontend/src/{Dashboard,DocumentWorkspace}.tsx. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Link syllabus hierarchy, exam occurrences, marks, deadlines and plans to notebooks. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Classify historical questions, match topics to evidence and schedule revision under the budget.

## Frontend changes

Show separate source, summary and demonstrated coverage, editable topics, countdown and mock exam. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Create a complete intelligent exam preparation module.

Allow users to upload:

- Course outlines
- Lecture slides
- Educational notes
- Past examination papers
- Assignments
- Teacher-provided important topics
- Marking schemes when available

Implement:

- Syllabus topic extraction
- Editable syllabus structure
- Topic-to-document matching
- Topic coverage analysis
- Missing topic identification
- Weak topic detection
- Historical question classification
- Repeated concept detection
- Past-paper frequency analysis
- Marks distribution analysis where available
- Topic priority ranking
- Chapter-wise revision recommendations
- Practice question generation
- Personalized mock examinations
- Exam countdown
- Revision scheduling

Provide time-based preparation modes:

- 15-minute emergency revision
- 30-minute quick preparation
- 1-hour focused learning
- 2-hour detailed revision
- Custom study duration
- Multi-day revision plan

Create a visual syllabus coverage dashboard.

Clearly distinguish topics present in source material, topics present in summaries, and topics demonstrated through assessments.

Historical frequency must be presented as historical evidence.

Never guarantee future examination questions or grades.

## Testing requirements

Use hand-counted repeated questions, missing marks, unseen topics and all duration presets, prohibit predictions. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-008. Use hand-counted repeated questions, missing marks, unseen topics and all duration presets, prohibit predictions. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

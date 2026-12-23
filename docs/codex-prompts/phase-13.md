# Phase 13 · Content Studio (FR-014)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Generate structured study materials and slides, validate citations, chart values and package contents. Offer course details, templates, customizable slide count, edit and preview before download.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 12 and verified evidence and export contracts. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

backend/app/{exports,schemas}.py, backend/tests/test_history.py, frontend/src/SummaryView.tsx. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Persist editable artifact versions and references without copying private inputs into public metadata. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Generate structured study materials and slides, validate citations, chart values and package contents.

## Frontend changes

Offer course details, templates, customizable slide count, edit and preview before download. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Implement a complete local educational content generation studio.

Allow users to generate the following from selected course materials:

- Study guides
- Lecture notes
- Revision sheets
- Glossaries
- Frequently asked questions
- Comparison tables
- Practice examinations
- Answer keys
- Flashcards
- Structured reports
- Presentation slides
- Educational diagrams
- Audio explanations
- Study schedules
- Concept summaries

PRESENTATION GENERATION

Use python-pptx or an appropriate locally running open-source library.

Support:

- 5-slide presentations
- 8-slide presentations
- 10-slide presentations
- Detailed presentations
- Custom slide count
- Academic themes
- Editable slide content
- Speaker notes where supported
- Problem statements
- Objectives
- Dataset explanations
- Methodology
- Algorithms
- Actual results
- Limitations
- Future improvements
- References

Generate charts from genuine source data.

Do not fabricate research results, authors, datasets, references, or citations.

Provide downloadable PPTX files.

DOCUMENT GENERATION

Support properly formatted:

- PDF
- DOCX
- TXT
- Markdown
- CSV where relevant

Include configurable document titles, student information, course information, page numbers, headings, tables, citations, and optional branding.

Ensure exports open correctly in standard applications.

Validate output files and inspect rendered documents for overflow and formatting problems.

## Testing requirements

Reopen each format, inspect slide/print overflow, check citations, formula-safe CSV and source-derived numbers. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-014. Reopen each format, inspect slide/print overflow, check citations, formula-safe CSV and source-derived numbers. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

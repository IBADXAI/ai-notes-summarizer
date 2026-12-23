# Phase 18 · How Nukta Works (FR-019)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Expose bounded examples tied to actual algorithm versions and observed capabilities. Extend seven existing stages into an interactive walkthrough with formulas and limitations.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 17 and reproducible stage examples. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

frontend/src/{Engine,DocumentWorkspace}.tsx, engine.css, backend/app/{extractive,summarizer}.py. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Use public examples or isolated transient traces only. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Expose bounded examples tied to actual algorithm versions and observed capabilities.

## Frontend changes

Extend seven existing stages into an interactive walkthrough with formulas and limitations. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Develop an interactive educational page explaining the actual AI architecture.

Visualize the following stages:

- Document ingestion
- Text extraction
- Text preprocessing
- Segmentation
- Chunking
- TF-IDF scoring
- Embedding generation where available
- Semantic retrieval
- Local language generation
- Concept coverage analysis
- Adaptive priority scoring
- Summary repair
- Assessment feedback
- Personalized learning

Allow students to click a stage and inspect:

- What the stage does
- Why the stage is required
- The algorithm used
- Example input
- Example output
- Relevant mathematical explanation
- Technical limitations

Provide an optional step-by-step demonstration using sample educational content.

Clearly distinguish a demonstration animation from actual live processing telemetry.

This module must support university project demonstrations and technical viva preparation.

## Testing requirements

Compare sample stage outputs against actual functions and distinguish optional, simulated and live stages. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-019. Compare sample stage outputs against actual functions and distinguish optional, simulated and live stages. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

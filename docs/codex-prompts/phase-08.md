# Phase 08 · Learning and assessments (FR-009)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Grade supported question types, compute recency and minimum evidence thresholds, update adaptive inputs. Build timed, mixed and targeted sessions with feedback modes and history reset.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 07 and source-backed questions. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

backend/app/{models,schemas,auth}.py, frontend/src/{Dashboard.tsx,metrics.ts}. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Store attempts, rubrics, difficulty, response timing, confidence and revisable topic evidence. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Grade supported question types, compute recency and minimum evidence thresholds, update adaptive inputs.

## Frontend changes

Build timed, mixed and targeted sessions with feedback modes and history reset. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Develop a persistent student learning profile.

Track:

- Attempted questions
- Correct answers
- Incorrect answers
- Topic-level performance
- Assessment difficulty
- Confidence ratings
- Time spent
- Flashcard reviews
- Previously misunderstood concepts
- Revision history
- Knowledge retention estimates

Implement transparent mastery estimation that considers the number of attempts and recency.

Avoid assigning misleading mastery percentages from insufficient evidence.

Generate personalized study recommendations.

Support:

- MCQs
- True and false questions
- Short-answer questions
- Conceptual questions
- Scenario-based questions
- Numerical questions when validated
- Timed examinations
- Chapter-wise tests
- Mixed-topic examinations

Every generated question must have a verifiable answer and supporting evidence when based on documents.

Provide immediate or delayed feedback depending on the selected exam mode.

Include explanations of correct and incorrect options.

Implement adaptive difficulty and targeted reassessment.

Maintain question history to reduce unnecessary repetition.

Feed assessment results into the adaptive summarization algorithm.

Students must be able to reset or delete their learning history.

## Testing requirements

Verify answer keys and distractors, no score from missing history, delayed feedback, reassessment and total reset. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-009. Verify answer keys and distractors, no score from missing history, delayed feedback, reassessment and total reset. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

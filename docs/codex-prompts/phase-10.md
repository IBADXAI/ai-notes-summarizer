# Phase 10 · Practice viva (FR-011)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Treat uploaded code as inert text, score concepts, adapt difficulty and expose reference answers. Offer tutor and examiner modes, language choices only with quality evidence, time, marks and challenge review.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 09 and assessment rubrics. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

backend/app/{documents,ollama,schemas}.py, frontend/src/{Dashboard,Modal}.tsx. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Link practice sessions, question turns, rubric items, challenges and responses to source evidence. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Treat uploaded code as inert text, score concepts, adapt difficulty and expose reference answers.

## Frontend changes

Offer tutor and examiner modes, language choices only with quality evidence, time, marks and challenge review. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Create an intelligent university viva simulation system.

Allow users to upload:

- Project reports
- Research papers
- Presentations
- Lecture material
- Source code files
- Documentation

Analyze source code as text without executing untrusted uploaded code.

Generate technical viva questions based on actual uploaded material.

Support:

- Beginner difficulty
- Intermediate difficulty
- Advanced difficulty
- Strict examiner mode
- Friendly tutor mode
- Technical project defense
- Research paper defense
- Conceptual explanation mode

The simulator must:

- Ask one question at a time
- Receive the student's answer
- Evaluate against a source-backed rubric
- Identify correct concepts
- Identify missing concepts
- Explain mistakes
- Ask relevant follow-up questions
- Adjust difficulty
- Maintain cumulative marks
- Track response time
- Generate a final viva performance report

Allow students to challenge an evaluation or inspect the supporting answer.

Treat AI-generated grades as practice estimates.

Implement explanations in:

- Simple English
- Academic English
- Urdu
- Roman Urdu
- Beginner-friendly language
- University-level technical language

Preserve important English technical terminology when translating or explaining concepts.

Evaluate local language model quality before representing language support as reliable.

## Testing requirements

Compare complete, incomplete and disputed answers against an annotated rubric and verify uploaded code remains inert. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-011. Compare complete, incomplete and disputed answers against an annotated rubric and verify uploaded code remains inert. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

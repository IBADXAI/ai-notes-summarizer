# Phase 00 · Audit and requirements (FR-001)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Trace routes, model transport and evaluation records. Inventory components, assets, local storage and browser checks.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm clean inventory and isolated baseline. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

README.md, docs/verification.md, evaluation/, backend/tests/, frontend/e2e/. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Inspect version, constraints and integrity read-only. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Trace routes, model transport and evaluation records.

## Frontend changes

Inventory components, assets, local storage and browser checks. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Perform a complete technical audit of the existing project.

Identify:

- Existing working features
- Missing functionality
- Architecture limitations
- Technical debt
- Database limitations
- Security and privacy issues
- Existing algorithm limitations
- UI/UX inconsistencies
- Performance bottlenecks
- Missing automated tests
- Commercialization limitations

Run the existing build and test suites before beginning implementation to establish a baseline.

Create a professional Software Requirements Specification containing:

1. Introduction
2. Purpose
3. Project scope
4. Product vision
5. Problem statement
6. Proposed solution
7. Stakeholders
8. User classes
9. Functional requirements
10. Non-functional requirements
11. System architecture
12. Hardware requirements
13. Software requirements
14. AI and NLP requirements
15. Database requirements
16. API specifications
17. User stories
18. Use cases
19. Acceptance criteria
20. Security requirements
21. Privacy requirements
22. Offline functionality
23. Performance requirements
24. Accessibility requirements
25. Error handling
26. Testing strategy
27. Evaluation methodology
28. Commercialization requirements
29. Technical limitations
30. Future enhancements

Assign unique requirement identifiers such as FR-001 and NFR-001.

Distinguish existing functionality from proposed functionality.

Create the following project documentation:

- `docs/SRS.md`
- `docs/ARCHITECTURE.md`
- `docs/DATABASE_SCHEMA.md`
- `docs/API_REFERENCE.md`
- `docs/IMPLEMENTATION_PLAN.md`
- `docs/REQUIREMENTS_TRACEABILITY.md`
- `docs/TEST_PLAN.md`
- `docs/PROJECT_STATUS.md`
- `docs/CHANGELOG.md`

Use Mermaid diagrams for architecture, database relationships, processing pipelines, sequence diagrams, and important user workflows.

Create a separate folder named:

- `docs/codex-prompts/`

Generate an individually executable professional implementation prompt for every phase in this specification.

Each phase prompt must contain:

- Objective
- Prerequisites
- Relevant existing files
- Implementation requirements
- Technical constraints
- Database changes
- Frontend changes
- Backend changes
- Testing requirements
- Acceptance criteria
- Completion checklist
- Zero-paid-API policy

Update PROJECT_STATUS.md after every phase so development can continue reliably in a new Codex conversation.

## Testing requirements

Reconcile recorded scores and counts, run all suites and verify 24 standalone prompts and links. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-001. Reconcile recorded scores and counts, run all suites and verify 24 standalone prompts and links. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

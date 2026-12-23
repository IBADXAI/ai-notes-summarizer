# Phase 22 · Regression and performance (FR-023)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Automate edge formats, scoring, media decode, queue interruption and resource measurements. Automate the full student journey including cross-account denial and offline browser checks.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 21 and isolated Windows test environment. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

backend/tests/, evaluation/test_evaluation.py, frontend/{e2e/,playwright.config.ts,package.json}. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Use disposable accounts and DBs only, fixture migrations and backup restores. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Automate edge formats, scoring, media decode, queue interruption and resource measurements.

## Frontend changes

Automate the full student journey including cross-account denial and offline browser checks. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Create a comprehensive automated testing strategy.

BACKEND TESTS

- Registration
- Login
- Logout
- Session handling
- Account isolation
- Notebook management
- Document processing
- PDF extraction
- DOCX extraction
- PPTX extraction
- OCR integration
- Text preprocessing
- Chunking
- Local retrieval
- Citation validation
- Summary generation
- Adaptive priority calculation
- Summary repair
- Exam analysis
- Assessment scoring
- Flashcard scheduling
- Audio generation
- MP3 validation
- Export validation
- Community sharing permissions
- Database migrations
- Backup restoration
- Offline operation

FRONTEND TESTS

- Component rendering
- Navigation
- Authentication
- User interaction
- Input validation
- File uploads
- Loading states
- Error handling
- Mobile responsiveness
- Theme persistence
- Keyboard navigation
- Accessibility
- Audio controls
- Flashcard interaction
- Dashboard statistics
- Knowledge graphs

END-TO-END TESTS

Use Playwright to simulate complete real user journeys.

Include at least:

1. Register a new account.
2. Create a notebook.
3. Upload multiple documents.
4. Preview extracted text.
5. Generate a summary.
6. Ask a document-related question.
7. Verify a source reference.
8. Upload a syllabus.
9. Detect missing concepts.
10. Generate personalized revision notes.
11. Complete a quiz.
12. Update the learning profile.
13. Study flashcards.
14. Generate an audio lecture.
15. Download and validate an MP3.
16. Export a presentation.
17. Save and reopen a note.
18. Share approved concepts.
19. Verify private information remains isolated.
20. Log out and log back in.
21. Verify saved data persists.
22. Verify another account cannot access private content.
23. Verify offline execution.

PERFORMANCE TESTS

- Small document processing
- Large supported document processing
- Multiple document retrieval
- Memory behavior
- Background job cancellation
- Repeated summarization
- Audio generation resource usage
- Application startup
- Idle resource consumption

Run:

- TypeScript type checking
- Production frontend build
- Backend pytest suite
- Existing evaluation tests
- Playwright end-to-end tests
- Dependency consistency checks
- Relevant linting and formatting checks

Do not remove valid tests to obtain passing results.

Update existing tests when intentional UI changes require new user-facing labels, while preserving their original functional assertions.

Never report a test as passing unless it has actually been executed successfully.

Separate passed, failed, skipped, and environmentally blocked tests.

Use isolated test databases and synthetic test accounts.

Avoid modifying real user data during testing.

## Testing requirements

Run all 23 journey steps, type check, build, pytest, Playwright, consistency and configured lint checks, classify every failure and skip. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-023. Run all 23 journey steps, type check, build, pytest, Playwright, consistency and configured lint checks, classify every failure and skip. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

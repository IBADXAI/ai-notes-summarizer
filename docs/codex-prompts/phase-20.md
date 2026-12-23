# Phase 20 · Security and privacy (FR-021)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Review sessions, origin, rate and request limits, media parsing, logs, account export and deletion. Add granular controls with precise consequences, cancellation and confirmation.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 19 plus regression fixtures for every data type. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

backend/app/{auth,config,main,documents,exports,database}.py, frontend/src/api.ts, backend/tests/. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Enforce ownership constraints and retention, audit cascades and recovery, keep backup access local. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Review sessions, origin, rate and request limits, media parsing, logs, account export and deletion.

## Frontend changes

Add granular controls with precise consequences, cancellation and confirmation. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Perform a comprehensive defensive security review.

Preserve and improve:

- Secure authentication
- Password hashing
- Session expiration
- Session revocation
- Secure cookie configuration
- Appropriate CSRF protection
- Object ownership checks
- Database isolation
- Input validation
- Safe file processing
- File type verification
- File size limits
- Archive expansion limits
- Path traversal prevention
- Safe filename generation
- Secure local model configuration
- Upload cleanup
- Resource limits
- Appropriate rate limiting
- Safe error messages

Prevent:

- Cross-user data exposure
- Unauthorized document retrieval
- Unauthorized audio downloads
- Unauthorized vector search
- Executable uploaded content
- Unsafe rendering of generated HTML
- Untrusted document instructions controlling application behavior
- External network calls
- Sensitive content in logs
- Private data in community exports
- Credentials committed to Git

Provide privacy controls for:

- Delete individual documents
- Delete conversations
- Delete audio files
- Delete assessment history
- Delete learning profiles
- Export personal data
- Delete account
- Revoke future sharing

Implement backup and recovery procedures.

Test database migrations against disposable copies.

Ensure existing user accounts and data remain accessible after upgrades.

## Testing requirements

Test revoked and expired sessions, two owners for every resource, malformed inputs, offline traffic, export inspection and restored logins. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-021. Test revoked and expired sessions, two owners for every resource, malformed inputs, offline traffic, export inspection and restored logins. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

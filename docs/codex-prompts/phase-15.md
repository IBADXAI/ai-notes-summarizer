# Phase 15 · Knowledge Exchange (FR-016)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Validate bounded packs, flag identifiers and conflicts, exclude private vectors and compute transparent quality factors. Preview exact payload and rights, accept or reject each supplement and explain offline revocation limits.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 14 and independent sharing boundary. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

backend/app/{auth,schemas,exports}.py, frontend/src/{Dashboard,Modal}.tsx. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Separate approved snapshots, consent versions, provenance, reports, revocations and moderation from private storage. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Validate bounded packs, flag identifiers and conflicts, exclude private vectors and compute transparent quality factors.

## Frontend changes

Preview exact payload and rights, accept or reject each supplement and explain offline revocation limits. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Develop a privacy-conscious collaborative educational knowledge system.

The purpose is to help students benefit from educational concepts voluntarily contributed by other students.

EXAMPLE WORKFLOW

Student A uploads detailed Regression notes.

Student B uploads incomplete Regression notes.

Student A explicitly approves selected educational concepts for sharing.

Nukta identifies missing concepts in Student B's notes.

Nukta retrieves relevant approved educational concepts.

Nukta proposes personalized supplementary material with attribution and supporting references.

Student B reviews and accepts or rejects each recommended addition.

PRIVACY REQUIREMENTS

Documents must remain private by default.

Implement sharing options:

- Private
- Share selected educational concepts
- Share approved complete notes

Never automatically share documents or derived concepts.

Never assume paraphrasing makes private information safe to share.

Require explicit, informed sharing consent.

Before sharing, detect and flag:

- Student names
- Student IDs
- Email addresses
- Phone numbers
- Personal information
- Private metadata
- Sensitive identifying details
- Confidential material

Allow the contributor to preview and edit the exact material that will be shared.

Require confirmation that the contributor has permission to share the material.

Keep private source documents isolated from shared content.

Private embeddings and private document chunks must never enter the community retrieval index.

Support:

- Sharing revocation
- Contribution removal
- Provenance tracking
- Content reporting
- Moderation
- Duplicate detection
- Conflicting information detection
- Teacher verification
- Contribution history
- Community feedback
- Contribution points
- Helpful contributor badges
- Subject-specific groups
- University-specific communities

KNOWLEDGE QUALITY ENGINE

Assess contributions using transparent factors such as:

- Relevance
- Completeness
- Supporting references
- Explanation clarity
- Examples
- Independent feedback
- Teacher verification

Avoid presenting popularity as proof of factual correctness.

Clearly display unverified or conflicting information.

OFFLINE IMPLEMENTATION

Initially implement approved knowledge packs that users can manually export and import between devices.

Validate imported knowledge packs as untrusted data.

Avoid including private account information in exported packs.

Explain that previously exported offline copies cannot be remotely erased.

Design an optional future self-hosted institutional knowledge server.

Do not activate external synchronization, hosting, network sharing, or public deployment.

Do not automatically train shared AI models on user documents.

## Testing requirements

Round-trip an approved concept between two synthetic accounts, inspect bytes for identifiers, reject malformed packs and test revocation. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-016. Round-trip an approved concept between two synthetic accounts, inspect bytes for identifiers, reject malformed packs and test revocation. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

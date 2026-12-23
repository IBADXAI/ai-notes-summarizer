# Phase 21 · Windows packaging (FR-022)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Launch and stop owned loopback process, check health and installed engines, keep development entitlements open. Add first-run location, storage, version, models and recovery controls.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 20 and approved local components. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

README.md, frontend/{package.json,vite.config.ts}, backend/app/{main,database,config}.py. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Separate app and private data paths, validate migration and relocation with rollback. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Launch and stop owned loopback process, check health and installed engines, keep development entitlements open.

## Frontend changes

Add first-run location, storage, version, models and recovery controls. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Prepare Nukta for future commercial distribution.

Create a Windows desktop application using Tauri or another suitable free framework compatible with the existing frontend and Python backend.

Provide:

- Local application launcher
- Automatic local backend startup
- Safe backend shutdown
- Application health checks
- First-run setup
- Local data directory
- Storage location settings
- Model availability detection
- Voice model availability detection
- Database initialization
- Backup and restore
- Clear storage management
- Offline model configuration
- Application version information
- Windows installer build configuration
- Uninstallation guidance

Allow users to choose where large models and application data are stored, including another drive such as D.

Do not hardcode developer-specific paths.

Keep all backend communication local.

Keep user data separate from application installation files.

Prepare a configurable feature entitlement system for future editions:

NUKTA FREE

- Basic document processing
- Basic summarization
- Essential flashcards
- Offline access

NUKTA PRO

- Advanced document chat
- Exam intelligence
- Adaptive learning
- Advanced audio generation
- Viva simulator
- Content Studio
- Advanced exports

NUKTA CAMPUS

- Teacher dashboards
- Course material distribution
- Institutional groups
- Assessment management
- Approved knowledge sharing
- Institution-specific configuration

Keep all implemented features available in the development edition.

Do not integrate real payments, billing platforms, paid authentication, paid license servers, or subscriptions.

Prepare offline entitlement verification architecture using established libraries where needed.

Document the limitations of offline licensing.

Do not claim commercial release readiness until dependency licenses, security, installer behavior, privacy controls, and application stability have been verified.

## Testing requirements

Test clean Windows install, drive change, offline restart, port conflicts, shutdown, uninstall preservation and entitlement matrix. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-022. Test clean Windows install, drive change, offline restart, port conflicts, shutdown, uninstall preservation and entitlement matrix. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

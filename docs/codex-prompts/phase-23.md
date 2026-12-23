# Phase 23 · Delivery and viva (FR-024)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Document reproducible install, startup, recovery, privacy limits and build steps. Publish local user and viva walkthrough using the real sample, disclose unavailable functionality.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 22 and honest test ledger. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

README.md, docs/, backend/requirements.txt, frontend/package-lock.json. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Exclude personal files, environment, backups and local model assets from archives. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Document reproducible install, startup, recovery, privacy limits and build steps.

## Frontend changes

Publish local user and viva walkthrough using the real sample, disclose unavailable functionality. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Produce complete professional technical documentation.

Update README.md with:

- Product overview
- Problem statement
- Objectives
- Core innovations
- Features
- Architecture
- Technology stack
- Hardware requirements
- Software requirements
- Installation instructions
- Local startup commands
- Model installation instructions
- Offline usage
- AI algorithms
- Adaptive summarization
- Database structure
- Audio generation
- Privacy controls
- Evaluation methodology
- Testing instructions
- Troubleshooting
- Commercialization considerations
- Limitations
- Future enhancements

Create:

- `docs/USER_MANUAL.md`
- `docs/DEVELOPER_GUIDE.md`
- `docs/INSTALLATION_GUIDE.md`
- `docs/SECURITY_AND_PRIVACY.md`
- `docs/OFFLINE_SETUP.md`
- `docs/COMMERCIAL_READINESS.md`
- `docs/UNIVERSITY_DEMO_GUIDE.md`
- `docs/VIVA_TECHNICAL_GUIDE.md`
- `docs/FINAL_TEST_REPORT.md`

Provide a university demonstration workflow that can be completed using local sample educational content.

Include technical viva preparation covering:

- Why Nukta was developed
- Difference between Nukta and a general-purpose chatbot
- Existing models versus original algorithms
- TF-IDF
- RAG
- Embeddings
- Cosine similarity
- Document chunking
- Local language models
- Adaptive summarization
- Knowledge gap detection
- Priority scoring
- Source verification
- Collaborative learning
- Data privacy
- Audio synthesis
- Evaluation metrics
- Limitations and future improvements

Create a clean distribution package excluding:

- .env
- Private credentials
- Personal databases
- Private uploaded documents
- Personal audio recordings
- node_modules
- Virtual environments
- Temporary caches
- Unnecessary test outputs
- Large model weights
- Unrelated development files

Provide reproducible installation and build instructions.

## Testing requirements

Reinstall from an inspected allowlisted package, run demo offline and reconcile every count, risk, notice and handoff. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-024. Reinstall from an inspected allowlisted package, run demo offline and reconcile every count, risk, notice and handoff. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

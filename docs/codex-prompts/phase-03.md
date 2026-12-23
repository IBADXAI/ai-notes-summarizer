# Phase 03 · Private notebooks (FR-004)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Validate batches, deduplicate per owner, segment by source structure, gate OCR and transcription on installed engines. Build searchable notebook and multi-select reader, progress, correction and removal flows.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 02 and consent boundary. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

backend/app/documents.py, backend/tests/test_documents.py, frontend/src/{Dashboard,DocumentWorkspace}.tsx, useTextPreview.ts. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Add notebooks, folders, tags, source hashes, structural chunks and immutable anchors with cascading ownership. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Validate batches, deduplicate per owner, segment by source structure, gate OCR and transcription on installed engines.

## Frontend changes

Build searchable notebook and multi-select reader, progress, correction and removal flows. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Develop a complete notebook management system.

Allow users to:

- Create notebooks
- Rename notebooks
- Delete notebooks with confirmation
- Archive notebooks
- Organize notebooks by subject
- Assign colors and custom covers
- Search notebooks
- Pin important notebooks
- View recently opened notebooks
- Organize documents into folders
- Add tags
- Select multiple documents
- Move and remove documents

Support:

- PDF
- DOCX
- TXT
- PPTX
- Markdown
- CSV
- Images containing text
- Locally stored lecture recordings

Implement:

- Multi-file upload
- Drag-and-drop
- Upload validation
- Duplicate document detection
- File size limits
- Batch processing
- Processing status
- Cancel and retry
- Document preview
- Search within documents
- Copy selected text
- Document metadata
- Word and character counts
- Estimated reading time
- Source selection checkboxes

Preserve page numbers, slide numbers, headings, paragraph identifiers, and audio timestamps during preprocessing.

Implement local OCR using Tesseract or another suitable offline engine.

Provide confidence indicators and manual correction for uncertain OCR results.

Implement handwritten note recognition only where a compatible local model supports it.

Never claim successful extraction when content is unreadable.

Add sample Machine Learning lecture material for demonstrations.

Sample content must use the actual document processing pipeline.

## Testing requirements

Drop multiple formats and sample, locate page/slide/paragraph/time, reject unreadable files and duplicates, verify move, archive and deletion across accounts. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-004. Drop multiple formats and sample, locate page/slide/paragraph/time, reject unreadable files and duplicates, verify move, archive and deletion across accounts. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

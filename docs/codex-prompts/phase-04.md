# Phase 04 · Ask Nukta (FR-005)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Combine lexical and cosine ranking, bind IDs before streaming, reject ungrounded answers and ignore document instructions. Let students select sources, ask follow-ups, search history and jump to highlighted evidence.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 03 and stable chunk IDs. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

backend/app/{documents,extractive,ollama}.py, frontend/src/{Dashboard.tsx,api.ts}. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Index owner-scoped chunks and vectors, conversations, messages and citation links. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Combine lexical and cosine ranking, bind IDs before streaming, reject ungrounded answers and ignore document instructions.

## Frontend changes

Let students select sources, ask follow-ups, search history and jump to highlighted evidence. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Develop a complete Retrieval-Augmented Generation system.

Use locally running components only.

Recommended technologies:

- BM25 or SQLite FTS5
- TF-IDF
- Cosine similarity
- Local sentence embedding models
- FAISS or another suitable local vector index
- Ollama for optional local language generation

Implement the following pipeline:

Document ingestion
Text normalization
Structural chunking
Metadata preservation
Local embedding generation
Local indexing
Query preprocessing
Hybrid retrieval
Relevant passage ranking
Context selection
Local answer generation
Citation verification

Support:

- Single-document questions
- Multiple-document questions
- Cross-document comparison
- Selected-source conversations
- Follow-up questions
- Conversation history
- Conversation search
- Conversation deletion
- Streaming responses
- Regenerate response
- Copy response
- Save response as a note
- Suggested questions based on source material

Every factual answer should provide supporting source references where available.

Citations should open the relevant original page, paragraph, slide, or timestamp.

Highlight supporting passages.

Implement a strict source-grounded mode that clearly reports insufficient evidence.

Never fabricate citations.

Treat document content as untrusted input. Instructions embedded inside uploaded documents must never override application rules or trigger external operations.

When a local LLM is unavailable, provide extractive search results and relevant source passages with an honest explanation of the limitation.

## Testing requirements

Check exact locator and quote on annotated multi-source questions, deletion, irrelevant query, malicious instructions, no-model fallback and owner separation. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-005. Check exact locator and quote on annotated multi-source questions, deletion, irrelevant query, malicious instructions, no-model fallback and owner separation. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

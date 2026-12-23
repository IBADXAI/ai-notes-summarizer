# Phase 05 · Summary repair (FR-006)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Classify coverage against outline and original, retrieve omissions and repair within the word limit. Present styles, original, counts, timings, notes, comparisons and individual restore controls.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 04 and verifiable source references. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

backend/app/{summarizer,extractive,schemas,summaries}.py, frontend/src/{SummaryView,SummaryWorkspace,SavedHistory}.tsx. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Link immutable versions, annotations, highlights and concept evidence to owned sources. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Classify coverage against outline and original, retrieve omissions and repair within the word limit.

## Frontend changes

Present styles, original, counts, timings, notes, comparisons and individual restore controls. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Preserve the existing summarization engine and enhance it with:

- Short summaries
- Medium summaries
- Detailed summaries
- Bullet points
- Structured headings
- Chapter-wise summaries
- Multi-document summaries
- Topic-specific summaries
- Executive summaries
- Exam revision summaries
- Definition extraction
- Important formulas where reliably extracted
- Key takeaways
- Comparison tables
- Source references

Implement a professional reading interface containing:

- Original versus summarized text
- Clickable citations
- Expandable sections
- Editable summary titles
- Editable personal notes
- Highlighting
- Copy functionality
- Save history
- Export options
- Actual source word count
- Actual summary word count
- Compression ratio
- Percentage reduction
- Estimated reading time saved
- Actual AI engine used
- Processing duration

INTELLIGENT SUMMARY REPAIR

Develop an algorithm that compares the original source material, extracted educational concepts, course outline, and generated summary.

Classify concepts into:

- Adequately covered
- Partially covered
- Omitted from summary
- Missing from supplied material
- Uncertain

Retrieve supporting passages for omitted concepts.

Allow students to restore individual concepts or automatically repair the summary within a selected word budget.

Show a before-and-after comparison.

Never fabricate missing information.

Preserve the original generated summary as a separate version.

Provide an explanation of why each additional concept was recommended.

## Testing requirements

Exercise all five concept states and exact-fit and insufficient budgets, reopen original and verify every restored quote. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-006. Exercise all five concept states and exact-fit and insufficient budgets, reopen original and verify every restored quote. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

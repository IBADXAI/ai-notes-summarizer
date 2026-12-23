# Phase 17 · Research evaluation (FR-018)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Replay comparable budgets and inputs, compute overlap, grounding, retrieval and latency measures, publish limitations. Expose dataset sizes, measured samples, methods, available models, actual timings and error inspection.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 16 and frozen test fixtures. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

evaluation/{evaluate_summaries.py,test_evaluation.py,data/}, frontend/src/Engine.tsx. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Keep annotated fixtures, run manifests and scores separate from user databases. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Replay comparable budgets and inputs, compute overlap, grounding, retrieval and latency measures, publish limitations.

## Frontend changes

Expose dataset sizes, measured samples, methods, available models, actual timings and error inspection. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Preserve the existing benchmark datasets and evaluation scripts.

Inspect the existing evaluation records and their actual results.

Create a professional model evaluation interface.

Display:

- Dataset names
- Dataset sources
- Dataset sizes
- Actual evaluated sample counts
- Model information
- Algorithm details
- ROUGE-1
- ROUGE-2
- ROUGE-L
- Compression ratio
- Topic coverage
- Source fidelity inspection
- Processing time
- Memory usage where available
- Evaluation limitations

Develop a reproducible comparison between:

1. Existing TF-IDF extractive summarization
2. Local LLM-assisted summarization where available
3. Proposed Nukta adaptive summarization

Use comparable input documents and equal output word budgets.

Implement additional research metrics:

- Syllabus concept coverage
- Important concept omission rate
- Citation correctness
- Unsupported claim rate
- Redundancy
- Processing latency
- Personalized priority coverage
- Retrieval Recall@K
- Mean Reciprocal Rank where appropriate

Create manually verifiable educational test fixtures with clearly labeled concepts and expected supporting passages.

Separate experimental test fixtures from real student performance data.

Design an optional consent-based student evaluation protocol comparing learning outcomes before and after using Nukta.

Do not fabricate human evaluation results.

Do not claim that ROUGE measures factual accuracy.

Do not claim that Nukta performs better until actual experimental results support that conclusion.

Create:

- `docs/RESEARCH_METHODOLOGY.md`
- `docs/ADAPTIVE_ALGORITHM.md`
- `docs/EVALUATION_REPORT.md`
- `docs/RESULTS_LIMITATIONS.md`

## Testing requirements

Reproduce five legacy scores, verify labeled passage ranks by hand and record unavailable models and missing human ratings. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-018. Reproduce five legacy scores, verify labeled passage ranks by hand and record unavailable models and missing human ratings. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

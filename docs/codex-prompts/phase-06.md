# Phase 06 · Adaptive selection (FR-007)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Renormalize observed inputs, reserve practice time, select high-coverage distinct sentences and return contribution breakdown. Compare baseline and personalized outputs under equal budgets with weight and time controls.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 05 and labeled concepts. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

backend/app/{extractive,summarizer}.py, evaluation/evaluate_summaries.py, frontend/src/SummaryWorkspace.tsx. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Record weights, available signals, budget, feedback and versioned run settings separately from fixtures. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Renormalize observed inputs, reserve practice time, select high-coverage distinct sentences and return contribution breakdown.

## Frontend changes

Compare baseline and personalized outputs under equal budgets with weight and time controls. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

This is a core research contribution of Nukta.

Develop a custom, explainable, reproducible adaptive summarization algorithm that combines syllabus importance, knowledge gaps, student weaknesses, historical exam occurrence, and available study time.

Implement topic priority scoring using:

P(i) = αS(i) + βG(i) + γW(i) + δE(i)

Where:

S(i) = Syllabus importance
G(i) = Missing information score
W(i) = Student weakness score
E(i) = Historical examination occurrence score
P(i) = Final topic priority

Initial configurable weights:

α = 0.30
β = 0.25
γ = 0.30
δ = 0.15

These are initial experimental parameters. Evaluate them before treating them as optimal.

Normalize all available input scores between zero and one.

Handle unavailable input signals by renormalizing the remaining weights.

Do not confuse missing assessment data with poor performance.

Implement a configurable reading-time budget.

Word budget = Available reading minutes × Estimated reading speed

Allow students to configure reading speed and reserve time for practice questions.

Use an appropriate budget-constrained sentence selection strategy that balances:

- Topic priority
- Sentence relevance
- Concept coverage
- Educational usefulness
- Source reliability
- Information redundancy
- Available word budget

Preserve essential definitions and necessary prerequisites.

Provide explanations for why each topic received its priority.

Support different personalized results for students studying the same source material.

Implement:

- Baseline summarization
- Adaptive summarization
- Comparison mode
- Configurable priority weights
- Student feedback
- Summary regeneration
- Research evaluation logging

Document the algorithm, formulas, pseudocode, complexity, assumptions, limitations, and experimental methodology.

Do not claim the algorithm is scientifically novel or superior without supporting evaluation.

## Testing requirements

Test absent vs zero signals, all unavailable, extreme weights, deterministic ties, zero budget, prerequisites and two contrasting learner profiles. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-007. Test absent vs zero signals, all unavailable, extreme weights, deterministic ties, zero budget, prerequisites and two contrasting learner profiles. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

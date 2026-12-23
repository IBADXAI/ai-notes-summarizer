# Phase 14 · Knowledge maps (FR-015)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Derive evidenced and tentative connections only across selected notebooks. Offer navigable graph, filters, zoom, accessible outline and export with evidence controls.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 13 and concept graph evidence. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

backend/app/{extractive,models}.py, frontend/src/{Dashboard,Engine}.tsx. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Add owner-scoped edges, supporting anchors, inference status and corrections. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Derive evidenced and tentative connections only across selected notebooks.

## Frontend changes

Offer navigable graph, filters, zoom, accessible outline and export with evidence controls. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Develop interactive concept visualization.

Extract important concepts and relationships from uploaded educational material.

Support:

- Hierarchical mind maps
- Interactive knowledge graphs
- Optional 3D visualization
- Topic expansion
- Node selection
- Zooming
- Panning
- Filtering
- Searching
- Source references
- Related definitions
- Connected concepts
- Prerequisite relationships
- Topic mastery coloring
- Weak concept highlighting

Use lightweight graph rendering.

Provide a 2D fallback and accessible text-based representation.

CROSS-SUBJECT KNOWLEDGE CONNECTIONS

Allow students to select multiple personal notebooks and discover related concepts across different subjects.

For example:

Machine Learning
Advanced Statistics
Knowledge Representation and Reasoning

Identify meaningful relationships such as:

- Probability and Bayesian Networks
- Regression and Statistics
- Decision Trees and Logical Rules
- Graph Theory and Search Algorithms

Distinguish source-supported relationships from inferred relationships.

Allow students to confirm, reject, or correct suggested connections.

Support export of knowledge maps as suitable local image or document formats.

## Testing requirements

Verify source vs inference labels, rejected links, keyboard navigation, removal and cross-account exclusions. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-015. Verify source vs inference labels, rejected links, keyboard navigation, removal and cross-account exclusions. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

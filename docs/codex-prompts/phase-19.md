# Phase 19 · Motion and visual QA (FR-020)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Keep progress tied to backend state and avoid duplicate requests. Unify durations, finite transitions, offscreen pauses, feedback and reduced-motion behavior.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 18 and stable navigation. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

frontend/src/{styles,scene,reading,workspace,engine,flashcards}.css, frontend/e2e/. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

No storage change beyond motion preference. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Keep progress tied to backend state and avoid duplicate requests.

## Frontend changes

Unify durations, finite transitions, offscreen pauses, feedback and reduced-motion behavior. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Implement a consistent motion design system.

Include:

- Smooth page transitions
- Sidebar transitions
- Navigation indicators
- Theme switching
- Notebook opening animation
- Interactive 3D upload folder
- Animated document insertion
- Summary generation animation
- Pages condensing into a summary
- Flashcard flipping
- Knowledge graph transitions
- Chart transitions
- Audio waveforms
- Button feedback
- Save confirmations
- Copy confirmations
- Modal transitions
- Loading skeletons

Use native CSS, Motion, GSAP, or suitable free libraries where appropriate.

Typical interface animations should take approximately 150–400ms.

More complex 3D transitions may take up to approximately 900ms.

Avoid continuous distracting animations.

Respect reduced-motion preferences.

Pause unnecessary rendering when components are hidden.

Optimize GPU and CPU usage.

Perform actual visual inspections using browser screenshots.

Review each screen in light mode and dark mode.

Fix layout inconsistencies, overflowing text, alignment problems, weak contrast, and inaccessible controls.

## Testing requirements

Inspect each route and dialog in both themes across seven widths, keyboard, axe, overflow and animation idle state. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-020. Inspect each route and dialog in both themes across seven widths, keyboard, axe, overflow and animation idle state. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

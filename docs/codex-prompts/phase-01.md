# Phase 01 · Identity and navigation (FR-002)

## Objective

Implement and verify this phase directly in the existing Nukta checkout. Retain authenticated endpoints and verify export wordmarks. Retain the existing hinged scene, meet both palettes, add Home and functional settings, keep unavailable tools hidden.

## Prerequisites

Read docs/PROJECT_STATUS.md, docs/SRS.md, the current schema and tests if present. Confirm 00 and current visual inventory. Check git status and protect unrelated changes. Compare current behavior to the scope before coding. Preserve all working paths and fixtures. Handle independent work if an optional dependency is missing.

## Relevant existing files

frontend/src/{Brand,StudyScene,AuthPage,Dashboard}.tsx, styles.css, scene.css, workspace.css, backend/app/exports.py. Trace their callers and tests from the repository root.

## Technical constraints

Retain React with strict TypeScript, Vite, FastAPI, SQLAlchemy and SQLite. Target CPU-only Windows with 16 GB RAM, lazy dependencies and one heavy job at a time. Treat input as inert text. Require authentication and owner filtering. Keep the pure Python fallback. Make a verified local backup before significant changes. Use disposable databases for testing.

## Database changes

Keep account and note storage unchanged. Maintain existing IDs, credentials, timestamps, API contracts and private ownership. Test migrations twice when applicable.

## Backend changes

Retain authenticated endpoints and verify export wordmarks.

## Frontend changes

Retain the existing hinged scene, meet both palettes, add Home and functional settings, keep unavailable tools hidden. Wire real backend results and provide accessible loading, error, empty, success and cancellation states as applicable. Never add mock metrics or inactive actions.

## Implementation requirements

Completely redesign the existing application into a distinctive, professionally designed educational platform.

The current purple interface, generic AI illustrations, repetitive cards, and excessive rounded elements must be replaced.

Create an original visual identity for Nukta.

The brand represents the essential point of knowledge.

Design an original scalable SVG logo incorporating a meaningful dot, folded paper, or minimal book geometry.

Update the favicon, application headers, authentication pages, browser titles, export branding, and documentation.

VISUAL DIRECTION

- Premium academic design
- Editorial typography
- Physical stationery inspiration
- Intentional asymmetry
- Balanced whitespace
- Thoughtful information hierarchy
- Subtle paper textures
- Thin borders
- Realistic shadows
- Functional visual details
- Consistent spacing

LIGHT THEME

Canvas #F6F4EE
Paper #FFFEFA
Primary navy #183153
Secondary navy #29486D
Terracotta #C65336
Primary text #202B38
Secondary text #626B72
Borders #DCD9D0
Soft blue #E4ECF4
Success #35765A

DARK THEME

Canvas #111820
Surface #19232E
Elevated surface #222F3D
Primary text #F2EFE7
Secondary text #AAB5C0
Accent #F18B68
Borders #344250

TYPOGRAPHY

- Newsreader or Lora for editorial headings
- Inter or DM Sans for interface elements
- Caveat for limited handwritten annotations
- JetBrains Mono for selected numerical information

Bundle fonts locally.

Avoid generic purple gradients, excessive glassmorphism, glowing elements, decorative sparkles, unnecessary badges, repetitive cards, oversized typography, and meaningless animations.

AUTHENTICATION EXPERIENCE

Create an interactive 3D academic scene containing:

- Hardcover Nukta notebook
- Layered paper pages
- Realistic book thickness
- Terracotta bookmark
- Pencil or pen
- Paper tabs
- Subtle graph-paper surface
- Realistic shadows
- Handwritten annotations

Implement:

- Cursor-responsive perspective
- Click-to-open notebook
- Book closing
- Page turning
- Example summary transformation
- Responsive mobile fallback

Use lightweight CSS 3D transforms, Three.js, or React Three Fiber where appropriate.

Create a professional application shell with navigation for:

- Home
- My Notebooks
- Ask Nukta
- Exam Intelligence
- Audio Studio
- Content Studio
- Viva Simulator
- Knowledge Exchange
- Learning Insights
- Settings

Expose navigation items as their corresponding features become functional.

Implement smooth transitions, accessible focus states, keyboard navigation, theme persistence, and responsive layouts.

Validate the interface at 1920x1080, 1440x900, 1366x768, 1024px, 768px, 390px, and 375px.

## Testing requirements

Inspect actual captures at seven widths, keyboard-only open/turn/close, theme reload, reduced motion, axe and export round trips. Follow docs/TEST_PLAN.md. Run relevant isolated pytest, evaluation, TypeScript, production build and browser checks. Inspect affected screens in a real browser. Fix regressions and rerun failures.

## Acceptance criteria

Every scoped behavior must work locally and match FR-002. Inspect actual captures at seven widths, keyboard-only open/turn/close, theme reload, reduced motion, axe and export round trips. Record evidence for each independently verified subset. Keep blocked or incomplete items open and describe precise causes.

## Completion checklist

- [ ] Recheck prerequisites, risks, consent and compatibility.
- [ ] Implement, integrate and test the scoped changes. Preserve existing assertions.
- [ ] Review screenshots, resource behavior and loopback-only requests. Repair failures and record reruns.
- [ ] Update technical docs, traceability, PROJECT_STATUS, CHANGELOG and handoff with exact results and pending cases.
- [ ] Review staged diff for secrets and unrelated changes. Make a clean local commit only. Continue in order when prerequisites hold.

## Zero-paid-API policy

No hosted AI, payment, commercial key, free-tier dependency, telemetry, remote assets, automatic model download, public sharing, deployment or push. No document, recording, derivative, database or personal data may leave the machine through an external service. Use only approved loopback routes, locally installed engines and free dependencies. Review redistribution terms. Ask before destructive work, large weights, private disclosure or external deployment. Never authorize a financial commitment.

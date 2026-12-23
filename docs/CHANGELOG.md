# Nukta change log

## 2026-12-23 · 01
- Renamed Workspace to Home. Preserved existing branded artwork, theme, export and study behavior. Used stable tab IDs and scrollable narrow navigation.
- Added per-account browser preferences for reading speed and snippet inclusion with a visible save disclosure. Added a browser-wide motion override that respects system preferences.
- Extended keyboard, storage, responsive and automated accessibility checks. No dependencies added.

## 2026-12-23 · 00
- Captured a reproducible pre-change baseline on the clean 871c0bd checkout, archived tracked source and verified a private database backup.
- Added a 30-section specification, architecture, ownership and API documentation, phase-specific acceptance scenarios and 24 standalone implementation prompts.
- Recorded the data, licensing, network and hardware constraints. No product data or benchmark changed.
- Added a test-only network guard and per-run Playwright database. The first guard also blocked Windows asyncio's internal loopback. Limited it to external destinations and reran tests.

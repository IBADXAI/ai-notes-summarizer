# Nukta verification and handover

Verified on 22 December 2026 in Windows PowerShell on an AMD Ryzen 5 7520U, with Python 3.15, Node 24 and local Google Chrome. See the [startup and demo guide](../README.md) for the exact commands.

## Screen review

| View | Desktop | Smaller screens |
| --- | --- | --- |
| Sign in | [Notebook](screenshots/login.png) · [Keyboard focus with book open](screenshots/open.png) | [Phone](screenshots/login-phone.png) |
| Create account | [Dark theme](screenshots/signup.png) | [Phone](screenshots/signup-phone.png) |
| Workspace | [Light](screenshots/workspace-1440.png) · [Dark](screenshots/workspace-dark.png) | [Tablet](screenshots/workspace-768.png) · [Phone](screenshots/workspace-390.png) |
| Summary and study | [Generated summary](screenshots/results.png) · [Source definition](screenshots/definition.png) | [Flashcards](screenshots/cards-phone.png) |
| Saved notes | [Grid view](screenshots/library.png) | |
| Pipeline and evaluation | [Summary generation](screenshots/pipeline.png) | [Individual sample](screenshots/pipeline-phone.png) |

Screenshots use test accounts and example material. Workspace widths checked for horizontal overflow were 1920, 1440, 1366, 1024, 768, 390 and 375 pixels. These are Chrome viewport simulations. Physical phone hardware and other browser engines were outside the test run.

## Checks

| Verification | Observed result |
| --- | --- |
| TypeScript and Vite | Standalone `tsc --noEmit` and `npm.cmd run build` passed. The full browser command also rebuilt the app. |
| API and algorithms | 31 backend tests passed. `pip check` found no broken requirements. |
| Evaluation | 5 tests passed. Re-scoring reproduced the checked-in predictions. All six evaluation edge checks passed. |
| Production preview | 15 Playwright suite tests passed, including the eight original tests. |
| Development | The five new study tests passed on Vite dev. The normal backend and browser proxy health endpoints returned HTTP 200. |
| Accessibility | The axe WCAG 2.0/2.1 A and AA rules found no violations in the checked states. Keyboard tests include notebook, tabs, card reveal, previous/next and nested Escape behavior. This is partial coverage, without a human screen-reader audit. |
| Runtime network | Browser listeners observed no requests outside loopback during monitored flows. No unexpected console errors or warnings were recorded in the instrumented success paths. The Ollama client used the existing fixed local transport. |

The backend tests use isolated SQLite files. Browser tests use `playwright.db` and generated accounts with Ollama disabled. Evaluation uses a temporary database. The app's normal SQLite file and private configuration were left in place.

PyMuPDF emits a Python 3.15 deprecation warning about `ByteString` and its future removal in Python 3.17. Node also printed a terminal color preference warning for Playwright. Neither prevented the tests from succeeding.

## Performance observations

- Final 239-word Machine Learning sample, medium bullets, direct calls to the existing Python summarizer. The local extractive median was **1.39 ms** over 21 runs. It retained 99 words in one chunk and produced eight terms. This measurement excludes document extraction, browser work and HTTP.
- One separate call with the installed **qwen2.5:7b** model reported the Ollama engine, one chunk, eight terms and **66.76 seconds** elapsed. Model load, available memory and other work can substantially affect time. No model was downloaded. For a fast demonstration, use the temporary offline environment setting in the README.
- The production build measured **88.43 kB** gzip for the entry JavaScript, **13.61 kB** for the dashboard chunk, **7.27 kB** for the teaching view and **1.91 kB** for study mode. These figures exclude CSS and fonts.
- One development-server run in headless Chrome at 1366 × 768 measured 942 ms to the load event. A 1.9-second notebook opening recorded 114 animation callbacks with median spacing of 16.7 ms and 95th percentile spacing of 16.9 ms. The browser reported zero active animations afterward. Callback timing does not measure frames presented on a physical display.

The [evaluation report](../evaluation/evaluation_report.md) documents the 300-record benchmark and the five scored sources. The scores describe overlap with references for the offline extractive engine. They cannot establish factual accuracy or generalize to the local model.

## Changed files

| Location | Files and purpose |
| --- | --- |
| Repository | `README.md` and `docs/verification.md` document usage and verification. The screen review links the captures in `docs/screenshots/`. |
| `backend/app/` | `__init__.py` and `main.py` identify Nukta. `exports.py` adds the wordmark, footer and editorial colors to local exports. |
| `backend/tests/` | `test_history.py` checks branding in PDF, DOCX and TXT alongside existing round-trip checks. |
| `evaluation/` | `evaluate_summaries.py` and `evaluation_report.md` use the new report title. Dataset, sampling, scoring and predictions are unchanged. |
| `frontend/` | `index.html`, `package.json`, `package-lock.json`, `playwright.config.ts`, `ILLUSTRATION.md` cover metadata, fonts, tests and artwork. |
| `frontend/public/` | Updated `mark.svg`. Added `books.svg`, `grain.svg` and `paper.svg`. Retired the old static `notebook.png` in favor of the hinged scene. |
| `frontend/src/` | Updated `main.tsx`, `AuthPage.tsx`, `Brand.tsx`, `Dashboard.tsx`, `DocumentWorkspace.tsx`, `SummaryWorkspace.tsx`, `SummaryView.tsx`, `SavedHistory.tsx`, `useSavedNotes.ts` and `styles.css`. |
| New components | `StudyScene.tsx`, `Flashcards.tsx`, `Engine.tsx` and `Modal.tsx`. New shared calculations in `metrics.ts`. |
| New styles | `scene.css`, `workspace.css`, `reading.css`, `flashcards.css` and `engine.css`. |
| `frontend/e2e/` | Added `accessibility.spec.ts`, `scene.spec.ts` and `study.spec.ts`. The original specifications are unchanged. |

New runtime packages are `@fontsource-variable/newsreader`, `@fontsource-variable/caveat` and `@fontsource-variable/jetbrains-mono`. Inter remains installed. The former Plus Jakarta Sans dependency was removed. The only new direct development dependency is `@axe-core/playwright`. No server dependency, inference API key, paid service, telemetry or deployment was introduced.

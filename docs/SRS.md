# Nukta · Software requirements specification

**Nukta — An Offline Adaptive Summarization and Personalized Learning System**

Revision 1 · 23 December 2026 · baseline 871c0bd · development edition

## 1. Introduction
Nukta is an intelligent academic learning and research platform. The [audit](AUDIT.md) describes what existed at intake. The [ledger](PROJECT_STATUS.md) is authoritative for delivery. Requirements below describe the target, including capabilities still under development.

## 2. Purpose
Give students a verifiable route from lecture material to revision, and give evaluators reproducible ways to check the system's claims. “Find the point. Keep what matters.”

## 3. Project scope
Retain the working notes application and evolve it into a local notebook, tutor and study workspace. Include offline exchange by manually approved packs. Exclude public hosting, external synchronization, model training on private content, paid services, billing and automatic weights.

## 4. Product vision
A learner can select their sources, see where a claim came from, identify which concepts need more work, and spend a chosen amount of time studying them. Every generated result identifies its evidence and limitations.

## 5. Problem statement
A shorter text can omit examinable prerequisites. Lecture sources can themselves be incomplete. Students need to distinguish omissions, gaps in supplied material and weaknesses supported by assessment evidence. Remote processing also introduces connectivity, cost and privacy constraints.

## 6. Proposed solution
Preserve the deterministic extractive baseline. Build consent-based private notebooks, indexed passages and source-linked summaries. Add transparent concept comparison, priority scoring, retrieval and assessment feedback. Gate optional language and audio engines on installed capabilities. Share only explicitly reviewed artifacts.

## 7. Stakeholders
Students control their material. Teachers validate questions and supplied answers. Researchers and viva panels inspect algorithms and outcomes. Developers own migrations and reliability. Institutional administrators and rights holders review privacy, licensing and distribution boundaries.

## 8. User classes
A guest may register or sign in. A local account owns private learning material. A contributor additionally consents per shared item. A reviewer may inspect only approved snapshots. Future teacher and campus roles require explicit authorization. Local machine administrators can access local files outside application permissions.

## 9. Functional requirements
Each identifier incorporates the detailed implementation requirements in its linked annex, including file types, modes, status lists and acceptance tests. The existing login, revocation, preview, generation, saved history and export paths are mandatory regressions throughout. B denotes baseline coverage of part or all of the objective. P denotes new scope.

|ID|Origin|Required outcome|
|---|---|---|
|[FR-001](codex-prompts/phase-00.md)|P|**Audit and requirements**. Trace routes, model transport and evaluation records. Inventory components, assets, local storage and browser checks.|
|[FR-002](codex-prompts/phase-01.md)|B + P|**Identity and navigation**. Retain authenticated endpoints and verify export wordmarks. Retain the existing hinged scene, meet both palettes, add Home and functional settings, keep unavailable tools hidden.|
|[FR-003](codex-prompts/phase-02.md)|B + P|**Persistence and jobs**. Provide a single heavy worker, interruption recovery, resource limits, owner-only paging, cancellation and retry. Show real job state and recovery actions with explicit storage consent.|
|[FR-004](codex-prompts/phase-03.md)|B + P|**Private notebooks**. Validate batches, deduplicate per owner, segment by source structure, gate OCR and transcription on installed engines. Build searchable notebook and multi-select reader, progress, correction and removal flows.|
|[FR-005](codex-prompts/phase-04.md)|P|**Ask Nukta**. Combine lexical and cosine ranking, bind IDs before streaming, reject ungrounded answers and ignore document instructions. Let students select sources, ask follow-ups, search history and jump to highlighted evidence.|
|[FR-006](codex-prompts/phase-05.md)|B + P|**Summary repair**. Classify coverage against outline and original, retrieve omissions and repair within the word limit. Present styles, original, counts, timings, notes, comparisons and individual restore controls.|
|[FR-007](codex-prompts/phase-06.md)|P|**Adaptive selection**. Renormalize observed inputs, reserve practice time, select high-coverage distinct sentences and return contribution breakdown. Compare baseline and personalized outputs under equal budgets with weight and time controls.|
|[FR-008](codex-prompts/phase-07.md)|P|**Exam intelligence**. Classify historical questions, match topics to evidence and schedule revision under the budget. Show separate source, summary and demonstrated coverage, editable topics, countdown and mock exam.|
|[FR-009](codex-prompts/phase-08.md)|P|**Learning and assessments**. Grade supported question types, compute recency and minimum evidence thresholds, update adaptive inputs. Build timed, mixed and targeted sessions with feedback modes and history reset.|
|[FR-010](codex-prompts/phase-09.md)|B + P|**Spaced repetition**. Implement a documented scheduler with injected clock and transactional review events. Extend existing stack with editing, swipe, due queue, four ratings and session report.|
|[FR-011](codex-prompts/phase-10.md)|P|**Practice viva**. Treat uploaded code as inert text, score concepts, adapt difficulty and expose reference answers. Offer tutor and examiner modes, language choices only with quality evidence, time, marks and challenge review.|
|[FR-012](codex-prompts/phase-11.md)|P|**Audio Studio**. Validate scripts, serialize TTS, normalize chapters and encode real MP3 with cleanup on cancel. Provide script editing, installed voice controls, transcript seeking and library export.|
|[FR-013](codex-prompts/phase-12.md)|P|**Voice dialogue**. Use bounded local transcription and mutual exclusion with synthesis and model generation. Require push-to-talk, display live recording, edit transcript, interrupt speech and fall back to text.|
|[FR-014](codex-prompts/phase-13.md)|P|**Content Studio**. Generate structured study materials and slides, validate citations, chart values and package contents. Offer course details, templates, customizable slide count, edit and preview before download.|
|[FR-015](codex-prompts/phase-14.md)|P|**Knowledge maps**. Derive evidenced and tentative connections only across selected notebooks. Offer navigable graph, filters, zoom, accessible outline and export with evidence controls.|
|[FR-016](codex-prompts/phase-15.md)|P|**Knowledge Exchange**. Validate bounded packs, flag identifiers and conflicts, exclude private vectors and compute transparent quality factors. Preview exact payload and rights, accept or reject each supplement and explain offline revocation limits.|
|[FR-017](codex-prompts/phase-16.md)|B + P|**Learning Insights**. Aggregate real events with explicit denominators and export weekly and monthly reports. Add interactive filtered local charts, comparisons, formulas and empty states.|
|[FR-018](codex-prompts/phase-17.md)|B + P|**Research evaluation**. Replay comparable budgets and inputs, compute overlap, grounding, retrieval and latency measures, publish limitations. Expose dataset sizes, measured samples, methods, available models, actual timings and error inspection.|
|[FR-019](codex-prompts/phase-18.md)|B + P|**How Nukta Works**. Expose bounded examples tied to actual algorithm versions and observed capabilities. Extend seven existing stages into an interactive walkthrough with formulas and limitations.|
|[FR-020](codex-prompts/phase-19.md)|B + P|**Motion and visual QA**. Keep progress tied to backend state and avoid duplicate requests. Unify durations, finite transitions, offscreen pauses, feedback and reduced-motion behavior.|
|[FR-021](codex-prompts/phase-20.md)|B + P|**Security and privacy**. Review sessions, origin, rate and request limits, media parsing, logs, account export and deletion. Add granular controls with precise consequences, cancellation and confirmation.|
|[FR-022](codex-prompts/phase-21.md)|P|**Windows packaging**. Launch and stop owned loopback process, check health and installed engines, keep development entitlements open. Add first-run location, storage, version, models and recovery controls.|
|[FR-023](codex-prompts/phase-22.md)|B + P|**Regression and performance**. Automate edge formats, scoring, media decode, queue interruption and resource measurements. Automate the full student journey including cross-account denial and offline browser checks.|
|[FR-024](codex-prompts/phase-23.md)|B + P|**Delivery and viva**. Document reproducible install, startup, recovery, privacy limits and build steps. Publish local user and viva walkthrough using the real sample, disclose unavailable functionality.|

## 10. Non-functional requirements
|ID|Constraint|Verification|
|---|---|---|
|NFR-001|Preserve private data and working contracts through versioned upgrades and verified recovery.|Migrate a disposable copy twice and reopen original account and note with unchanged identity, content and dates.|
|NFR-002|Keep processing local and free of paid services, external telemetry and model pulls.|Exercise auth, upload, generation, export and study with outbound requests monitored and Ollama disabled. Reject remote model aliases.|
|NFR-003|Require a current owner on every private operation and informed consent for retained material.|Exercise two accounts plus a guest on every new endpoint. Inspect sharing bytes and deletion cascades.|
|NFR-004|Remain useful on the CPU without a model. Bound memory, CPU, concurrency, text sizes and time.|Record timings and working set on target hardware. Stress a large input, cancel a job and verify capacity recovers.|
|NFR-005|Support keyboard, responsive themes, motion reduction and comprehensible errors.|Run axe and keyboard journeys, inspect both themes and seven widths. Include assistive technology review before release.|
|NFR-006|Tie educational claims to verifiable evidence, identify uncertainty and preserve versions.|Inspect quoted spans against source IDs, remove evidence and confirm abstention. No fabricated scores.|
|NFR-007|Reproduce research and distinguish evidence from speculation.|Record versioned inputs, budgets, actual engines, outputs, latency and sample counts. Separate human protocols.|
|NFR-008|Ship only redistributable, verified components with notices and no private files.|Inventory final artifacts, inspect archive and test an offline clean install with no preexisting account or weights.|
|NFR-009|Recover interrupted tasks safely with explicit states, no accidental replay and bounded retention.|Interrupt during processing, restart, retry once, cancel and purge while checking other owners.|
|NFR-010|Limit optional installations to informed choices.|Show installed state, verified license, download bytes, disk use, memory and device fit before explicit consent. Exercise refusal without a request.|

## 11. System architecture
The browser uses a same-origin proxy to a loopback API. FastAPI enforces session and resource ownership. Only service modules can read the database or invoke approved local engines. Model text cannot select tools, filesystem paths or network targets. See [diagrams](ARCHITECTURE.md).

## 12. Hardware requirements
Reference system is Lenovo IdeaPad Slim 3 15AMN8, Ryzen 5 7520U (4 cores, 8 threads), 16 GB LPDDR5, Radeon 610M integrated graphics, 512 GB NVMe and 64-bit Windows. The CPU path must remain independently usable. Disk capacity depends on retained material, snapshots, voices and installed weights.

## 13. Software requirements
Use the installed Python 3.15 and Node 24 toolchain or retest a compatible environment. Keep React, TypeScript, Tailwind, Vite, FastAPI, SQLAlchemy and SQLite. Pin Python dependencies and use the npm lock. Chrome runs local Playwright tests. See [model requirements](MODEL_REQUIREMENTS.md) and the [register](DEPENDENCY_LICENSES.md).

## 14. AI and NLP requirements
Normalize Unicode, preserve structure, segment into bounded passages, rank and quote sources. Verify IDs against selected owner-scoped evidence. On invalid local model output restart from the full source. Treat instructions in all source data as inert. When evidence is absent say so. An omission has evidence in the material. A missing topic has no verified supporting passage there.

For topic i use P(i) = Σ wⱼxᵢⱼ / Σ wⱼ over available normalized signals only. Initial weights for syllabus, gap, weakness and past frequency are 0.30, 0.25, 0.30 and 0.15. Missing attempts give an absent signal. If the denominator is zero, fall back to plain relevance with a visible reason. Budget = floor(max(0, minutes − practice minutes) × reading speed). Rank under this budget with prerequisite, definition, evidence and redundancy checks. Explain each contribution and retain original output. No superiority claim follows from the formula.

## 15. Database requirements
Preserve account IDs, hashes, active session semantics, summary timestamps and content. Snapshot before schema changes, validate after upgrades, fail closed on newer schema and provide non-overwriting recovery. Enforce owner predicates before retrieval and before exporting. Model resource lifetimes and cascades explicitly. See [schema](DATABASE_SCHEMA.md).

## 16. API specifications
[API reference](API_REFERENCE.md) distinguishes shipped paths from design. Use strict typed requests with bounded input, machine-readable states and safe detail strings. Return 401 to guests, 404 for unavailable private IDs and 422 for invalid content. Preserve existing successful response shapes.

## 17. User stories
- A commuter can paste notes with the network disconnected, review the extracted text and save a short summary.
- An exam candidate can select two lectures and an outline, inspect missing topics and restore an omitted definition within ten minutes of reading.
- A researcher can reproduce baseline scores without submitting student data to an external system.
- A contributor can inspect the exact concept being shared, remove identifiers and later revoke future access.

## 18. Use cases
|Use case|Precondition and normal flow|Alternative and outcome|
|---|---|---|
|UC1 Quick study|Signed-in student previews a readable source, generates bullets, saves and reopens a note.|Invalid upload leaves no saved document. Missing model invokes the baseline.|
|UC2 Evidence|Owner explicitly stores selected sources, asks a question and follows a link to a highlighted original passage.|Unselected, unrelated or deleted sources cannot support an answer.|
|UC3 Revision|Student checks outline, supplies a budget, compares versions and completes an evidence-linked assessment.|Without assessment history, omit weakness. Preserve the original if no repair fits.|
|UC4 Audio|Student edits the script, selects a local voice and seeks via a timed transcript.|Missing encoder prevents MP3 export. Cancel removes partial output.|
|UC5 Exchange|Owner previews a scrubbed concept and confirms rights. Recipient validates the pack and chooses each addition.|Reject malformed input. Withdrawal cannot erase independent copies.|
|UC6 Recovery|Operator stops the service, restores a verified snapshot into a new location and checks login.|Reject invalid or incompatible input and retain the original.|

## 19. Acceptance criteria
Each phase must pass its [scenario](REQUIREMENTS_TRACEABILITY.md), applicable non-functional checks and prior regressions. Every linked requirement stays open while a mandatory subcase is absent. Report passing, failing, skipped and blocked separately. Demonstrate with real synthetic fixtures, including a second account and no network.

## 20. Security requirements
Use bcrypt and expiring revocable sessions with HttpOnly and strict same-site cookies, matched origins, appropriate Secure flag, input caps and rate limits. Reject executable or mislabeled data, unsafe archives and untrusted paths. Escape generated material. Keep credentials, raw prompts and private filenames out of logs and Git. Test every private identifier through a different session.

## 21. Privacy requirements
Transient preview by default. Explain retained snippets, queued inputs and stored documents before consent. Offer deletion and export, separate raw microphone opt-in, local storage protection and independently authorized sharing snapshots. Restrict backups as carefully as live data. No outbound telemetry.

## 22. Offline functionality
Start with preinstalled dependencies and loopback only. Register, read, summarize, study and export without Internet or a GPU. Report missing OCR, voice and language capabilities independently. Optional installation requires an explicit choice. See [policy](ZERO_COST_POLICY.md).

## 23. Performance requirements
Use a single heavy workload by default, configurable threads and memory limits, chunking, incremental owner-scoped indexes, lazy loading, cancellation, bounded caches and cleanup. Stream long answers with verified citations. Measure cold and warm wall time and peak memory separately with workload, hardware and settings recorded. Do not infer a latency guarantee from a sample.

## 24. Accessibility requirements
Target WCAG 2.1 AA. Require keyboard-visible focus, usable dialogs, text alternatives, status announcements, persistent themes, OS reduced motion and small-screen navigation. Inspect 1920×1080, 1440×900, 1366×768, 1024, 768, 390 and 375 pixel widths in both themes.

## 25. Error handling
Explain empty input, unsupported types, over-limit data, unreadable scans, expiration and local engine outages without echoing private values. Abort stale requests. Make retries explicit and idempotent where possible. Distinguish queued, processing, completed, failed, cancelled and interrupted. Never present partial work as complete.

## 26. Testing strategy
Use [isolated backend and browser suites](TEST_PLAN.md), deterministic clocks, adversarial fixtures, restore rehearsals and manual inspection. Test both approved loopback model transport and model-free paths. No production writes during verification.

## 27. Evaluation methodology
Preserve the frozen benchmark and five scored samples. Compare equal word budgets on identical inputs. Record ROUGE-1/2/L F1, retained words, topic and priority coverage, omissions, citation and claim checks, redundancy, latency, memory, Recall@K and reciprocal rank against labeled passages. Inspect factuality independently. Any student pre/post study needs informed consent, withdrawal, a control condition and a prespecified rubric.

## 28. Commercialization requirements
Keep all features open in development. Design Free, Pro and Campus entitlements offline without billing. Require documented model, dataset, asset and code rights, privacy review, installer and recovery evidence before release. No commercial clearance is inferred from local use.

## 29. Technical limitations
See [audit](AUDIT.md) for intake constraints. Ranking may lose context, an extract can mislead, OCR and translations need validation, and a local account boundary does not encrypt disk contents. Offline exports cannot be recalled remotely.

## 30. Future enhancements
After evidence and rights review, consider verified language packs, optional graph acceleration and a separately approved institutional deployment design. Keep synchronization and external serving disabled.

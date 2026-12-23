# Technical audit · 23 December 2026

Starting point 871c0bd on main, clean Git index and worktree. The repository already contained the Nukta redesign, local fonts, hinged notebook, real sample, study mode, evaluation UI and prior [screen review](verification.md). Replacing these would lose tested behavior.

## Baseline evidence

Ran in a temporary archive of HEAD with the existing virtual environment and node_modules linked in. Test databases were disposable. Inspected only schema and integrity in the local app database, opened read-only. Its three application tables matched the ORM fields, user_version was 0 and quick_check returned ok. An SQLite online backup outside the repo passed integrity_check. A source archive at the same revision excludes ignored data and secrets.

|Check|Observed|
|---|---|
|Python 3.15.0, Node 24.21.0|Installed toolchain, npm ls --depth=0 clean and pip check clean|
|pytest in backend|31 passed in 11.25 s|
|pytest evaluation|5 passed in 3.75 s|
|tsc --noEmit, npm run build|Passed including strict checking and production bundling|
|Playwright preview in Chrome|15 passed in 42.0 s, including axe, local requests, study flows and seven workspace widths|
|Failures, skips, environmental blocks in those suites|0, 0, 0. PyMuPDF ByteString deprecation and Node color warnings observed.|

No dedicated lint script was configured. The run did not invoke real model generation or acquire new data. These timings include suite overhead.

## Findings by layer

|Area|Working at intake|Risks and action|
|---|---|---|
|React shell|main.tsx rechecks session on focus and every visible minute. AuthPage and StudyScene support keyboard login, theme persistence and an authored biology page turn. Dashboard lazy-loads the pipeline. Brand and four local fonts already match the brief.|Navigation uses numeric positions and a three-tab mobile layout. Add Home and settings without displacing working library and pipeline. Extend responsive checks to new tabs.|
|Input|DocumentWorkspace, useTextPreview and documents.py use one authenticated preview endpoint with abort, debounce, 10 MiB limit, Unicode normalization, serialized PDF parsing and DOCX expansion cap. Sample passes through the same path.|One source at a time. Cleaning discards precise page/paragraph anchors. No consented full-text store, OCR, PPTX, audio or incremental index. Multipart spooling begins before endpoint size validation.|
|Generation|SummaryWorkspace supports three lengths and two formats. summarizer.py bounds sentences to 55 words and 500 characters. Chunks use max(words, ceil(bytes/9)), 1200 units with up to 150 repeated. Reduction keeps at most ten passages per 300-unit digest. extractive.py uses log TF, smoothed IDF, recurring terms, title, length and position, with Jaccard filtering above 0.8.|English heuristics, early reduction and fixed count caps can lose rare definitions and context. Glossary excerpts may be incomplete. Missing citations, adaptive scoring, retrieval, revisions and independent factuality checks.|
|Model and performance|ollama.py checks a named GGUF via fixed loopback, narrows candidates and validates integer IDs. Failed calls restart from full input using Python. No model dependency for core use.|Client abort can leave synchronous inference active. No global scheduling, per-user budgets, memory guard, task recovery or stream. Long requests and multiple copies of large text may pressure RAM. Model daemon is a separate trust boundary.|
|Reader and history|SummaryView renders plain text, source comparison, terms, copy, save, rename and estimates at 200 wpm. SavedHistory, useSavedNotes and summaries.py support private CRUD, search, ordering and PDF, DOCX, TXT export. exports.py escapes report text and locks shared font handling.|Full account list goes to browser. Saved sources limited to a 500-character snippet. Counts and source metadata are client-supplied. Edited text can stale metrics. Local PDF fonts vary. No server-side search or history pagination at intake.|
|Learning|Flashcards supports flipping, learning, review, navigation and shuffle. Engine teaches seven steps and imports recorded JSON.|No persistent reviews, mastery estimates, feedback loop, assessments, audio, viva, graph or exchange. Dashboard statistics cover saved notes only.|
|Authentication and storage|bcrypt, signed HS256 cookie with revocable session row, strict SameSite, matching-origin check, private ownership predicates and cascading ORM declarations. Sensitive validation errors filtered.|HTTP loopback cookie defaults to Secure off. Missing Origin allowed for CLI. No rate limiting, account export/deletion or at-rest encryption. Legacy ALTER statements add fields without a schema version or backup. Existence of legacy constraints requires separate checking.|
|QA and delivery|API fixtures, synthetic Playwright accounts, recorded predictions, evaluation report and screenshots.|Previous browser config reused playwright.db. Missing restore, crash, concurrent workload, account-switch, media and package tests. No installer or release manifest. PyMuPDF, model and dataset rights require review.|

## Evaluation boundary

build_benchmark.py is separate development tooling. Frozen test records comprise 200 SciTLDR abstracts and 100 arXiv papers. evaluate_summaries.py selects three and two respectively by sorted length and ID. The [recorded report](../evaluation/evaluation_report.md) shows macro ROUGE-1/2/L F1 of 0.2516 / 0.0876 / 0.1566 and mean retained fraction 37.34%. The five tests include rescoring stored outputs. No new human ratings, adaptive comparison or model benchmark was run. Overlap cannot prove accuracy. Preserve benchmark.json, dataset_stats.json and predictions.json.

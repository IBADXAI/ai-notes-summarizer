# Test plan

## Reproduction on Windows

Use the installed backend environment, npm lockfile and local Chrome. Run from the repository root. No dataset rebuild or Ollama is needed.

```powershell
backend\.venv\Scripts\python.exe -m pip check
backend\.venv\Scripts\python.exe -m pytest -q evaluation
Push-Location backend
.\.venv\Scripts\python.exe -m pytest -q
Pop-Location
Push-Location frontend
npm.cmd ls --depth=0
.\node_modules\.bin\tsc.cmd --noEmit
npm.cmd run test:e2e
Pop-Location
```

The browser script runs the production build first. Reserve ports 5174 and 8001. For dev-mode replay use NUKTA_DEV_TEST=1. Use disposable paths, generated synthetic accounts and a random testing secret. Do not point Playwright at a personal server. Preserve the checked-in predictions. To regenerate, use a separate working copy and compare outputs by ID.

## Test layers

|Layer|Positive and negative cases|
|---|---|
|Services|Unicode cleanup, DOCX order and expansion, PDF locks, malformed uploads, duplicate detection, bounded chunks, repeatable rank, invalid model output, timeouts and fallback|
|API|Registration, remember-me, expiration, revocation, cross-origin mutation, two owners, missing and stale IDs, pagination, cancellation, retry, delete, download MIME and document round trip|
|Data|Fresh, original and intermediate schemas, two startups, interrupted upgrade, unexpected version, validated backup, separate restore, log in and compare records, foreign keys and cascades|
|Research|Same labeled inputs and budgets, explicit missing signals, known ranks and citations, recomputed metrics, no unsupported claims or invented outcomes|
|Browser|Real backend flows with monitored requests. Test empty, busy, error and success states, tab order, focus, Escape, arrows, theme persistence, narrow layouts, both motion settings and axe|
|Media|Missing engines, permission refused, cancellation, two voices, decoder inspection of MP3 and chapters, transcript timing, seek, resume, deletion and cleanup|
|Resources|Log host, versions, settings, cold and warm timings, peak working set and idle CPU, repeated small and large documents, concurrency and cancellation latency|
|Distribution|Inspect manifest and notices. Install offline in a clean profile, choose second drive, run, restart, back up, recover and uninstall while retaining data|

## End-to-end gate

The [phase 22 test inventory](codex-prompts/phase-22.md) defines all 23 ordered actions. Retain tests for current functionality during additions. Use a known lecture and outline with one omitted and one absent topic, two disjoint accounts and a reviewed exchange item. Verify a real downloaded file with a decoder/parser, reauthenticate after logout, then repeat with outbound network blocked. Record cases without implementations as pending. A skipped or unavailable case cannot count as a pass.

Every phase records commands, counts, screenshots reviewed, warnings and fixes in the status ledger. The [intake evidence](AUDIT.md) and [earlier verification](verification.md) are dated separately.
### Research replay

Run the [isolated replay](EVALUATION_REPORT.md) in a separate output location. Compare the five published records without rewriting them. Check all synthetic concept labels and query ranks, including misses and absent topics. Compare scores with their respective denominators. Check the model status independently and exclude missing arms. No user data is required.

### Motion and layout review

Run `npm.cmd run test:visual` in frontend with the ordinary browser suite stopped. It shares the isolated test ports. The separate Playwright configuration captures login, signup, fourteen dashboard tabs and representative states of each reusable application dialog. Review the contact sheets and individual viewport JPEGs under test-results before running the next suite. The top row uses the light theme and the bottom row uses dark. Widths descend from 1920 to 1440, 1366, 1024, 768, 390 and 375 CSS pixels. Images are downsampled for review. Compare document and dialog widths at every size. Axe runs at 1366 light and 375 dark for each state. `NUKTA_VISUAL_TARGET` can limit a diagnostic rerun to comma-separated capture names. Leave it unset for full verification.

The standard browser suite includes motion.spec.ts. Hold one actual summary request, check the paused state after keyboard navigation and wait for visual activity to stop before allowing the response through. Test reduced motion via both the device and Settings. Confirm that pending text and cancellation stay usable with motion disabled. The summary folds once, progress text follows request state and the waveform follows the media clock. Short feedback takes 180 ms, panel reveals 320 ms and the notebook and page folds 800 ms. CSS duration tokens live in styles.css. Browser simulation cannot certify assistive technology or physical devices.

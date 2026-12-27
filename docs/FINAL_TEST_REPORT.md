# Final academic test report

Verified on Windows x64 with Python 3.15, Node.js 24 and local Chrome. Tests used disposable databases and synthetic files. The academic server ran on loopback with Ollama disabled.

|Check|Result|
|---|---|
|Backend pytest|119 passed. Includes long-paragraph citation regression, database restore, OCR, permission controls, exports and FFmpeg decode of full and chapter MP3s.|
|Evaluation pytest|10 passed. All five stored predictions reproduced exactly. Labeled comparison and retrieval results matched.|
|Python package consistency|pip check passed.|
|Production frontend|Strict TypeScript and Vite build passed.|
|Standard Chrome suite|33 passed, four skipped. Skips cover the deferred Viva, Exchange and two voice dialogue tests. No failures.|
|Student workflow|Registered, created a notebook, uploaded a lecture and syllabus, viewed extracted text, generated and saved a summary, verified an Ask citation, identified an unsupported topic, graded two answers, reopened the note and checked downloaded PDF bytes. External page requests were blocked and none were attempted.|
|Additional browser checks|English MP3 playback and downloads, slide export, card ratings, privacy export, map evidence, subject-filtered Ask saves and representative keyboard, accessibility and mobile flows. Reviewed the Chrome capture of completed assessment.|
|Clean archive rehearsal|Extracted source at code checkpoint 72d99ce into a fresh folder. Installed Python packages with --no-index and npm packages with --offline. pip check, TypeScript, production build and one Chrome student-workflow test passed. Final delivery adds documentation to that same tested code.|
|Warnings|PyMuPDF uses a Python typing name marked for future deprecation. Playwright reported the NO_COLOR/FORCE_COLOR environment warning.|

## Reproduce

Run backend and evaluation pytest and the frontend E2E command from an installed checkout. Chrome and optional English speech dependencies are needed to reproduce the audio results.

~~~powershell
backend\.venv\Scripts\python.exe -m pip check
backend\.venv\Scripts\python.exe -m pytest -q evaluation
Push-Location backend
.\.venv\Scripts\python.exe -m pytest -q -rs
Pop-Location
Push-Location frontend
$env:VITE_NUKTA_EXPERIMENTAL = '0'
npm.cmd run test:e2e -- --workers=2
Pop-Location
~~~

The older seven-width visual matrix and desktop results are historical evidence. This submission uses the Chrome workflow and retained regression suite. Live inference, physical microphone capture, handwriting, long lecture audio and the commercial installer were outside the academic release checks. The study metrics use the included [research evidence](EVALUATION_REPORT.md), whose limits are documented separately.

Delivery uses a Git source archive. It contains the synthetic samples, lockfile and Python dependency pins, benchmark evidence and guides. Runtime environments, generated build files, databases, private files and large weights are excluded. The included .env.example has an empty signing key field.

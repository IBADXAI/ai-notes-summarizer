# NUKTA Academic v1.0 test report

27 December 2026 · Windows x64 · Python 3.15 · Node.js 24 · Chrome

|Check|Final evidence|
|---|---|
|Backend pytest|121 passed. Includes PDF, DOCX, PPTX and TXT parsing, long-paragraph citation, owner boundaries, academic route restrictions, data after restart, grading, exports and real English MP3 decoding.|
|Evaluation pytest|10 passed. Replayed all five published predictions and compared the labeled educational fixture results.|
|TypeScript and Vite|Production build passed through START_NUKTA.bat.|
|Academic browser|One end-to-end test passed. Registered, imported and opened two text files, generated standard and adaptive summaries, repaired an omission, validated PDF/DOCX/TXT downloads, checked a quotation and abstention, graded MCQs, generated and reviewed flashcards, played, paused and downloaded MP3, switched to a 375 px dark layout, signed out and signed back in and deleted a source.|
|Windows startup|Playwright invoked the root batch file with an isolated database. It built the frontend, started a healthy server and loaded its same-origin production UI. The test used --no-browser to launch its own Chrome context. The ordinary launcher opens the URL after health checks.|
|Offline operation|The browser intercepted requests to other origins and none were attempted. Backend tests block outbound sockets. The academic API forces local extractive summarization.|
|Dependencies|pip check passed. JavaScript resolves using the lockfile.|
|Skipped and deferred|The focused browser run collects only the academic journey. Earlier advanced browser scenarios were outside this run. Actual microphone, live model inference and installer lifecycle are deferred.|
|Resolved during testing|Restored lifespan startup for development jobs, enabled the quiz form without an exam plan and scoped the dashboard locator to the visible panel.|
|Warnings|The toolchain reported PyMuPDF's future Python typing deprecation and a Vite mixed static/dynamic flashcard import warning. Builds and tests completed.|

## Reproduce on Windows

Install first using the README. The test server uses a new temporary database.

~~~powershell
backend\.venv\Scripts\python.exe -m pip check
backend\.venv\Scripts\python.exe -m pytest -q evaluation
Push-Location backend
.\.venv\Scripts\python.exe -m pytest -q -rs
Pop-Location
Push-Location frontend
$env:NUKTA_TEST_LAUNCHER = '1'
$env:NUKTA_VERIFY_AUDIO = '1'
.\node_modules\.bin\playwright.cmd test --workers=1
Pop-Location
~~~

Set NUKTA_VERIFY_AUDIO to 0 when no English desktop voice or MP3 encoder is present. The default app then shows five sections. Use the [evaluation report](EVALUATION_REPORT.md) for measured scores and the [limitations](RESULTS_LIMITATIONS.md) for interpretation.

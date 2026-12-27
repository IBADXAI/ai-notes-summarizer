# Developer guide

The React and TypeScript frontend uses the same-origin Vite proxy to FastAPI. SQLAlchemy resolves private objects by user or by owned notebook. SQLite revision 14 stores application data. The academic release keeps that schema. Use [architecture](ARCHITECTURE.md), [API reference](API_REFERENCE.md) and local OpenAPI for implementation details.

|Entry point|Code|
|---|---|
|Import, preview and chunking|backend/app/ingestion.py, documents.py, notebooks.py|
|Summary, coverage and revision|backend/app/summarizer.py, extractive.py, repair.py, adaptive.py|
|Ask and evidence|backend/app/chat.py, retrieval.py, frontend/src/Ask.tsx|
|Exam and progress|backend/app/exam.py, questions.py, learning.py, quiz.py, insights.py|
|Exports and generated materials|backend/app/exports.py, content.py, publishing.py|
|Sessions, account controls and recovery|backend/app/auth.py, privacy.py, backup.py|
|UI availability|frontend/src/features.ts and Dashboard.tsx|

Run the commands in the [final test report](FINAL_TEST_REPORT.md) against synthetic fixtures. Use a clean build when validating UI flags. Start the API with access logging disabled as shown in the [installation guide](INSTALLATION_GUIDE.md).

## Academic edition

The default build hides the graded Viva Simulator, Knowledge Exchange, live dictation, spoken chat answers, local model ranking and WAV import. The Viva grader can award full marks to reversed statements with the same terms. Its implementation and data are preserved. The oral defence guide is separate. Audio Studio offers English desktop voices. Existing experimental paths remain in source and can be inspected in a local development build with VITE_NUKTA_EXPERIMENTAL=1. The academic startup leaves inference disabled. Handwriting, Urdu speech, model downloads, installer lifecycle and commercial licensing are deferred.

Existing passages stay unchanged. Import a separate copy of a source to apply the new boundaries while keeping earlier citations and data intact. The earlier Ask notes have no verified notebook association. Leave their original records unlinked. Learning Insights includes new Ask saves under the actual notebook subject.

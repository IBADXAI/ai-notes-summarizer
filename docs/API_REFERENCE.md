# Local API reference

## Adaptive comparison

POST /api/summarize/adaptive takes authenticated text, minutes, practice, speed, optional weights and signals, and optional unverified_ocr_lines. Each signal has a topic and nullable syllabus, weakness and exam numbers in [0,1]. The response includes algorithm, source_sha256, budget, priorities, baseline, adaptive and elapsed_ms. The two draft objects return selected items and word counts. No automatic storage occurs. See [algorithm](ADAPTIVE_ALGORITHM.md).

## Coverage and revision · revision 4

POST /api/summarize/review requires an active owner, text (up to 2 million characters), original (generated summary), budget (1–10000 words) and optional topics (up to 40 labels). Use mode repair, topic, definitions, formulas, executive, exam or chapters. For repair, restore [] inspects only, null considers all supported omissions and a list applies the requested order. The response includes concepts with state, reason and evidence, selected items with original lines and sections, original_words and words. This endpoint is transient. A budget too small to preserve the original returns 422.

SummaryCreate also accepts original_content, personal_notes and duration_ms. Only personal_notes may be edited alongside the existing title and content update fields. Exporters exclude original content and annotations. For notebook drafts /selection now supplies line-to-source references.

## Ask Nukta · revision 3

Under /api/notebooks/{id}/conversations, GET returns up to 100 most recent owned threads, with optional search across question text. GET /{thread_id} returns selected source IDs and chronological turns. DELETE /{thread_id} deletes only the chat. POST /suggestions takes an ids array and returns definition-based prompts.

POST to the collection with ids, question (1–500 characters), optional conversation_id and optional use_model. A follow-up must use the same source set. The response is application/x-ndjson, with a header containing conversation_id, turn id, question and engine, then zero to five citation objects, then a done record. No citations means insufficient evidence. A client stopping the stream can still find the committed turn in history. Ownership and source fingerprints are checked before commit. Source changes can return 409. Saved notes are independent copies.

## Private notebook API · revision 2

All routes require authentication and owner matching. Use /api/notebooks as the prefix. Root GET orders pinned then recently opened notebooks and includes counts. Root POST creates a notebook from title, subject, color, cover, archived and pinned. Only title is required. PUT /{id} replaces those settings, DELETE /{id} cascades, and POST /{id}/open updates recency.

|Path within /api/notebooks/{id}|Contract|
|---|---|
|GET /sources|Source metadata without text|
|POST /sources|Multipart file and explicit retain=true. 201 stored, 409 duplicate, 413 limits, 415 unsupported, 422 unreadable, 503 missing local engine|
|GET /sources/{source_id}|Source and ordered parts with id, locator and text|
|PUT /sources/{source_id}/ocr|Replace OCR transcription with reviewed text via text field|
|POST /organize|ids, destination notebook ID, folder and tags. All requested IDs must be accessible.|
|POST /remove|ids to delete permanently from this notebook|
|POST /selection|ids to concatenate for a temporary summary preview, in import order|

Selection accepts 1–100 distinct source IDs. Clients process up to 20 files sequentially, with a separate transaction per file. A single import is bounded to 10 MiB, two million extracted characters and 5000 parts.

## Summary queue and paging · revision 1

GET /api/summaries accepts optional limit (1–100) and offset (zero-based). Omitting limit preserves the original full list. Queue endpoints require an active session. Access to another owner's ID returns 404.

|Under /api/jobs|Contract|
|---|---|
|POST /api/jobs|202 with ID, title, state, attempt, error and created_at. Requires retain_source true, source matching SummarizeRequest, optional filename and file_size. Maximum 30 jobs per owner.|
|GET /api/jobs|Optional offset and limit (1–50). Returns items, more and retention_hours. Full source and output are excluded.|
|GET /api/jobs/{id}|Job details, original submission and nullable result. Does not add to saved summaries.|
|POST /api/jobs/{id}/cancel|Cancel queued or processing. Running calls can finish but their results are discarded.|
|POST /api/jobs/{id}/retry|Requeue a cancelled, failed or interrupted job with a new attempt number. Invalid transitions return 409.|
|DELETE /api/jobs/{id}|204 for inactive job. Cancel active work first.|

## Core API

FastAPI serves interactive [Swagger](http://127.0.0.1:8000/docs) and [OpenAPI](http://127.0.0.1:8000/openapi.json). React sends same-origin requests via /api. Use JSON except for multipart input and binary downloads. Mutations with a supplied Origin must match the Host and scheme. Do not forward credentials elsewhere.

|Method and path under /api|Input|Success|
|---|---|---|
|GET /health|Public|200 status ok after DB query|
|POST /auth/register|email, password, optional name|201 public user and cookie|
|POST /auth/login|email, password, optional remember_me|200 public user and cookie|
|GET /auth/session|Optional cookie|200 user or null|
|GET /auth/me|Active cookie|200 id, email, name|
|POST /auth/logout|Optional cookie|204 revoke current session and clear cookie|
|POST /documents/upload|Authenticated multipart file PDF, DOCX or TXT up to 10 MiB|200 filename, text, word_count, character_count. No saved row|
|POST /summarize|text up to 10 Mi characters, optional title, length, style|200 summary, key_terms, key_takeaways, engine_used, chunk_count, compression_ratio|
|GET /summaries|Active cookie|200 owned notes ordered by updated_at then id descending|
|POST /summaries|SummaryCreate|201 stored note|
|GET /summaries/{id}|Owned ID|200 stored note|
|PATCH /summaries/{id}|Nonempty subset of title and content|200 updated note|
|DELETE /summaries/{id}|Owned ID|204|
|POST /summaries/export/{format}|SummaryCreate|200 attachment without saving|
|GET /summaries/{id}/export/{format}|Owned ID|200 attachment|

The session cookie is notes_session, HttpOnly, SameSite Strict, scoped to /api. Default expiry is 12 hours, remembered login 30 days. Registration requires at least 8 characters and passwords fit 72 UTF-8 bytes. Name limit is 80.

SummaryCreate requires title (1–200) and content (1–100000, alias summary). Optional metadata is in [schema](DATABASE_SCHEMA.md). Styles are bullet_points and structured_headings. Length is short, medium (default) or long. Engine is extractive or ollama. Format is pdf, docx or txt. Stored notes add id, user_id, created_at and updated_at. Definitions are term/definition pairs.

```json
{"text":"Regression predicts a numerical value. Classification assigns a category.","length":"short","style":"bullet_points"}
```

Errors use a detail message. Expect 400 empty file, 401 missing or invalid credentials, 403 mismatched origin, 404 unavailable owned resource, 409 duplicate account, 413 size or expansion, 415 unsupported format, 422 invalid schema or unreadable material. Proposed retrieval, study, media and exchange interfaces are design work. Never call an unchecked model URL from the UI.

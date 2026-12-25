# SQLite ownership and recovery

## Revision 4

Three additive summary fields preserve the original generated content separately from a revised draft, an editable private annotation and client-measured request duration in milliseconds. The public edit route cannot overwrite the original. Deleting the summary removes these fields. Existing summaries use null for unavailable timing and original content, and empty notes.

## Revision 3

Passages gain a sparse term-frequency vector, backfilled for existing text. conversations belongs to a notebook. conversation_sources links the immutable selected sources. turns stores the question, actual ranking engine and checked source quotations with passage and source IDs. Each dependency cascades on parent deletion. SQLite triggers remove linked conversations before a source deletion, move to another notebook or fingerprint change. Folder and tag edits preserve history. Refreshing an OCR transcript changes the fingerprint when its text changes. Stored source excerpts and manually saved answers are private data, including in separate backups.

## Revision 2

Notebook ownership follows users → notebooks → sources → passages. The foreign keys cascade and each table has non-reusable SQLite IDs. Notebooks carry title, subject, colour, cover inscription, pin, archive and last open time. Sources store filename, byte count, word and character counts, one folder label, JSON tags, OCR flags and a SHA-256 digest of extracted text unique within the notebook. Ordered passages carry source ID, position, locator and text. The unique source/position index preserves order. No binary is stored. One source can move only between notebooks owned by the signed-in user. Batch moves roll back on conflicts. Saved summaries and background jobs are independent records.

## Revision 1

The PRAGMA user_version migration in database.py starts an immediate transaction. Existing databases receive a verified snapshot under backups next to the database before DDL. It creates missing tables, extends legacy summary columns and indexes summaries by owner, update time and ID. Startup checks table columns, quick_check and foreign_key_check. Incompatible schemas abort. A new version must introduce its own revision step before bumping SCHEMA_VERSION.

summary_jobs stores opaque ID, user_id FK with cascade, title, state, attempt, payload JSON, nullable result and error, created_at and updated_at. Indexes cover owner/created_at and state/created_at. The worker checks both attempt and state before publishing. A single OS file lock protects crash recovery. Startup marks active jobs interrupted. A cleanup pass at startup and between polling cycles deletes inactive jobs after JOB_RETENTION_HOURS since their last change. SQLite files and historical backups contain plaintext. Restrict access to the OS account and protect the drive.

### Backup and restore

Stop the server. Use unused paths on a private local filesystem with hard links such as NTFS. Run from backend. Substitute the actual DATABASE_PATH if customized.

```powershell
.\.venv\Scripts\python.exe -m app.backup backup notes.db backups\manual-01.db
.\.venv\Scripts\python.exe -m app.backup restore backups\manual-01.db recovered-01.db
$env:DATABASE_PATH = 'recovered-01.db'
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Verify login and private notes before selecting a recovered database permanently. The commands use SQLite backup and integrity checks and refuse overwrite. A restore can bring back old sessions, deleted materials and past job payloads. Rotate the private JWT secret if restoring access from an earlier date, then sign back in. Preserve the prior database and use the matching application version for rollback. Manage retention of separate snapshots manually.

## Intake schema · revision 0

```mermaid
erDiagram
  USERS ||--o{ LOGIN_SESSIONS : authorizes
  USERS ||--o{ SUMMARIES : saves
  USERS {
    integer id PK
    string email UK
    string name
    string password_hash
    datetime created_at
  }
  LOGIN_SESSIONS {
    string id PK
    integer user_id FK
    integer expires_at
  }
  SUMMARIES {
    integer id PK
    integer user_id FK
    string title
    text content
    datetime created_at
    datetime updated_at
  }
```

User email is normalized to lower case. Names are optional. Session IDs correspond to JWT jti and expiry uses epoch seconds. Summary IDs use SQLite autoincrement on fresh installs. Foreign keys are enabled per connection. New tables declare owner deletion cascades. Pre-existing legacy constraints may differ and must be inspected before account deletion.

Summary metadata includes source_type, filename, file_size, source_word_count, source_character_count, source_snippet (up to 500 characters), key_terms and key_takeaways JSON arrays, engine_used, chunk_count, compression_ratio, length and style. Older records have unknown source, empty arrays and snippet, and nullable metrics. Keep unknown values out of means. Return UTC dates. Index summaries by owner and sessions by expiry.

## Target relationships by domain

```mermaid
erDiagram
  USER ||--o{ NOTEBOOK : owns
  USER ||--o{ JOB : submits
  USER ||--o| PREFERENCES : configures
  NOTEBOOK ||--o{ DOCUMENT : contains
  DOCUMENT ||--o{ CHUNK : segments
  CHUNK ||--o{ VECTOR : indexes
  CHUNK ||--o{ REFERENCE : anchors
  NOTEBOOK ||--o{ CONVERSATION : scopes
  CONVERSATION ||--o{ MESSAGE : contains
  MESSAGE ||--o{ REFERENCE : cites
  SUMMARY ||--o{ VERSION : preserves
  VERSION ||--o{ REFERENCE : cites
  USER ||--o{ ATTEMPT : answers
  USER ||--o{ CARD : studies
  CARD ||--o{ REVIEW : schedules
  USER ||--o{ AUDIO : produces
  USER ||--o{ CONTRIBUTION : approves
```

Model ownership through required parent relations and composite constraints if two paths carry an owner. Resolve all parent IDs in one authorized query. Delete derived indexes and generated files with their parents. Keep full documents opt-in and shared snapshots independent. Keep model inventory machine-local. Add tables with their consuming features. No placeholder tables. Use additive revisions, verify integrity and foreign keys, and never down-migrate the sole copy.

## Revision 14

The singleton account_counter records the greatest allocated user ID. It is seeded from users and advanced inside registration's write transaction to prevent reuse after account erasure. It contains no account fields. Existing rows and keys are unchanged. See [local recovery and erasure](SECURITY_AND_PRIVACY.md). The current tables and triggers are defined in backend/app/models.py and database.py.

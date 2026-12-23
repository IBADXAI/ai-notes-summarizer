# SQLite ownership and recovery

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

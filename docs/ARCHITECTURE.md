# Architecture and trust boundaries

The installed web application is a local monolith with independently testable routers, UI modules and pure ranking functions. The browser owns transient previews. SQLite owns sessions and explicitly saved summaries. No remote service is in the runtime design.

```mermaid
flowchart LR
  U[Student] --> B[React in browser]
  B -->|same origin| V[Vite loopback]
  V -->|/api| A[FastAPI]
  A --> H[Auth and ownership]
  H --> D[Document parsers]
  H --> S[Summarizer]
  H --> L[Library and exporters]
  H --> DB[(SQLite)]
  L --> DB
  S --> R[Python ranker]
  S -->|optional 127.0.0.1| O[Local Ollama]
  R --> E[Bounded source selection]
  O -->|validated IDs| E
```

## Current quick study workflow

```mermaid
sequenceDiagram
  actor Student
  participant UI as React
  participant API as FastAPI
  participant DB as SQLite
  participant Model as Local Ollama
  Student->>UI: Select a file or paste text
  UI->>API: POST documents/upload
  API->>DB: Check live session and owner
  API-->>UI: Clean text and counts
  UI->>API: POST summarize with text and settings
  opt Enabled local model
    API->>Model: Verify fully local model then request selection
    Model-->>API: Sentence IDs or failure
  end
  API-->>UI: Grounded output or extractive fallback
  opt Explicit save
    UI->>API: POST summaries with bounded snippet
    API->>DB: Commit under authenticated user
    API-->>UI: Saved ID and dates
  end
```

## Incremental target

### Document questions · revision 3

Store sparse Unicode token-count vectors at import. Resolve the selected notebook through the signed-in owner, validate the entire source set and restrict the SQL query before ranking. Use only selected passages for term statistics. Apply BM25 (k1 1.2, b 0.75), map it to score/(1+score) and combine 55% of that value with 45% TF-IDF cosine. These are engineering defaults. Select a matching sentence from each candidate, prefer different documents and return up to five passages. Require at least 65% query term coverage across the set. This threshold measures lexical overlap only. Short or anaphoric follow-ups may inherit previous terms.

An optional local model can reorder already selected IDs. It cannot introduce text, references or commands. Verify unchanged fingerprints under a write lock, commit the turn, then stream one checked passage per record. On citation click, fetch the authorized original extracted passage again and verify the exact quote before highlighting it. The implementation does not perform dense semantic inference, paraphrase generation or token-by-token generation.

Revision 1 adds a separate opt-in durable queue alongside the transient quick path. Both share one in-process heavy workload lock. Each database has one active worker process. A busy quick request may return 409. Shutdown waits for work to reach a safe checkpoint. A restarted worker never silently resumes private input.

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> processing
  queued --> cancelled
  processing --> completed
  processing --> failed
  processing --> cancelled
  queued --> interrupted
  processing --> interrupted
  interrupted --> queued : retry
  failed --> queued : retry
  cancelled --> queued : retry
```

```mermaid
flowchart TD
  F[Input] --> X[Validate and extract]
  X --> P[Preview]
  P -->|temporary| Q[Quick summary]
  P -->|explicit retention| C[Owned structural passages]
  C --> I[Lexical and local vector indexes]
  I --> R[Filter by owner and selection then rank]
  R --> V[Verify anchors and quote or abstain]
  V --> T[Conversation or original summary]
  T --> G[Compare with syllabus]
  G --> A[Budgeted adaptive selection]
  A --> N[Versioned revision]
  N --> K[Assessment and spaced review]
  K -->|observed weakness| A
  N --> M[Local speech and export]
```

```mermaid
flowchart LR
  Private[Private concept] --> Preview[Review exact text and flags]
  Preview -->|cancel| Private
  Preview -->|rights and consent| Pack[Sanitized offline pack]
  Pack --> Validate[Recipient checks structure and sources]
  Validate --> Accept{Accept addition}
  Accept -->|yes| Note[Attributed supplement]
  Accept -->|no| Discard[Discard suggestion]
```

Keep bounded contexts within the monolith. Auth resolves the owner. Notebook services own chunks and source references. Retrieval filters before ranking. Assessment owns performance events. Adaptive selection consumes observed signals only. Audio and model workers share one heavy slot. Exchange reads reviewed snapshots only. Analytics consumes owner-scoped activity. Optional institutional sharing would require an independently authenticated deployment with approval, provenance, revocation and conflict review. No network listener or synchronization for it is authorized.

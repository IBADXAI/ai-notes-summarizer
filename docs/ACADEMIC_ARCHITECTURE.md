# Academic architecture

```mermaid
flowchart LR
    B["React workspace in Chrome"] -->|same origin| A["Loopback FastAPI"]
    A --> D["Owner-filtered SQLite"]
    A --> I["PDF, DOCX, PPTX and TXT parsers"]
    I --> P["Bounded passages and lexical vectors"]
    P --> S["TF-IDF, coverage, repair and adaptive selection"]
    P --> Q["Cited retrieval and MCQ source evidence"]
    S --> E["PDF, DOCX, TXT or optional English MP3"]
```

START_NUKTA.bat builds the existing Vite frontend. The Python entry point serves it alongside FastAPI on port 8765. The browser sends credentialed requests to /api on the same origin. The server checks the signed session, owner and resource permissions before accessing SQLite. Access logs are disabled by the launcher.

Document parsers retain labels such as page and slide number. Long sections split near sentence endings or whitespace where possible. Indexed passages support actual quotations. Existing source IDs and schema revision 14 are preserved. Earlier imports can be reimported into a fresh notebook to use the new boundaries. Summary saves keep the linked notebook when known.

Study Tools reuses the quiz store and flashcard scheduler. Audio Notes reads an owned saved summary and sends a bounded text excerpt to Windows desktop synthesis and FFmpeg in a temporary directory. The generated MP3 is returned to the browser for playback and optional download.

See [adaptive selection](ADAPTIVE_ALGORITHM.md), [privacy and recovery](SECURITY_AND_PRIVACY.md) and [scope](ACADEMIC_SRS.md).

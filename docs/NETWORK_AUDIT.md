# Network audit

The academic launch commands disable Ollama and Uvicorn access logs. The production Chrome submission workflow intercepted external network requests and observed none. Optional local engine transports below describe the development edition. Use the academic startup documented in the [installation guide](INSTALLATION_GUIDE.md).

## Approved runtime routes

|Origin|Destination|Data and enforcement|
|---|---|---|
|Browser|http://127.0.0.1:5173|Local assets, fonts and same-origin /api. api.ts uses same-origin credentials and rejects redirects. Vite dev may use a local reload socket.|
|Vite proxy|http://127.0.0.1:8000|Only /api. vite.config.ts restricts API_TARGET to loopback hostnames or literals. Preserve Host for origin checks.|
|Backend|127.0.0.1:11434|Optional Ollama. HTTPConnection with fixed host and port, bounded read, no proxy, redirects or pull. /api/show verifies local GGUF metadata before /api/generate receives bounded evidence and title.|
|Test harness|127.0.0.1:5174 and :8001|Dedicated preview and API, synthetic data and disabled Ollama. In-process TestClient uses no network.|

No runtime API key, remote inference provider, hosted font, usage tracker or external database found in application code. FastAPI offline documentation bundles assets, disables Swagger validator and restricts docs resources. ReDoc logo requests are subject to CSP. Browsers, extensions, operating system and an independently installed daemon remain separate trust boundaries. For strict isolation disable Ollama, keep external networking disconnected and use a clean browser profile.

## Checks

Notebook uploads stay on the same API origin. PPTX XML parsing disables network and entity resolution. The OCR helper invokes a fixed local Windows PowerShell script with untrusted image bytes on stdin. Optional WAV processing requires explicit local executable and model paths. No speech engine is downloaded. Independently installed tools require separate review. Python socket instrumentation cannot observe a subprocess.

backend/tests/conftest.py rejects Python socket connections, UDP sends and name lookups outside numeric loopback for every backend test, including swallowed failures. Synthetic API clients disable the optional model. Mock transport checks inspect loopback HTTP requests separately. This guard is test instrumentation and does not sandbox native libraries or other processes.

Run [test plan](TEST_PLAN.md). Inspect scene, study, history and summarize browser listeners, test_api documentation checks and test_summarizer proxy, cloud, malformed and failure cases. Include a service transport guard for new paths. Reject unexpected destinations even if the UI succeeds. Monitored paths are scoped evidence, not an operating-system packet capture.

npm and pip acquisition, manual reading of license references and evaluation/build_benchmark.py are separate development activities. The last fetches pinned public corpus data only when deliberately run. Runtime must never invoke these tools. No dataset rebuild or weights download during the audit.

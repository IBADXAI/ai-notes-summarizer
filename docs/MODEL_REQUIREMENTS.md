# Local engine requirements

Notebook image imports on Windows use the current user's installed OCR languages through Windows.Media.Ocr. English printed text was verified in this session. Confidence is unavailable and students can edit the output. No handwriting model is enabled. Optional WAV uses WHISPER_EXECUTABLE and WHISPER_MODEL, both absolute paths to already installed, trusted local files. No downloads or embedded voices. With no engine, WAV import gives a capability error.

The pure-Python path needs no weights. Set OLLAMA_ENABLED=false before starting the API for a deterministic CPU demonstration. The default optional tag is qwen2.5:7b. With no suitable running daemon or invalid metadata, the full source is reranked locally. No pull endpoint is used.

## Intake inventory

The following are manifest layer byte sums observed on this machine. They exclude overhead and may share layers. They do not establish available RAM, daemon readiness, speed, provenance or license clearance.

|Candidate|Layer bytes|Decision|
|---|---:|---|
|qwen2.5:1.5b|986062262|Lower storage candidate. Verify exact variant before enabling.|
|qwen2.5:3b|1929912802|Review its own license separately before use.|
|qwen2.5:7b|4683087703|Existing default. Verify actual local GGUF through the service before selection.|

Use one workload on the 4-core, 16 GB reference machine. Weights, context cache, desktop processes and integrated GPU share memory. Allow headroom and avoid concurrent speech and language models. Measure cold startup and peak working set. Baseline context 3072, generation cap 256, temperature zero, default per-call timeout 90 s. The [prior measurement](verification.md) is historical.

## Installation boundary

Revision 1 accepts CPU_THREADS (default 4) and MODEL_BUDGET_MB (default 6144). It checks general.parameter_count from the local model metadata and estimates weights at 0.68 bytes per parameter for Q4, 1.1 for Q8 and 2 otherwise, plus a 1024 MiB working reserve. Missing counts or estimates over budget trigger extractive selection. This is a heuristic admission check, with no guarantee on process memory. The daemon is asked to retain weights for one minute. LOW_PERFORMANCE=true bypasses model calls. Reduced motion in Settings separately limits visual effects.

No weights are required for startup. Select only an already installed local tag via OLLAMA_MODEL, restart and verify engine_used. Do not treat a cloud alias as local. A future optional installation manager must show exact artifact, attribution, license, download bytes, expected footprint, available disk, CPU/RAM and compatibility before a separate explicit choice. Never infer permission from a missing model. A destination change must preserve existing storage. No automated acquisition is enabled.

Tesseract, whisper-cli and FFmpeg were absent from PATH at intake. This does not rule out custom installations. OCR language packs, recognition weights and TTS voices each require local detection, license verification and resource testing. Do not silently use browser-hosted speech services.

# Dependency and licensing register

23 December 2026 · development inventory. Direct versions are pinned in backend/requirements*.txt, evaluation/requirements.txt and frontend/package-lock.json. Inspected installed Python distribution metadata and npm lock entries. This is an engineering review, with final redistribution clearance outstanding.

|Component|Declared license or evidence|Conditions and action|
|---|---|---|
|FastAPI, fastapi-offline, SQLAlchemy, PyJWT, pydantic, pydantic-settings, python-docx, pytest|MIT|Keep copyright and license notices. Inspect bundled Swagger and ReDoc separately.|
|uvicorn, httpx2, ReportLab|BSD-3-Clause for first two, ReportLab BSD text|Preserve applicable notices, conditions and disclaimer. Review fonts separately.|
|bcrypt, python-multipart|Apache-2.0|Retain license, applicable notices and change markings.|
|python-pptx 1.0.2 and XlsxWriter 3.3.7|MIT and BSD-2-Clause in installed metadata|Generate PPTX and embedded chart workbooks. Preserve copyright, applicable conditions and disclaimers. LibreOffice is an external local testing tool only.|
|email-validator|Unlicense per installed metadata|Keep provenance and review transitive packages.|
|Pillow 13.0.0 and lxml 6.2.1|MIT-CMU and BSD-3-Clause in installed metadata|Already installed via the existing stack. Now direct imports for image checks and PPTX XML. Preserve notices and review linked libraries.|
|Windows OCR|OS component on the user's existing Windows installation|Only invoke the installed local engine. No language pack or OS binary is bundled. No cloud fallback.|
|[PyMuPDF / MuPDF](https://pymupdf.readthedocs.io/en/latest/about.html) 1.28.2|AGPL or separate commercial agreement|PDF import and CJK export depend on it. Block proprietary distribution until compatible AGPL compliance or a verified free replacement. No commercial license purchase.|
|React, React DOM, React Router, Tailwind, Vite, Vite plugins and type packages|MIT|Retain copyright and license texts from installed packages.|
|lucide-react|ISC in lockfile|Retain icon licensing and upstream notices including inherited artwork terms.|
|TypeScript and Playwright|Apache-2.0|Build/test only. Retain applicable notices if shipped. Local Chrome is separate.|
|axe-core/playwright|MPL-2.0|Test only. Review file-level source obligations if distributing modified covered files.|
|Inter, Newsreader, Caveat, JetBrains Mono via Fontsource|[OFL-1.1](https://openfontlicense.org/open-font-license-official-text/)|Ship each copyright and license, retain reserved-name conditions and avoid standalone font sale.|
|Noto Sans, DejaVu Sans, Bitstream Vera, MuPDF CJK font|Host or library dependent|Inspect actual font files, embedding and attribution terms. Do not copy system fonts into installer by default.|
|Nukta SVG and CSS illustrations|[Local artwork inventory](../frontend/ILLUSTRATION.md)|Confirm project ownership and license before distribution. No external art service.|
|Optional Ollama and GGUF weights|Review installed daemon and each tag separately. [Qwen2.5 7B Instruct](https://huggingface.co/Qwen/Qwen2.5-7B-Instruct) lists Apache-2.0.|Match exact variant and conversion, retain notices. Other sizes and model families require independent review. No bundled weights.|
|[FFmpeg](https://ffmpeg.org/legal.html) and imageio-ffmpeg 0.8.2|Wrapper metadata BSD-2-Clause. Installed Windows FFmpeg 9.0.2 essentials build reports GPL version 3 or later via -L and includes libmp3lame.|Optional local development dependency in backend/requirements-audio.txt. No binary is tracked. Review source, build flags, notices and redistribution obligations before packaging.|
|Windows desktop speech synthesis and recognition|Installed OS functionality|System.Speech with existing local voices and English dictation only. Review permitted use of generated output before distributing sample recordings. No voice libraries or weights bundled.|
|[Piper](https://github.com/OHF-Voice/piper1-gpl) and voices (proposed)|Referenced engine GPL-3.0. Voices have individual terms.|Verify exact code release and every voice model card, dataset, speaker rights and commercial limits. Block unknown or restricted artifacts.|
|Tesseract, whisper.cpp, language packs and speech weights (proposed)|Unselected artifacts|Review engine, each weight and language pack independently. No redistribution approval.|
|datasets, pandas and public benchmark|Development only. See [dataset methodology](../README.md#dataset-methodology).|Verify tool notices before bundling. SciTLDR metadata and underlying paper rights differ. arXiv subset redistribution unresolved. Exclude unverified materials from releases.|

For release, freeze a full transitive inventory including native binaries, Python, SQLite, embedded docs, fonts, codecs and any desktop runtime. Collect exact licenses, required source offers, attribution files and changes in the package. Verify against the built installer. A development dependency can introduce obligations when its assets are bundled. No commercial release is approved.

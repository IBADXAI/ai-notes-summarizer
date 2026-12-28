# Appendix A · Requirements checklist

The scope below follows the supplied final university brief. The evidence is in [backend tests](../backend/tests), [Chrome tests](../frontend/e2e/academic.spec.ts) and the [test report](TEST_REPORT.md). “Pass” refers to the tested Windows environment.

## Mandatory work

| Requirement | Implementation and evidence | Result |
|---|---|---|
| Existing educational documents, fields, sample count, licence status, references and subset | Four unchanged cases in `evaluation/data/educational_cases.json`. The report documents all fields and the absence of a separate licence. | Documented |
| Registration, login and logout | `auth.py`, `AuthPage.tsx`, `test_api.py` and Chrome. Correct and incorrect credentials, duplicate email and logout revocation. | Pass |
| Offline recovery | Single-use codes, password confirmation, concurrent resets, expiry, session revocation, data preservation and Chrome reset. Administrator console and elevation simulated in tests. See [recovery guide](RECOVERY.md). | Pass in tests |
| Password protection and sessions | bcrypt, signed cookie, session table, legacy cookie check, email trimming and exact password preservation. `test_api.py` and `test_desktop.py`. | Pass |
| Private dashboard and per-user data | Authenticated routes and ownership checks. Dashboard, source, history, audio, export and review tests. | Pass |
| PDF, DOCX and TXT extraction | `documents.py`, `ingestion.py`, `test_documents.py` and `test_notebooks.py`. Pages, paragraphs and tables. | Pass |
| Paste, cleanup and preview | Temporary TXT preview, whitespace normalisation, visible extracted text and word counts. Paste and notebook Chrome tests. | Pass |
| Empty, malformed, unsupported or oversized files | Status and message assertions in `test_documents.py`, `test_notebooks.py` and `test_academic.py`. | Pass |
| Short, long and empty input | One sentence, overlapped chunks, merged digests, repeated material and empty text in `test_summarizer.py`. | Pass |
| Standard summarization, three lengths and two layouts | `summarizer.py` and `extractive.py`. Short, medium, long, bullets and structured headings. | Pass |
| Key terms, important points and source comparison | Source excerpts and glossary tests. Chrome opened full comparison. | Pass |
| Progress, errors and factuality notice | Loading and cancellation controls in `SummaryWorkspace.tsx`, retry flow in Chrome, visible warning in [standard screenshot](screenshots/standard.png). | Inspected and exercised |
| Save, reopen and history | Saved both modes, reopened adaptive output, enforced user isolation, tested migration and owner-only changes. | Pass |
| PDF, DOCX and TXT downloads | `exports.py`, `test_exports.py` and `evaluation/check_downloads.py`. Twelve real downloads parsed and compared. | Pass |
| Reference evaluation and quality criteria | Four cases, equal word caps, exact citations, weighted coverage and reference F1. Factuality, coverage, readability and conciseness checklist provided. | Measured, no human ratings |

## Academic extensions and release checks

| Requirement | Evidence | Result |
|---|---|---|
| Adaptive algorithm preserved | `adaptive.py` unchanged. `test_adaptive.py` covers gaps, available weights, exam input, prerequisites, decimal budgets, repeatability, citations and fallback. | Pass |
| Dashboard, notebooks and responsive tabs | Chrome desktop and mobile viewport checks, both themes, imports, recent file preview and removal. | Pass |
| Automatic MCQs | Quiz grading, wrong answers, source quotations, consent, history and replay rejection. | Pass |
| Flashcards and spaced repetition | Automatic and manual creation, duplicate checks, ratings, due dates, lapse and restart. | Pass |
| Optional MP3 | Local voice probe, real generation and decode, Chrome playback and missing-voice behavior. | Pass on test PC |
| Legacy modules and question answering | No Ask feature was rebuilt. Route checks and Chrome navigation confirm the restricted interface. | Excluded by design |
| Startup and offline reuse | Clean archive setup, occupied port, remembered session and returning account after a process restart. | Pass on test PC |
| Existing personal password | Both original database paths and workspace identities verified. Only the owner can confirm their credentials. | Pending owner check |
| Submission | Local commits, code-only archive, report, guides and screenshots. Owner approval precedes publication. | No push or invitation sent |

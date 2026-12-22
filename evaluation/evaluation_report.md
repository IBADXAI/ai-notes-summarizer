# Nukta · AI Notes Summarizer evaluation

## Automated ROUGE and compression metrics

The local Python extractive engine generated medium bullet points through the authenticated
FastAPI endpoint. Ollama was disabled. Each request included only the source and settings.
From the [benchmark](data/benchmark.json), sort each dataset by source word count and ID.
Use zero-based ranks 50, 100 and 150 for SciTLDR and 33 and 66 for arXiv.
The [predictions](data/predictions.json) record the actual output and unrounded scores by ID.

| Test sample | Source words | Reference words | Output words | Chunks | Retained | ROUGE-1 | ROUGE-2 | ROUGE-L |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| scitldr-test-0359 | 132 | 25 | 85 | 1 | 64.39% | 0.2456 | 0.1250 | 0.1754 |
| scitldr-test-0172 | 158 | 31 | 91 | 1 | 57.59% | 0.2381 | 0.0645 | 0.1746 |
| scitldr-test-0298 | 190 | 19 | 93 | 1 | 48.95% | 0.2124 | 0.1081 | 0.1593 |
| arxiv-summarization-test-5337 | 3574 | 110 | 319 | 4 | 8.93% | 0.2878 | 0.0637 | 0.1366 |
| arxiv-summarization-test-2004 | 4556 | 100 | 312 | 5 | 6.85% | 0.2741 | 0.0765 | 0.1371 |
| **Macro mean** | | | | | **37.34%** | **0.2516** | **0.0876** | **0.1566** |

Retained is the API compression ratio, output words divided by source words, excluding bullet markers.
The macro mean gives each document equal weight. ROUGE uses F1 on lowercase ASCII alphanumeric
tokens, omitting math and citation placeholders, with no stemming. ROUGE-1 and ROUGE-2 count
clipped unigram and bigram matches. ROUGE-L uses the longest common subsequence across the full
summary. References are the first nonempty SciTLDR target or the arXiv abstract.

These five cases measure wording overlap for the extractive engine. A short TLDR can penalize
additional correct details, and a long paper can lose important qualifications during chunking.
This sample cannot establish factual accuracy, Ollama quality or performance on all student notes.

## Human Evaluation Checklist

No human ratings have been recorded. Copy this table before regenerating the report.
Compare each prediction with the full source using the matching ID. Rate each dimension from
1 (major errors) through 3 (needs edits) to 5 (ready to use). Cite a specific passage for each issue.

| Criterion | What to check |
| --- | --- |
| Factual Consistency | Does the source support each claim, number, attribution and qualifier? |
| Coverage | Does the summary include the main question, method, findings and limitations? |
| Readability | Are statements clear, coherent and understandable without missing context? |
| Conciseness | Does each bullet add useful information without repetition or filler? |

| Test sample | Factual Consistency | Coverage | Readability | Conciseness | Evidence and notes |
| --- | --- | --- | --- | --- | --- |
| scitldr-test-0359 | | | | | |
| scitldr-test-0172 | | | | | |
| scitldr-test-0298 | | | | | |
| arxiv-summarization-test-5337 | | | | | |
| arxiv-summarization-test-2004 | | | | | |

## Edge-case test results

The in-process FastAPI client used a temporary SQLite database and a fresh account.
The long-input check reuses the longer scored arXiv paper.

| Case | Expected | Observed | Result |
| --- | --- | --- | --- |
| Short input | HTTP 200, one chunk | HTTP 200, 1 chunk | Pass |
| Long input | HTTP 200, multiple chunks | HTTP 200, 4,556 words in 5 chunks | Pass |
| Empty file | HTTP 400 | HTTP 400 · This file is empty. Choose a file with text. | Pass |
| Corrupted PDF | HTTP 422 | HTTP 422 · Could not read this PDF file. It may be damaged or mislabeled. | Pass |
| Corrupted DOCX | HTTP 422 | HTTP 422 · Could not read this DOCX file. It may be damaged or mislabeled. | Pass |
| Unsupported file | HTTP 415 | HTTP 415 · Unsupported file type. Choose a PDF, DOCX, or TXT file. | Pass |

Run `backend\.venv\Scripts\python.exe evaluation\evaluate_summaries.py` from the project root
in PowerShell to regenerate this report offline. See [dataset statistics](data/dataset_stats.json)
for source URLs, license notes, selection limits and the benchmark checksum.

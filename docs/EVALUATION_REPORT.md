# Nukta evaluation report

25 December 2026 · Windows · Python 3.15.0 · [Run manifest](../evaluation/data/learning_results.json) · [Methods](RESEARCH_METHODOLOGY.md) · [Limits](RESULTS_LIMITATIONS.md)

## Existing benchmark replay

The original benchmark has 300 test records, comprising 200 SciTLDR abstracts and 100 arXiv papers. Only five were replayed. The original checksum, selection ranks and script remain intact. A disposable account submitted all five to the authenticated FastAPI summarizer with Ollama disabled. Every returned prediction and score matched the [stored records](../evaluation/data/predictions.json) exactly. Mean ROUGE-1, ROUGE-2 and ROUGE-L F1 were 0.2516, 0.0876 and 0.1566. Mean retained length was 37.34%. Per-document API and reference scoring took 9.977–27.619 ms in this run. These results measure wording overlap for the existing medium bullet-point engine. The [original report](../evaluation/evaluation_report.md) gives individual scores and dataset provenance.

## Teaching fixtures

Four short, authored lectures received an equal budget of 30 words per method. Whole-sentence selection leaves unused space. The table averages per-lecture values equally. Each reference summary and each topic's synthetic priority were written before running the selectors. The scoring rule treats a concept as covered if at least one annotated support line was selected.

|Metric|TF-IDF selection|Adaptive v1|
|---|---:|---:|
|Syllabus concept coverage|35.12%|42.26%|
|Priority mass retained|43.19%|59.70%|
|Important omission rate|50.00%|16.67%|
|Retained length|36.60%|38.47%|
|ROUGE-1 F1|0.4610|0.5141|
|ROUGE-2 F1|0.2008|0.2629|
|ROUGE-L F1|0.3399|0.4518|
|Exact citation matches|100%|100%|
|Statements absent from the source|0%|0%|
|Repeated statements above threshold|0%|0%|
|Mean of seven-run medians|0.3242 ms|1.1246 ms|
|Range of peak Python allocations|7,183–8,623 bytes|19,914–21,510 bytes|

|Lecture|Baseline lines / words|Adaptive lines / words|Baseline priority coverage|Adaptive priority coverage|
|---|---|---|---:|---:|
|Model evaluation|1, 6, 7 / 29|4, 6, 7 / 30|60.00%|78.57%|
|Relational databases|3, 8 / 25|1, 5, 8 / 30|48.15%|34.57%|
|Descriptive statistics|3, 4 / 24|5, 6, 8 / 27|13.98%|60.22%|
|Search and traversal|1, 5, 8 / 30|3, 5, 7 / 27|50.62%|65.43%|

The adaptive selector missed the high-priority foreign key definition on line 3 of the database lesson. In the traversal lesson it kept line 3 but lost the equal-cost condition for shortest paths on line 8. Line matching alone cannot detect that educational loss. The adaptive score benefits from receiving the same priorities that define weighted coverage. No population-level advantage or learning gain follows.

## Retrieval

With one passage per line and one source per lecture, the first 12 answerable questions produced Recall@3 and MRR@5 of 1.000 each. All four absent-topic probes returned empty results. The duplicate regression passage occurred at ranks 1 and 2 for its query. Both median passages came back in the first two results.

After inspecting the original ceiling, a separate exploratory set added eight reworded questions. Recall@3 and MRR@5 were both 0.250. Only the leakage question and the repeated-vertex question found their annotated passages, both at rank 1. The other six received empty results. For example, “What guarantees all or nothing behavior?” missed line 8 on atomicity. The change in wording exposes a limitation of the sparse retrieval and overlap gate. Neither set was used for training.

## Local model and human outcomes

The installed qwen2.5:7b passed the configured local GGUF check. The recorded run observed 1,447 MiB available against 6,144 MiB required for the experiment, so it did not start generation. There are no LLM scores. No real student sessions, teacher judgments or human outcome ratings were collected.

## Reproduce

From the repository root in PowerShell, run the following commands. The optional flag tests eligibility for a local model. Omit it to disable model access. Output goes into a separate local file so that the checked-in demonstration stays stable.

```powershell
backend\.venv\Scripts\python.exe evaluation\compare_learning.py --local-model --output "$env:TEMP\nukta-learning-replay.json"
backend\.venv\Scripts\python.exe -m pytest -q evaluation
```

Run with no output argument only when intentionally refreshing the checked-in learning manifest. Review changes to timings, model availability and evidence before updating this report. Never overwrite a published benchmark or prediction to make a mismatch disappear.

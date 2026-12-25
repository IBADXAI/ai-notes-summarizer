# Adaptive selection v1

The [reproducible comparison](EVALUATION_REPORT.md) uses this algorithm and the same shared baseline selector in backend/app/adaptive.py. The observed differences are specific to the annotated examples. See [limitations](RESULTS_LIMITATIONS.md) for cases where a selected phrase loses an important qualification.

The experiment is a deterministic, CPU-only comparison of **two extractive selectors**. It runs from the current full preview. The normal three-length summarizer is unchanged. The comparison baseline reuses its TF-IDF ranker with an explicit word budget and identical input segmentation to the adaptive selector.

## Inputs and missing evidence

For each topic accept syllabus importance S, weakness W and historical examination frequency E in [0,1]. In this version these are student-entered signals. W is unavailable without an explicit estimate. A blank is never converted to zero. Set G to 1 for an omitted concept with evidence, 0.5 for partial coverage, and 0 when the baseline contains the supporting sentence. G is unknown for absent or uncertain source evidence. Exact phrase and definition matching can miss synonyms.

Default weights in S,G,W,E order are (0.30, 0.25, 0.30, 0.15). For the subset A of observed, positively weighted signals, effective weight w'ⱼ = wⱼ / Σₖ∈A wₖ. Topic priority P = Σⱼ∈A w'ⱼ xⱼ. With no active signals report unknown. If no topic with evidence has a usable score, return the baseline. The interface shows each contribution. A high priority cannot create evidence.

Example with S = 1 and W = 0, both other signals unavailable, gives 0.5. Removing W from that example gives 1. The differing denominators are deliberate. Weights are experimental, without evidence of optimality.

## Word and selection budgets

B = floor(max(0, study minutes − practice minutes) × words per minute). The UI uses tenths of minutes. The server uses decimal arithmetic. A zero budget produces no passages. Both methods stop at 100 selected sentences and B ≤ 10000. Input limits are 500000 characters and 5000 eligible sentences. A passage longer than 1800 characters requires splitting.

```text
segment and remove short headings
rank with the existing TF-IDF function
baseline = greedily keep distinct complete sentences that fit B
match supplied topics and at most 15 extracted definition labels
score topics using coverage gaps relative to baseline
pool = top 300 by rank plus topic evidence and explicit dependencies
while an admissible positive gain remains and word budget permits
    exclude duplicates and passages awaiting a directly named prerequisite
    select maximal adjusted gain, breaking ties by original position
    subtract word cost, mark topics covered and update maximum similarity
return both selections in source order with original line numbers
```

The marginal gain equals 0.50 times the largest newly covered priority, plus 0.25 times rank percentile, plus 0.15 for a definition or possible formula, plus 0.10 for new coverage, minus 0.30 times maximum keyword Jaccard similarity to an already selected sentence. Multiply by 0.65 for unreviewed OCR lines (otherwise 1) and divide by word count raised to 0.3. Exclude similarity above 0.8. Explicit requires, depends-on and relies-on phrases can defer selection until a supplied definition is included. This rule addresses direct dependencies only. The method cannot guarantee conceptual sufficiency or find an optimal knapsack solution.

## Complexity and reproducibility

For T tokens, N sentences, C topics, pool size M, K selections and maximum keyword set size L, ranking is roughly O(T + N log N). Phrase matching scans source text per concept. Dependency resolution can examine M times the number of definitions. Selection costs O(K M (C + L)) and uses sparse sets plus source text. Hard limits bound memory growth. Repeated normalization and matching are candidates for optimization.

Use the comparison download to keep a private JSON record of inputs, source digest, selected quotes, contribution vectors, elapsed server time and student feedback. Retain the corresponding local input and Git revision separately. The log is exported only by explicit action and contains sensitive excerpts. Replaying the same input and settings should reproduce selection and priorities. Wall time will vary.

Tests in backend/tests/test_adaptive.py use controlled contrasting weaknesses, missing and zero signals, invalid inputs, fixed budgets and direct prerequisites. See [research methodology](RESEARCH_METHODOLOGY.md).

The Exam Intelligence integration derives weakness from [recent graded practice](LEARNING_PROFILE.md) when enough evidence is available. The standalone comparison continues to use explicitly entered signals for controlled experiments.

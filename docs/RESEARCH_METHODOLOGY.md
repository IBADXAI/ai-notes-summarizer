# Research methodology

**Question.** Under a common reading budget, which concepts are retained and which source statements are lost when explicit priorities are introduced?

1. Freeze source IDs, SHA-256, version, segmentation, available weights, engine settings, word-count convention, budget and device before experiments. Keep training or parameter-tuning examples separate from held-out evaluation. Include short notes, multiple related documents, distractors, repeated passages, OCR uncertainty and concepts absent from sources.
2. Annotate the expected concepts, required qualifications, true source locations, direct prerequisites and answerable queries independently of model output. Keep synthetic learner profiles distinct from real students. Use identical inputs and budgets across the TF-IDF, optional installed model and adaptive arms. Explicitly report fallback as a separate outcome.
3. Compute ROUGE-1, ROUGE-2 and ROUGE-L F1 against fixed references using the checked-in implementation. Report retained word fraction and macro means with denominators. ROUGE measures token or subsequence overlap only.
4. Define concept coverage as supported required concepts present divided by supported required concepts. Important omission rate is the missed fraction of the high-priority subset. Priority coverage divides retained importance mass by total supported importance mass. Keep missing-source topics separate. Mark undefined denominators unavailable.
5. Independently inspect true claim support and qualification preservation. Report correct citations over inspected citations, unsupported claims over inspected claims, and redundant sentences over selected sentences using a prespecified similarity threshold. A matching substring alone cannot establish that a claim answers the question.
6. For labeled queries use relevant passages recovered in the first K divided by all relevant passages per query, and reciprocal rank of the first relevant hit (zero for no hit). Average only over queries with relevant evidence. Separately measure correct refusals.
7. Record startup time, per-run latency, peak working set and model load separately. Repeat with warm and cold caches. Publish sample counts, failures, distributions and hardware. Do not infer speed from chunk counts.

### Optional human study

Seek institutional review and informed consent first. Recruit voluntary participants using anonymous study IDs and permit withdrawal. Counterbalance equivalent topics and baseline/adaptive order. Give a pretest, equal reading time, an independently graded post-test and a delayed retention test. Prespecify the primary learning-gain outcome, handling of missing tests and privacy retention. Blind graders to condition where feasible. Keep scores separate from the production accounts. No human results have been collected.

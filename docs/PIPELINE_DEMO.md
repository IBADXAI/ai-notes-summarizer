# How Nukta Works

The seven-stage overview is available without starting a job. Select **Run example** below it for a separate, interactive demonstration. A signed-in user can select any of fourteen steps or follow them in order. Change the simulated learner responses and reading budget to repeat the calculation. Use the research section beneath it to check the independently recorded benchmark results.

## Demonstration script

1. Inspect the plain text bytes, repeated spaces and cleaned first sentence. Follow the source into the bounded segments and chunk costs.
2. Compare the TF-IDF order to the sparse word counts for line 4. The score uses sentence-level document frequency, a square-root frequency boost, title matches when available, length scaling and position.
3. Find the question about model selection. The retrieval service uses BM25 and sparse cosine similarities. Compare the ranked line 4 against weaker matches. Dense embeddings are absent in this build.
4. Read the short extractive summary and the concept check. Validation data has source evidence. Gradient clipping is missing. The repair step displays additions under a separate 65-word cap.
5. Compare the two sets of three example responses to the validation-data question. They represent two simulated question variants at equal age. The practice estimator moves from 0.2 to 0.8. With a 30-word budget, observe the validation-data priority change from 0.7824 to 0.5706. Missing past-paper evidence receives no weight. The other two signals in this example are held fixed. A score change need not alter the final selected set.
6. Compare the word-budget baseline and adaptive excerpts. Switch to 15 or 45 words, inspect the line numbers and explain why a full sentence may leave some budget unused.

## Execution boundary

POST /api/demo accepts only the scenario and word budget. It runs in memory with the shared processing slot, using a constant UTF-8 lesson and the application's cleaning, sentence splitting, chunking, ranking, vectorization, retrieval, summarization, review, grading, estimation and adaptive selection functions. It uses a temporary disabled-model configuration for this call. It neither inspects a student's material nor adds learning history. It does not record processing telemetry or claim a language model generated text. The file name, classroom answers, variant identities and starting priority inputs are teaching examples.

The [algorithm](ADAPTIVE_ALGORITHM.md) describes selection. The [research report](EVALUATION_REPORT.md) explains why the synthetic walkthrough cannot validate general effectiveness. Run tests/test_demonstration.py and e2e/walkthrough.spec.ts following the [test plan](TEST_PLAN.md).

# Technical viva guide

**Why Nukta?** Students need to identify what a summary omitted, what the source never covered and what their quiz history suggests they should revisit. Local processing keeps personal study material on the machine.

**What did we build?** The project implements source processing, retrieval, coverage and repair, a budget-constrained adaptive selector and a study workspace. It uses existing database, parsing, rendering and speech tools. No model was trained for this submission.

**What powers Ask Nukta?** Structural labels identify pages, slides and paragraphs. Sparse term counts represent passages. TF-IDF downweights common terms and cosine similarity measures direction overlap. BM25 also accounts for matches and passage length. The system ranks selected owned passages, checks term support and returns literal excerpts with pointers. Lexical recall on paraphrases is limited. Learned dense embeddings and live language-model synthesis are deferred.

**How does personalization work?** Score and normalize available evidence with syllabus 0.30, gap 0.25, weakness 0.30 and past-paper frequency 0.15. Renormalize across present signals. Multiply reading minutes by reading speed after reserving practice time. Greedy selection weighs relevance, definitions, prerequisites, redundant content and word cost. Missing source topics require more course evidence. Scores below the assessment evidence threshold are left unknown.

**What did we measure?** The archived scientific benchmark contains 300 records. The five scored predictions are replayed by the evaluation tests. In four labeled teaching cases with a 30-word cap, the baseline covered 35.12% of syllabus topics and the adaptive selector covered 42.26%. Twelve direct retrieval questions all succeeded at Recall@3. Only two of eight exploratory paraphrases did. ROUGE measures word overlap. Exact evidence measures attribution. Neither establishes learning improvement.

**How is data protected?** Practice data stays in an owner-filtered SQLite database. Loopback, session revocation and explicit retention controls protect normal app access. Device and backup permissions protect files. The saved MP3 comes from local English speech synthesis and FFmpeg encoding. Manual knowledge sharing and automated viva grading are deferred in the academic interface.

See the [adaptive algorithm](ADAPTIVE_ALGORITHM.md), [evaluation report](EVALUATION_REPORT.md) and [limits of the evidence](RESULTS_LIMITATIONS.md).

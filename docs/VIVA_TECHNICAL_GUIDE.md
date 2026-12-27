# NUKTA technical viva guide

**What problem does it solve?** A short summary can omit a topic, and the lecture may itself lack the evidence. Nukta distinguishes these situations and lets students inspect or recover an actual passage.

**What is the project contribution?** The team implemented explainable, budgeted adaptive sentence selection, source-based coverage repair and a study interface. PyMuPDF, SQLite, Windows speech and other dependencies provide existing services. The project uses local NLP and does not train a new model.

**How does retrieval work?** BM25 and sparse TF-IDF cosine similarity rank selected passages. The system quotes a real substring and links it to its source locator. It reports insufficient evidence when term support is weak. New chunk boundaries prefer sentences and whitespace. Direct terminology works better than exploratory paraphrases.

**What is adaptive about the summarizer?** Priority weights are 0.30 syllabus, 0.25 gap, 0.30 weakness and 0.15 historical exam importance. Normalize weights over available signals. In the academic interface a student can mark importance or a self-assessed review need. Gaps are estimated from omissions in the equal-budget baseline. Historical exam evidence stays unavailable in this workflow. The selector trades relevance, useful concepts, prerequisites and redundancy under a reading-time word cap.

**Which results can you claim?** Five published predictions reproduce from 300 available benchmark records. In four labeled lectures with a 30-word cap, concept coverage was 35.12% for TF-IDF and 42.26% for adaptive selection. Priority coverage was 43.19% and 59.70%. See the [evaluation table](EVALUATION_REPORT.md) for ROUGE, retained length and timing. Direct Recall@3 was 12/12. Exploratory paraphrase Recall@3 was 2/8. No independent student outcome evidence was collected.

**How are assessments and audio grounded?** MCQs reuse exact wording and use nearby evidenced terms as distractors. Feedback shows the answer's supporting passage. An unsupported source may yield too few usable questions. Audio Notes renders a saved summary through local English speech and FFmpeg, with Chrome serving playback from the returned MP3.

**How does it run locally?** The launcher builds the frontend and serves it with FastAPI on one loopback origin. Signed sessions and owner checks guard API access. The database and backups depend on filesystem protection. Remote models, community exchange and commercial features are deferred.

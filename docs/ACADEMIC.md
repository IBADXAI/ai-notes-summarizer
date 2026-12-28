# NUKTA Academic

**Ibad Kashif · BS Artificial Intelligence · CUSIT Peshawar · 28 December 2026**

## 1. Problem and objectives

Students often have more lecture material than they can revise in one sitting. A short summary can still miss the definition a student needs for an exam. Losing the surrounding context can also change how a statement is understood.

NUKTA is a local study assistant for Windows. Its main contribution is **Smart Adaptive Summarization**, a sentence selector that takes reading time, course priorities and self-reported weaknesses into account. A student can inspect the baseline, the personalised selection and the supporting text together.

The project has three objectives.

1. Turn lecture files or pasted notes into concise, traceable study material.
2. Let a student prioritise revision without sending private documents to a model provider.
3. Measure the effect of those priorities under a fixed reading budget and report failures as well as improvements.

### Scope and original requirements

The supplied university brief requires a documented evaluation source, authenticated private workspaces, document extraction, standard summaries, file exports and quality checks. [Appendix A](REQUIREMENTS.md) maps each requirement to code and tests. No separate teacher rubric was supplied.

Additional study features are notebooks, the adaptive comparison, automatic MCQs, scheduled flashcards and optional English audio. The academic interface omits the former chat, viva simulator, exchange, maps, studio, voice conversations, advanced analytics and model management. No document question-answering service is exposed. The archived retrieval experiment had poor results on reworded queries, and the current service has no question-answering route.

### Installation and first use

Use 64-bit Windows, Python 3.11–3.15 and Node.js with npm. The tested versions were Python 3.15.0 and Node.js 24.21.0. Extract the whole distribution into a writable folder. Double-click `START_NUKTA.bat` with internet access on first setup. The launcher prepares a virtual environment, installs missing packages, builds the interface, verifies the database and opens the local dashboard. Use its printed URL if another program occupies port 8765. Press Ctrl+C in the launcher to stop.

## 2. System architecture and data

```text
Browser on the student's PC
  React + TypeScript, local fonts, responsive CSS
           | same origin, /api, JSON or multipart uploads
           v
Uvicorn + FastAPI on 127.0.0.1
  |-- Auth, session validation, ownership checks
  |-- Document parsers and sentence selection
  |-- Quiz grading, flashcards, exports and optional audio
           | SQLAlchemy
           v
SQLite in the selected workspace
```

Vite and TypeScript build the interface. Node.js is needed for a build. The launcher serves the resulting static files and Python routes from one socket. The React client uses relative API URLs. In development, Vite proxies `/api` while preserving the original host.

### Database design

The active data model uses SQLite schema version 15. Primary keys identify rows. Foreign keys tie records to their owner directly or through a notebook. The database also retains older tables so upgrades can preserve previous work.

| Table or relationship | What it represents |
|---|---|
| `users` → `login_sessions` | A unique email, name and bcrypt hash. Each session stores a token ID, user ID and expiry. |
| `users` → `recovery_codes` | One code digest per enrolled account. The administrator’s temporary code has a 15-minute expiry. |
| `users` → `notebooks` → `sources` | Private collections and file metadata. A fingerprint prevents identical text in one notebook. |
| `sources` → `passages` | Ordered text with file locations, such as page or paragraph. |
| `users` → `summaries` | Title, selected text, settings, study points and short excerpt. The notebook link is optional. Adaptive notes can keep their baseline. |
| `notebooks` → `quiz_runs`, `attempts` | An active question sequence and completed answer records. Answers are graded on the server. |
| `notebooks` → `flashcards` → `card_reviews` | Prompt, answer, source link, revision, due date, interval, ease and review events. |

### Application workflow

Sign up and store the recovery code, or log in → create a notebook → import with consent → inspect extracted text → select sources → generate and compare → save or export → practise → log out. A direct paste takes a shorter path through **AI Summarizer**. It creates a temporary preview without a notebook. Saved summaries include up to 500 source characters. Use a retained notebook document to generate a quiz.

## 3. Standard extractive summarization

The input is a text-based PDF, DOCX, TXT or pasted text. Notebooks also accept PPTX, Markdown and CSV. PyMuPDF extracts PDF text, python-docx reads paragraphs and tables, and lxml reads slide XML. The cleaner normalises Unicode, whitespace and line breaks. Damaged, empty, unsupported or oversized inputs return an error. There is no OCR for scanned images.

### Ranking

The system splits text into sentence units, bounding long runs at 55 words and 500 characters. It removes common words from the ranking vocabulary. For term `t` in sentence `i`, let `c` be its count, `df` the number of sentences containing it, and `N` the number of sentences being ranked.

```text
TF       = 1 + ln(c)                         for c > 0
IDF      = 1 + ln((1 + N) / (1 + df))
term     = TF × IDF × sqrt(df) × titleBoost
sentence = sum(term) / sqrt(max(1, number of keyword occurrences))
```

A keyword in the title receives a factor of 2. Other keywords receive 1. The first sentence receives a factor of 1.15. Sentences shorter than four words receive a factor of 0.45. The square-root frequency factor favours repeated course topics. These adjustments distinguish the score from plain TF-IDF.

### Length and presentation

A chunk holds at most 1,200 units with up to 150 overlapping units. Each sentence costs the larger of its word count and its UTF-8 byte count divided by nine, rounded up. The system reduces each long-document chunk to at most ten distinct units of text within a 300-unit budget and merges the results recursively.

On the reduced sentence list, the target is the smaller of a cap and a fraction of the sentence count rounded up. **Short** uses 3 and 22%, **Medium** uses 6 and 42%, and **Long** uses 10 and 68%. Candidates with token-set Jaccard similarity above 0.8 to an already chosen sentence are skipped. Therefore some inputs produce fewer sentences.

The final view keeps source order, offers bullets or fixed headings and shows source-derived terms and important points. A term may have an example sentence instead of a formal definition. Compare the result with the full input before saving. Reopened summaries have only the saved excerpt for source comparison.

## 4. Smart Adaptive Summarization

The controlled baseline in [adaptive.py](../backend/app/adaptive.py) uses the standard TF-IDF ranking function on readable source sentences, without a title boost. It takes unique sentences in rank order while they fit the same word limit as the adaptive result. This is a different size rule from the ordinary Short, Medium and Long presets.

### Time, evidence and priorities

The budget is `max(0, floor((minutes − practice minutes) × words per minute))`. The screen uses 200 words per minute, zero reserved practice time and a maximum of 10,000 words. Both selectors stop at 100 sentences.

For each entered topic and up to 15 additional detected subjects, the system looks for a matching definition or another supporting sentence. A full match in the baseline gives gap 0. Related wording without the complete sentence gives 0.5. A supported topic omitted from the baseline gives 1. Unsupported or uncertain topics have no usable evidence. This gap describes baseline coverage. It does not measure the student's knowledge.

```text
P(topic) = sum(weight × value) / sum(weight) over available signals
Course importance 0.30    Gap 0.25    Weakness 0.30    Exam 0.15
```

A checked box supplies 1. An unchecked box is unknown and its weight drops out. An explicit numeric zero is included. The API accepts optional exam importance, while the screen leaves it unset. The current weakness input comes from the student. Quiz scores never silently change it.

### Greedy selection

Start with the 300 highest ranked sentences, add supporting evidence and direct prerequisite definitions. At each step skip duplicates, unmet direct prerequisites, sentences that exceed the remaining budget and candidates with redundancy above 0.8.

```text
gain  = 0.50 P + 0.25 R + 0.15 D + 0.10 C − 0.30 J
score = gain × reliability / (sentence words ^ 0.3)
```

Here `P` is the largest priority of a newly covered topic, or zero. `R` is one minus the zero-based rank divided by the number of ranked sentences. `D` indicates a definition or formula. `C` indicates any new topic. `J` is the maximum keyword-set intersection divided by union against earlier choices. Reliability is 1, or 0.65 for legacy unverified OCR lines.

Choose the highest positive score, break ties by earlier source position, update coverage and redundancy, and repeat. Display in source order with clickable evidence from the current preview. If no topic has usable evidence, reuse the baseline. Greedy selection cannot guarantee a globally best set.

**Worked example.** Use only `examples/Foundations.txt`, enter `Classification`, tick course importance and set 0.2 minutes. Both selections use 40 words. The baseline misses the definition. The priority is `(0.30 + 0.25) / 0.55 = 1`. The adaptive result includes the definition from paragraph 3. Opening its citation highlights the matching words.

## 5. Practice, exports and privacy

### Quizzes

The system looks for terms supported by source text. It replaces a term with a blank and offers the original term plus up to three alternatives from other definitions. It excludes conflicting alternatives, shuffles choices and gives preference to questions outside recent practice. At least two suitable concepts are needed. The server checks the current quiz token and question index, grades the chosen wording and returns scores and supporting quotes on completion. This tests recall of wording.

### Flashcards

Automatic cards pair terms with a source sentence or a saved glossary entry. Students may also write their own. Repeated front and back pairs are skipped. A card starts with ease 2.5. The modified SM-2 schedule maps Again, Hard, Good and Easy to 1, 3, 4 and 5. Again resets the repetition count and makes the card due today. Successful reviews use one day, then six days, then the previous interval multiplied by ease and rounded up, capped at 3,650 days.

After a success, with `d = 5 − rating`, ease becomes `max(1.3, ease + 0.1 − d × (0.08 + 0.02d))`. Revision numbers prevent a repeated submission from scheduling twice.

### Exports and audio

Drafts and owner-checked saved summaries can be downloaded as PDF, DOCX or UTF-8 TXT. Files contain the summary, available terms and important points, and a verification notice. Private notes and source excerpts are excluded. MP3 uses an English Windows desktop voice and local FFmpeg. The application checks for nonzero decoded samples and a duration within 0.1 second of the speech recording. It hides the audio tab if the startup probe fails.

### Security and recovery

Emails are lowercased and trimmed. Passwords retain their exact characters. Registration requires at least eight characters and at most 72 UTF-8 bytes. bcrypt hashes include a random salt. A signed JWT in an HttpOnly, SameSite Strict cookie identifies a server-side session. Sessions last up to 12 hours or 30 days with Remember me. Logout revokes the session. Database-specific cookie names prevent two running copies overwriting one another's new sessions.

The app checks resource ownership and rejects cross-origin browser writes. It binds to loopback and uses local HTTP. SQLite documents, copied databases and downloaded files are readable by people with filesystem access. Keep those files private. [Account recovery](RECOVERY.md) requires a one-use code. Students save one at registration or generate one after confirming their current password. If a code is lost or missing, a Windows administrator checks ownership before issuing a temporary one. A reset changes the bcrypt hash, rotates the code and revokes that user’s sessions.

## 6. Evaluation and conclusion

The existing [educational cases](../evaluation/data/educational_cases.json) contain four short lessons, eight source lines per lesson, a reference summary and labelled concepts. All four were used. No independent authorship, student assessment or separate licence is documented. [The verification report](TEST_REPORT.md) gives provenance, selection, metrics, individual results and the review checklist.

At a 30-word cap, mean weighted concept coverage was **43.19%** for the baseline and **59.70%** for adaptive selection. Mean reference unigram F1 was 0.4610 and 0.5141 respectively. Adaptive coverage improved in three lessons and fell in one. It missed the foreign-key definition in the database lesson. In graph traversal, one selected sentence described breadth-first search but lost the condition about equal edge costs. Exact quotes can still omit important conditions.

**Limitations.** The sample is small and uses supplied priorities for both selection and scoring. English rules can miss paraphrases. Long passages may need splitting. Adaptive input permits up to 500,000 characters, 5,000 readable sentences and 1,800 characters per segment. Audio needs compatible Windows components and accepts up to 6,000 readable characters per summary.

**Future work.** Collect permission-cleared lecture sets with independently prepared summaries and blinded ratings. Test whether students retain more after revision, and measure how often a summary drops a necessary condition.

**Conclusion.** The project demonstrates a reproducible way to change sentence selection for a student's priorities under a fixed time limit. The evidence supports that narrow claim. It does not establish improved exam scores or universal summarization quality.

### Supporting material

[Requirements checklist](REQUIREMENTS.md) · [Test results](TEST_REPORT.md) · [Genuine application screenshots](SCREENSHOTS.md) · [Roman Urdu guide](ROMAN_URDU.md)

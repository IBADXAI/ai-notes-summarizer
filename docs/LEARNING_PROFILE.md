# Quiz and learning profile

Build an Exam Intelligence plan to open the quiz builder. One active run per notebook can be resumed without saving the plan. The student explicitly accepts local retention before each quiz. Cancel discards all responses in the current run. Finish commits answered questions together. Delete a notebook's quiz history in Review learning history. A separate restored backup can contain earlier history.

## Scope of assessment

The assessment checks retrieval of wording from the selected course evidence. It cannot evaluate a free-form argument, prove conceptual understanding or forecast an exam grade. Unreviewed OCR is excluded. A supported topic can supply at most one question in each session.

- Multiple choice and true or false test an exact completion. Distractors are other syllabus terms with separate evidence. A full sentence and locator are returned for the answer and each alternative after grading.
- Short answers accept case and whitespace variations. Concept identification requires an explicit definition. A scenario completion requires a scenario cue in the source. Missing evidence suppresses a question.
- Numerical recall accepts only bounded decimals from complete scalar assignments. The validator compares decimal values. Expressions, conversions and inferred units are excluded.
- The mixed mode prefers unseen variants over the last 100 responses. It favours choice at first, unaided recall after success and recognition after an error. If all variants have appeared it favours the desired difficulty then older variants. The retry filter uses a last error or an estimate under 60%.

## Transparent estimate

For a topic use completed attempts from the most recent 5,000 in scope. The notebook history uses the whole notebook. Exam priority includes only attempts grounded in its selected lectures. Each attempt gets weight 2 raised to the power of negative age in days divided by 30. Require at least three attempts, two distinct question variants and total weight at least 1.5. A variant is identified by format, normalized term and supporting statement. Merely reshuffling choices cannot create a new variant.

Estimate recall as (1 + sum of weights for correct responses) / (2 + sum of weights). This shrinks sparse data toward one half. Display the observed counts even if the estimate is suppressed. The complement of an available estimate enters the weakness term of the [adaptive selector](ADAPTIVE_ALGORITHM.md). The half-life, cutoffs and difficulty levels are engineering assumptions for evaluation. They have no established predictive validity for this cohort. Confidence and elapsed wall time, including breaks, remain descriptive.

## Data and verification

The [daily flashcard collection](SPACED_REPETITION.md) keeps self-rated recall and its own history separately from graded evidence. Quiz errors and weak topics can seed the collection. Clearing graded history removes cards attached to the erased attempts.

SQLite revision 6 adds quiz_runs and attempts. The authenticated notebook API under /learn serves the current question, profile and latest 50 attempts. /start, /answer, /finish and /cancel use POST. The server keeps the key private until feedback is due. It checks the session token, index and deadline. A late response cannot change the score. The browser timer is advisory. Closing a tab leaves a resumable run and its deadline continues. Typed answers are graded in memory. Attempts retain evidence, outcome, timing and optional confidence. Changing a linked source invalidates dependent material. DELETE on /learn resets this notebook's quiz data only.

See backend/tests/test_quiz.py for fixed-time checks, evidence thresholds, answer verification, privacy, stale submissions and reset. See frontend/e2e/learning.spec.ts for timed reload, both feedback modes and the reset path.

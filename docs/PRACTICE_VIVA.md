# Practice viva

Import materials through My Notebooks. Select Viva, a notebook, up to 12 files and a focus. The tutor offers initials and partial credit. The strict examiner withholds hints and awards credit only for covering every selected term. A session stops at the chosen limit, when its question bank runs out, or when the student finishes early. Closing the screen saves submitted responses and the current question. Unsubmitted drafts are transient.

## Evidence and scoring

The bank considers up to 500 passages in each selected file and limits combined material to 300,000 characters. It interleaves sources, preferring definitions in conceptual mode, code in project mode and statements containing research cues in paper mode. Named declarations, identifiers and source lines supply code questions. All code files are treated as plain text, never imported, evaluated or executed. Notebook cleanup normalizes whitespace. Use the original editor when indentation matters. Only import material that is safe to store, with credentials removed.

Each prompt uses a subject and a cited passage. After filtering common words, take up to two, three or four distinct details in source order for beginner, intermediate or advanced difficulty. Exact, case-insensitive word matches earn one point each in tutor mode. A possible negation change or conflicting number flags the response and withholds credit for inspection. Full credit increases the next level, otherwise it decreases. An incomplete first response can prompt one targeted follow-up, within the limit. Follow-ups count as additional practice and prior feedback remains accessible.

### Worked rubric

For “Regression predicts numerical outcomes.” at beginner level the prompt names Regression. The assessed terms are predicts and numerical. A response containing predicts alone earns 1 of 2 with the tutor or 0 of 2 in strict mode. An answer covering both, with no polarity or quantity flag, earns 2 of 2. Challenging records the original assessment and the student's reason but removes that turn from both numerator and denominator. The app never silently replaces the original judgement.

These marks measure recall of particular words. Synonyms, valid alternate reasoning, negation scope, unsupported claims and code semantics require manual review. The six guidance styles use authored prompts with the original terms and excerpts retained. Urdu and Roman Urdu have no model quality evaluation. The interface does not claim automatic translation or reliable multilingual grading.

## Local data

Revision 8 stores up to 20 viva records per notebook with explicit consent. This includes submitted text, timestamps, elapsed wall time including breaks, source links, quotations, rubrics and challenges. Access to /api/notebooks/{book_id}/vivas requires the notebook owner. A session can be permanently removed from its list. Source deletion, replacement or a move removes dependent sessions. Separate backups may contain earlier versions.

See backend/tests/test_viva.py for a fixed-time rubric, challenges, possible contradictions, owner isolation and the inert code fixture. The Chrome journey in frontend/e2e/viva.spec.ts also exercises reload, feedback language, viewport fit and deletion.

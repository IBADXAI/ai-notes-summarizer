# Exam Intelligence

Create a notebook and import class materials, outlines and historical papers separately. Set the role of each file before analysis. Use a marking scheme as course material if it contains explanatory evidence. The planner does not infer a join between question numbers in separate files.

## What the counts mean

- Edit imported headings to use a single distinct concept on each line, optionally preceded by a chapter and >. A leading * gives that topic full syllabus weight. Other topics use 0.5. Headings alone are insufficient lecture evidence.
- Matching uses normalized, contiguous terms. Evidence opens the relevant line in the combined course text. Check the original before relying on an OCR result or an ambiguous word. A saved summary is checked for a mention independently of the lecture. Missing inputs are left unknown.
- The denominator is the number of selected historical files. Two matching lines in one file contribute one file to frequency. The details show up to ten matches per topic with location and a rule-based classification from the question verb. A line can be a mention, including an incidental mention. Only a single explicit whole-number mark or point value on a line with one matched topic contributes to that topic. An undistributed mark stays unknown. Historical mentions do not predict future questions or marks.
- The [priority rule](ADAPTIVE_ALGORITHM.md) uses missing course or summary coverage and historical frequency. Study time is split across at most the requested number of days, capped by the number of topics and minutes. The highest-ranked topic starts day one. There is no extra time added for each day. The countdown uses local calendar dates. Adjust study days to suit the chosen date.
- The adaptive extract sets aside at least 30% of the session for other work and limits reading to 10,000 words. It computes gaps against its own baseline. The dashboard compares an explicitly selected saved summary if supplied. A practice prompt blanks a literal occurrence from the cited sentence.

## Storage

GET and DELETE on /api/notebooks/{book_id}/exam read and clear the saved setup. PUT explicitly saves or replaces one setup per owned notebook. SQLite revision 5 saves identifiers, roles, topics, deadline and study settings. It omits paper text and results. Moving, correcting or removing referenced sources clears the setup. Deleting a summary clears its optional link. POST recomputes evidence from the current authorized material. No export, external model or automatic download is required.

The [learning profile](LEARNING_PROFILE.md) adds targeted mock exams, observed assessment counts and a weakness signal based on recent graded responses. It excludes attempts from unrelated lectures.

Verification is in backend/tests/test_exam.py and frontend/e2e/exam.spec.ts.

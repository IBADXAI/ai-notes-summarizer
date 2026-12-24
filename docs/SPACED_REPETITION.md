# Spaced repetition

Choose a notebook in Flashcards. Create personal cards or save cards made from a source, saved summary, incorrect quiz responses or weak topics. The generator draws on the existing extractive glossary and includes a traceable passage, including context when no formal definition exists. Check a generated term before learning it. Source generation skips unverified OCR. It examines up to 300 eligible sentences in the first 300 passages. The quiz generators use up to 500 recent attempts and the same weakness threshold as [assessments](LEARNING_PROFILE.md). Identical fronts and backs are deduplicated after case and whitespace normalization. A batch adds at most 40 cards to a notebook of at most 500.

## Daily queue

The API uses the local computer's calendar date. A card is due if its date is today or earlier. Overdue cards come first. Ratings are self-reports, kept separate from graded quiz evidence. The quick study modal on generated summaries is still a temporary study session. In Flashcards, Practice all and restarting a completed session do not update the schedule. Closing a daily session keeps all committed ratings. Reopening the queue loads outstanding cards, including any marked Again.

The scheduler adapts [Piotr Wozniak's SM-2 description](https://super-memory.com/english/ol/sm2.htm). It uses four visible choices and stores ease as an integer in hundredths, initially 250 with a floor of 130. Successful intervals begin at one day, then six days. Later intervals multiply the previous interval by the pre-review ease and round up to a whole day, capped at 3,650 days. Due dates count forward from the day of review.

|Rating|Quality|Effect|
|---|---|---|
|Again|1|Clear the streak and interval, keep ease and leave due today|
|Hard|3|Count successful recall and reduce ease by 0.14|
|Good|4|Count successful recall and keep ease|
|Easy|5|Count successful recall and increase ease by 0.10|

A daily pass visits each card once. The report counts Good and Easy as learned for that session. Another daily pass can repeat lapses. The Hard rating schedules the next successful interval. There is no automatic same-day Hard drill.

## Ownership and history

Revision 7 adds flashcards and card_reviews. The notebook owner can view the latest 50 ratings for each card, including times and dates, or reset review events and scheduling for the notebook. Editing restarts the schedule while retaining earlier review events. Deleting a card also deletes its review events. Source movement, replacement or deletion invalidates derived cards. Deleting a summary or resetting quiz history removes cards that depend on the corresponding record. Text copied into a personal card is independent of source links.

Writes run inside SQLite transactions. Rating, editing and deletion verify an optimistic revision counter under a write lock. A stale response cannot advance a card twice. Tests in backend/tests/test_cards.py inject a fixed local date across a year boundary and reopen the application. Browser checks in frontend/e2e/cards.spec.ts exercise keyboard, touch, layout, practice isolation, history and erasure.

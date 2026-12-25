# Content Studio

## Classroom demonstration

Create a private notebook. Add a short lecture with at least two distinct sentences and a CSV like this synthetic example.

```csv
Model,Accuracy (%)
Model A,72.5
Model B,81
Model C,77
```

Choose both files in Content Studio and prepare a five-slide presentation. Inspect the bars, original rows and speaker notes. Select the cover to check the title, student and course. Use the slide selector for text and references. Save a version, revise a section, then save again. Opening the earlier version restores its original wording. Download a PPTX to inspect the editable slides, native chart, embedded workbook and notes. A signed-in student can download without saving a version. Their downloads are outside application control.

With prose only, try the other materials. A glossary requires explicit definitions. A comparison table aligns terms, source details and references. The SVG diagram groups excerpts under a common root. The schedule divides the chosen minutes among supported topics. For matched fill-in questions and answers, select the same files in the same order and leave the passages unchanged. Printable cards are separate from scheduled reviews. Audio explanations open [Audio Studio](AUDIO_STUDIO.md) with its own voice and retention options.

## Processing and storage

- Authenticated notebook routes under `/api/notebooks/{book_id}/content` offer draft, save, version list, read, delete and export. Drafts and exports run synchronously in memory. Cancel abandons a pending read, draft or download in the browser. A bounded server computation may finish. Explicit save and delete operations complete independently.
- Select 1–8 owned sources up to 250,000 characters in total. Review OCR before use. The extractor considers the first 500 passages and up to 250 eligible sentences per file. It interleaves documents, removes repeated sentences and ranks material for shorter reviews. Labels such as objectives, dataset, results and limitations require matching words. The extractor can misclassify a sentence and cannot verify the underlying study.
- Decks contain 3–30 slides including the cover and sources. Presets offer 5, 8, 10 and 12. A deck needs enough distinct passages or charts to fill the requested count. Slide bodies are limited to 340 characters. Use speaker notes for technical detail. Shorten very long tokens. Keep sensitive material out of notes since the original passage and full citation travel with the deck.
- Charts use two-column CSVs with one header row, 2–8 records, short labels and plain decimal values. Unsupported tables never generate estimated data. Chart labels and values are checked again on save and export. Bars include zero. No fabricated bibliographic metadata or author names are added.
- The server rebuilds the ordered evidence and verifies its checksum before publishing. Altered sections are labeled Edited. User edits can change meaning. Review them before use. Page numbers apply to PDF and DOCX, slide numbers to PPTX. Markdown escapes markup, CSV protects formula-like cells and SVG uses escaped static text. The interactive section preview is approximate. Office layout depends on installed fonts.
- SQLite revision 10 adds private versions containing selected source IDs, text, evidence, notes, title, student and course details. Explicit save creates a new row. Changing or deleting a linked source invalidates dependent versions. Notebook deletion removes all versions. Local backups and downloaded copies have separate retention.

## Verification

Run `python -m pytest tests/test_content.py` with the backend environment in backend. Run `npm.cmd run test:e2e -- content.spec.ts` in frontend. The automated checks reopen PPTX, DOCX, PDF, SVG, text, Markdown and CSV, compare chart values, check slide counts and exercise cross-account denial and source invalidation. The browser test includes invalid counts, navigation, two versions, editing, downloads, phone width, accessibility and request origins.

An isolated LibreOffice profile converted a synthetic 10-slide deck and one-page comparison DOCX to PDF. Page bounds were checked for every word in both conversions and a native PDF. Reviewed the cover, chart, long text, references and comparison tables. The original chart auto-scaled its minimum to 68. The updated chart was rendered again with a zero baseline. This covers the sample Latin-script documents. Complex scripts, other Office versions and every combination of maximum field lengths still need review.

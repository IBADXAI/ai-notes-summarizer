# Knowledge Maps

Select up to four notebooks and press **Build map**. The source must contain explicit definitions or repeated terms. For a classroom demonstration add these two short synthetic lectures as separate notebooks.

- Statistics. Probability is a measure of uncertain events. Variance is the average squared deviation. Variance and probability appear in many applications.
- Machine learning. Bayesian networks are models of uncertain events. Classification is a technique for predicting categories. Classification requires probability.

Focus on Probability. A co-mention links to Variance, a prerequisite links to Classification and a tentative connection suggests Bayesian networks because the two descriptions share words. Read each supporting passage before accepting the relationship. Reject a link to hide it, open Rejected links to restore it, or enter your own corrected description. A correction stays separate from the original relationship label.

## Display and access

Connections shows the selected topic and its neighbors. Select any topic to expand its immediate neighborhood. The mind map groups filtered concepts by notebook. The optional perspective view projects a rotated graph into SVG with a depth-dependent scale and an orbit control. All views use browser graphics without WebGL or an external layout service. Zoom, drag the background or scroll inside the diagram. The focus filter narrows the topics you start from. The connections filter narrows their neighbors.

Use the topic buttons, keyboard Enter or Space, the passage under the diagram and the expandable text list for keyboard or screen reader exploration. The color and text for review follow the [learning profile](LEARNING_PROFILE.md). The estimate comes from the exact normalized topic in that notebook. Scores below 0.60 are flagged for review. Insufficient evidence leaves the estimate blank with an explanation.

Download SVG exports the current diagram and a text key. It contains private notebook labels, topic names, review estimates and displayed decisions. An explicit checkbox includes source references and quotations. Review the image before using it outside Nukta. There is no external transfer.

## Evidence and limits

The local service checks ownership of every selected notebook. It skips unreviewed OCR, considers up to 300 passages and 200 qualifying sentences per book in source order and keeps at most eight topics per book. Explicit definitions take priority. Short prose with few definitions can supply repeated keywords. Each topic retains the original sentence, filename and locator.

Co-mention establishes only that two terms occur in the same sentence. Prerequisites require an exact positive sentence such as “Classification requires probability.” Matching depends on simple English patterns. Separate notebooks may propose a connection based on identical terms or two or more shared content words. These suggestions can connect unrelated meanings and remain labeled Inferred even when confirmed. The map cannot establish causality or mastery of a course.

POST /api/maps computes the graph in memory. POST /api/maps/review reconstructs the selected graph and rejects missing links before writing. SQLite revision 11 stores explicit owner decisions with edge identifiers, basis and passage anchors. Clearing a decision removes it. Deleting, moving or changing a supporting source invalidates its decisions. Rebuild a previously open map to see changes made in other windows.

Run the backend tests in tests/test_maps.py and the browser journey in e2e/maps.spec.ts with the [test plan](TEST_PLAN.md). The fixture includes negative wording, a real direction, low-evidence and graded topics, two accounts and a moved source.

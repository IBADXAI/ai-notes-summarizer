"""Reopen the files saved by the Chrome journey. Run after test:e2e."""
from pathlib import Path
import unicodedata

import pymupdf
from docx import Document


def normalize(value):
    return " ".join(unicodedata.normalize("NFKC", value).split())


def verify():
    root = Path(__file__).resolve().parents[1] / "frontend/test-results"
    for name in ("standard", "adaptive", "reopened", "draft"):
        paths = list(root.rglob(name + ".txt"))
        assert len(paths) == 1, f"Run the full browser suite before checking {name}"
        path = paths[0]
        text = path.read_text(encoding="utf-8")
        body = text.split("\nSummary\n", 1)[1].split("\n\nKey Terms")[0].split("\n\nAI summaries")[0]
        lines = [normalize(s.removeprefix("- ")) for s in body.splitlines() if s.strip()]
        assert lines
        docx = "\n".join(p.text for p in Document(path.with_suffix(".docx")).paragraphs)
        with pymupdf.open(path.with_suffix(".pdf")) as doc:
            pdf = "\n".join(p.get_text() for p in doc)
        for line in lines:
            assert line in normalize(docx) and line in normalize(pdf), name
        print(f"{name} | TXT, DOCX and PDF agree on {len(lines)} non-empty summary lines")


if __name__ == "__main__":
    verify()

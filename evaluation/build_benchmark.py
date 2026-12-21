"""Stream the public test splits and select a reproducible, size-bounded benchmark."""

import hashlib
import html
import json
import os
import re
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE / "data"
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = "1"
os.environ["HF_HUB_DISABLE_XET"] = "1"
os.environ["HF_HOME"] = str(HERE / ".cache" / "huggingface")

import pandas as pd
from datasets import load_dataset

SEED = 42
SCITLDR = "allenai/scitldr"
ARXIV = "ccdv/arxiv-summarization"
DATASETS = {
    SCITLDR: {
        "config": "Abstract",
        "revision": "c98fffced6f36055ef7e11ab3bf6609d2f92825b",
        "path": "Abstract/test/0000.parquet",
        "fields": {
            "source": "source sentences joined in order",
            "reference": "first nonempty target",
            "paper_id": "upstream paper_id",
        },
        "license": "Apache-2.0 per dataset_infos.json and card text. The Hub license tag is unknown.",
        "license_url": "https://huggingface.co/datasets/allenai/scitldr/blob/main/dataset_infos.json",
        "sample_count": 200,
        "min_words": 40,
        "max_pair_bytes": 3200,
    },
    ARXIV: {
        "config": "document",
        "revision": "240aaf1a969b3f8cd0ade6986bfad0cd730ee288",
        "path": "document/test-00000-of-00001.parquet",
        "fields": {"source": "article", "reference": "abstract"},
        "license": "Unspecified on the dataset card. Check individual paper rights before redistribution.",
        "license_url": "https://huggingface.co/datasets/ccdv/arxiv-summarization/blob/main/README.md",
        "sample_count": 100,
        "min_words": 2400,
        "max_pair_bytes": 41000,
    },
}


def clean(text):
    text = unicodedata.normalize("NFC", html.unescape(text or ""))
    text = re.sub(r"[\x00-\x08\x0b\x0e-\x1f\x7f\u200b\ufeff\ufffd]", " ", text)
    text = re.sub(r"</?S>", " ", text)
    text = re.sub(r"@xmath\d+", "[math]", text)
    text = text.replace("@xcite", "[citation]")
    # Some converted papers have thousands of space-separated table rules.
    text = re.sub(r"(?<!\S)([^\w\s]|_)(?:\s+\1){3,}(?!\w)", " ", text)
    text = re.sub(r"(?<!\w)_(?!\w)", " ", text)
    text = " ".join(text.split())
    return re.sub(r" +([,.;:!?%)])", r"\1", text).replace("( ", "(")


def extract(name, item):
    if name == SCITLDR:
        targets = (clean(t) for t in item["target"] or [])
        return clean(" ".join(item["source"] or [])), next(filter(bool, targets), "")
    abstract = clean(item["abstract"])
    abstract = re.sub(r"^(?:= [\d.]+ cm )?\* abstract \* ", "", abstract, flags=re.I)
    return clean(item["article"]), abstract


def sample(name, config):
    # The published Parquet conversion also avoids executing SciTLDR's legacy loader script.
    path = f"{name}@{config['revision']}/{config['path']}"
    stream = load_dataset(
        "parquet", data_files={"test": "hf://datasets/" + path},
        split="test", streaming=True, token=False,
    )
    candidates = []
    seen = set()
    scanned = 0
    for index, item in enumerate(stream):
        scanned += 1
        source, reference = extract(name, item)
        words = len(source.split())
        if words < config["min_words"] or len(reference.split()) < 5 or source == reference:
            continue
        if len(source.encode()) + len(reference.encode()) > config["max_pair_bytes"]:
            continue
        fingerprint = hashlib.sha256(source.casefold().encode()).digest()
        if fingerprint in seen:
            continue
        seen.add(fingerprint)
        row = {
            "id": f"{name.split('/')[1]}-test-{index:04d}",
            "dataset": name,
            "split": "test",
            "source": source,
            "reference": reference,
            "source_words": words,
        }
        if item.get("paper_id"):
            row["paper_id"] = item["paper_id"]
        candidates.append(row)

    count = config["sample_count"]
    if len(candidates) < count:
        raise ValueError(f"Found only {len(candidates)} eligible rows in {name}")
    frame = pd.DataFrame(candidates).sort_values(["source_words", "id"])
    # Split ranks, not word counts, so ties never collapse a quartile.
    quartile = pd.qcut(range(len(frame)), 4, labels=False)
    chosen = frame.groupby(quartile).sample(n=count // 4, random_state=SEED).sort_values("id")
    words = chosen.source_words
    stats = {
        **config,
        "url": f"https://huggingface.co/datasets/{name}",
        "data_url": f"https://huggingface.co/datasets/{name}/resolve/{config['revision']}/{config['path']}",
        "split": "test",
        "scanned": scanned,
        "eligible": len(frame),
        "sample_count": len(chosen),
        "source_words": {
            "min": int(words.min()), "median": float(words.median()), "max": int(words.max())
        },
    }
    print(f"{name}  {scanned} scanned, {len(frame)} eligible, {len(chosen)} selected", flush=True)
    return chosen.to_dict("records"), stats


def main():
    rows = []
    stats = {
        "seed": SEED,
        "rationale": (
            "Pair short scientific abstracts and TLDRs with long papers and abstracts to test "
            "single and multi-chunk summarization on a local computer. Equal draws across four "
            "source-length quartiles cover the eligible length range. These scientific texts "
            "do not represent all student notes. Size caps exclude the longest papers."
        ),
        "method": (
            "Stream both full test splits. Normalize HTML entities, Unicode, whitespace and punctuation. "
            "Remove repeated separator runs and standalone underscores. Label missing math and "
            "citation markers without reconstructing their contents. "
            "Drop duplicates by case-folded source, identical source/reference pairs and references "
            "under five words. Apply the reported source word minima and combined source/reference "
            "UTF-8 byte caps without truncation. Sample without replacement in each quartile."
        ),
        "fields": {
            "id": "dataset name, test split and zero-based row in the pinned file",
            "dataset": "Hugging Face repository", "split": "test",
            "source": "cleaned input", "reference": "held-out summary",
            "source_words": "whitespace-delimited source word count", "paper_id": "SciTLDR only",
        },
        "datasets": {},
    }
    for name, config in DATASETS.items():
        selected, stats["datasets"][name] = sample(name, config)
        rows.extend(selected)

    payload = json.dumps(rows, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    if len(rows) != 300 or len(payload) >= 5_000_000:
        raise ValueError(f"Unexpected sample count or size, {len(rows)} rows and {len(payload)} bytes")
    stats.update(sample_count=len(rows), bytes=len(payload), sha256=hashlib.sha256(payload).hexdigest())
    DATA.mkdir(exist_ok=True)
    (DATA / "benchmark.json").write_bytes(payload)
    (DATA / "dataset_stats.json").write_text(
        json.dumps(stats, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n"
    )
    print(f"Saved {len(rows)} records in {len(payload):,} bytes")


if __name__ == "__main__":
    main()

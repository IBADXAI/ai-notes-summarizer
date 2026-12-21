"""Offline regression tests for the benchmark and the ROUGE implementation."""

import json
from collections import Counter

import pytest

from evaluate_summaries import DATA, benchmark_samples, rouge


def test_rouge_normalizes_case_and_ignores_placeholders():
    assert rouge("- Ice [math] flows!", "ice flows [citation]") == {
        "rouge_1": 1, "rouge_2": 1, "rouge_l": 1
    }


def test_rouge_clips_repeated_matches_and_counts_order():
    assert rouge("ice ice ice", "ice ice") == pytest.approx({
        "rouge_1": 4 / 5, "rouge_2": 2 / 3, "rouge_l": 4 / 5
    })
    assert rouge("a b c", "c b a") == pytest.approx({
        "rouge_1": 1, "rouge_2": 0, "rouge_l": 1 / 3
    })


def test_rouge_handles_no_tokens_or_matches():
    for example in ("", "other words", "!!!"):
        assert not any(rouge(example, "ice").values())
    assert not any(rouge("", "").values())


def test_benchmark_integrity():
    payload = (DATA / "benchmark.json").read_bytes()
    stats = json.loads((DATA / "dataset_stats.json").read_text(encoding="utf-8"))
    rows = json.loads(payload)
    assert len(payload) == stats["bytes"] < 5_000_000
    assert len({row["id"] for row in rows}) == len(rows) == stats["sample_count"] == 300
    assert len({row["source"].casefold() for row in rows}) == len(rows)
    assert Counter(r["dataset"] for r in rows) == {
        "allenai/scitldr": 200, "ccdv/arxiv-summarization": 100
    }
    for row in rows:
        assert row["split"] == "test"
        assert row["source_words"] == len(row["source"].split())
        assert row["reference"].strip() and row["source"] != row["reference"]
        if row["dataset"] == "ccdv/arxiv-summarization":
            assert row["source_words"] >= 2400
        for field in ("source", "reference"):
            assert " ".join(row[field].split()) == row[field]
            assert "\ufffd" not in row[field]


def test_published_scores_match_references():
    predictions = json.loads((DATA / "predictions.json").read_text(encoding="utf-8"))
    samples = benchmark_samples()
    assert len(samples) == len(predictions) == 5
    for sample, result in zip(samples, predictions, strict=True):
        assert sample["id"] == result["id"]
        assert result["compression_ratio"] == round(result["summary_words"] / sample["source_words"], 4)
        for metric, expected in rouge(result["summary"], sample["reference"]).items():
            assert result[metric] == pytest.approx(expected)

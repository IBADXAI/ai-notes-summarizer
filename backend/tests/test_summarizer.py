from app.schemas import SummarizeRequest
from app.summarizer import chunk_text, summarize

NOTES = (
    "A watershed is an area of land that drains into a common outlet. "
    "Rainfall supplies water to streams and lakes. "
    "Runoff is water that flows over the ground. "
    "Infiltration is the movement of water into soil. "
    "An aquifer is a layer of rock that stores groundwater. "
    "Evaporation is the change from liquid water to vapor. "
    "Condensation is the change from water vapor to liquid. "
    "Transpiration is the release of water vapor by plants. "
    "Paved surfaces reduce infiltration and increase runoff. "
    "Trees can slow runoff during intense storms."
)


def test_short_note_has_no_invented_filler():
    note = "Clouds contain water droplets."
    result = summarize(SummarizeRequest(text=note))
    assert result.summary == "- " + note
    assert result.key_takeaways == [note]
    assert all(item.definition == note and item.term in note for item in result.key_terms)
    assert result.chunk_count == result.compression_ratio == 1


def test_lengths_styles_and_source_grounding():
    results = [
        summarize(SummarizeRequest(text=NOTES, length=length))
        for length in ("short", "medium", "long")
    ]
    assert 0 < results[0].compression_ratio < results[1].compression_ratio < results[2].compression_ratio <= 1
    for result in results:
        assert result.engine_used == "extractive"
        points = result.summary.splitlines()
        assert all(line.startswith("- ") and line[2:] in NOTES for line in points)
        assert 6 <= len(result.key_terms) <= 10
        assert len({t.term.casefold() for t in result.key_terms}) == len(result.key_terms)
        for item in result.key_terms:
            assert item.term in item.definition and item.definition in NOTES
        assert 3 <= len(result.key_takeaways) <= 5
        assert all(point in NOTES for point in result.key_takeaways)
    structured = summarize(SummarizeRequest(text=NOTES, style="structured_headings"))
    assert structured.summary.startswith("## Overview\n")
    assert "## Key details\n" in structured.summary
    assert any(point not in results[0].summary for point in results[0].key_takeaways)


def test_long_text_chunk_overlap_and_merge():
    lines = [f"Section {n} describes a separate example of water flow today." for n in range(260)]
    chunks = chunk_text(lines)
    assert len(chunks) == 3
    assert chunks[0][-15:] == chunks[1][:15]
    assert chunks[-1][-1] == lines[-1]
    assert all(len(" ".join(chunk).split()) <= 1200 for chunk in chunks)
    sections = [
        "Forests protect fragile habitats and shelter many woodland birds.",
        "Wetlands absorb floodwater and support native aquatic species.",
        "Deserts experience low rainfall and extreme temperature changes.",
    ]
    text = " ".join((sentence + " ") * 130 for sentence in sections)
    result = summarize(SummarizeRequest(text=text, length="long"))
    assert result.chunk_count >= 3
    assert all(result.summary.count(sentence) == 1 for sentence in sections)


def test_summarize_requires_auth_and_valid_input(client):
    url = "/api/summarize"
    assert client.post(url, json={"text": NOTES}).status_code == 401
    account = {"email": "reader@example.com", "password": "test-password"}
    assert client.post("/api/auth/register", json=account).status_code == 201
    for changes in ({"text": " \t "}, {"length": "huge"}, {"style": "html"}, {"model": "other"}):
        assert client.post(url, json={"text": NOTES, **changes}).status_code == 422
    response = client.post(url, json={
        "text": NOTES, "title": "Water", "length": "medium", "style": "structured_headings"
    })
    assert response.status_code == 200
    assert set(response.json()) == {
        "summary", "key_terms", "key_takeaways", "engine_used", "chunk_count", "compression_ratio"
    }
    assert response.json()["engine_used"] == "extractive"
    assert client.get("/api/summaries").json() == []

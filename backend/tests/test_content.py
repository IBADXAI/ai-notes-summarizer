import csv
from io import BytesIO, StringIO
from xml.etree import ElementTree
from zipfile import ZipFile

import pymupdf
import pytest
from docx import Document
from pptx import Presentation

from test_notebooks import add, create, register

LECTURE = """Regression is a method for predicting numerical outcomes.
Classification is a method for predicting discrete labels.
The objective is to compare the two approaches.
A dataset is a collection of observations.
Training data is used to fit the model.
Evaluation is performed with a separate test set.
The algorithm updates its parameters using labeled examples.
The results depend on the representativeness of the sample.
A limitation is sensitivity to missing data.
Future work includes investigating missing values.
Validation is a method for comparing candidate models.
Overfitting means memorising patterns in training examples."""
CHART = "Model,Accuracy (%)\nModel A,72.5\nModel B,81\nModel C,77"


@pytest.fixture
def studio(client):
    register(client)
    book = create(client)
    ids = [add(client, book, name, data.encode()).json()["id"]
           for name,data in (("lecture.txt",LECTURE),("observations.csv",CHART))]
    return book + "/content", ids


def draft(client, path, ids, kind="slides", count=5):
    plan = dict(ids=ids, kind=kind, count=count)
    response = client.post(path+"/draft", json=plan)
    assert response.status_code == 200, response.text
    result = response.json()
    rows = [{k:row[k] for k in ("heading","body","notes")} for row in result["sections"]]
    return dict(title="Model evaluation", course="Applied machine learning", student="Example student",
                plan=plan, sections=rows, checksum=result["checksum"])


@pytest.mark.parametrize("count",[5,8,10,12,6])
def test_slide_counts_and_validated_chart(client, studio, count):
    path, ids = studio
    data = draft(client,path,ids,count=count)
    data["sections"][1]["notes"] = "Explain the observation."
    result = client.post(path+"/export/pptx", json=data)
    assert result.is_success, result.text[:120]
    deck = Presentation(BytesIO(result.content))
    assert len(deck.slides) == count
    assert "Explain the observation." in deck.slides[2].notes_slide.notes_text_frame.text
    assert "lecture.txt" in deck.slides[-1].notes_slide.notes_text_frame.text
    values = next(s.chart for s in deck.slides[1].shapes if s.has_chart).series[0].values
    assert list(values)==[72.5,81,77]
    with ZipFile(BytesIO(result.content)) as package:
        assert all(b'TargetMode="External"' not in package.read(name) for name in package.namelist()
                   if name.endswith(".rels"))
    data["sections"][0]["body"] = "Unapproved values"
    assert client.post(path+"/export/pptx",json=data).status_code==422


def test_versions_and_source_invalidation(client,studio):
    path,ids=studio
    data=draft(client,path,ids)
    first=client.post(path+"/save",json=data).json()
    assert first["version"]==1
    url=path+"/"+str(first["id"])
    data["parent"]=first["id"]
    data["sections"][1]["body"]="A revised explanation."
    second=client.post(path+"/save",json=data).json()
    assert second["version"]==2
    assert not client.get(url).json()["sections"][1]["edited"]
    assert client.get(path+"/"+str(second["id"])).json()["sections"][1]["edited"]
    assert client.post(path+"/save",json=dict(data,checksum="0"*64)).status_code==409
    register(client,"other@example.com")
    other=create(client)+"/content"
    assert client.get(url).status_code==404
    assert client.delete(url).status_code==404
    assert client.post(other+"/export/pptx",json=data).status_code==404
    client.post("/api/auth/login",json={"email":"learner@example.com","password":"student-pass"})
    assert client.delete(url).status_code==204
    assert len(client.get(path).json())==1
    client.post(path.removesuffix("/content")+"/remove",json={"ids":ids[:1]})
    assert not client.get(path).json()


def test_documents_and_escaping(client,studio):
    path,ids=studio
    data=draft(client,path,ids[:1],"comparison")
    data["sections"][0]["body"]="=HYPERLINK(1)"
    data["student"]="+Test"
    for fmt in ("md","csv","txt","svg","docx","pdf"):
        result=client.post(path+"/export/"+fmt,json=data)
        assert result.status_code==200
        buf=BytesIO(result.content)
        if fmt=="docx":
            doc=Document(buf)
            assert len(doc.tables[0].rows)==len(data["sections"])+1
            assert "lecture.txt" in doc.tables[0].cell(1,2).text
        elif fmt=="pdf":
            with pymupdf.open(stream=result.content,filetype="pdf") as doc:
                assert "lecture.txt" in doc[0].get_text()
                assert "Page 1" in doc[0].get_text()
        elif fmt=="csv":
            table=list(csv.reader(StringIO(result.content.decode("utf-8-sig"))))
            assert table[1][4].startswith("'=") and table[1][1]=="'+Test"
        elif fmt=="svg":
            assert ElementTree.fromstring(result.content).tag.endswith("svg")
        else:
            assert "lecture" in result.text
    assert client.post(path+"/export/pptx",json=data).status_code==422


def test_each_draft_and_insufficient_evidence(client,studio):
    path,ids=studio
    for kind in ("guide","lecture","revision","glossary","faq","comparison","practice",
                 "answers","cards","report","diagram","schedule","concepts"):
        data=draft(client,path,ids[:1],kind)
        assert data["sections"]
        if kind=="practice":
            assert "____" in data["sections"][0]["body"]
        if kind=="schedule":
            assert sum(int(r["heading"].split(" · ")[1].split()[0]) for r in data["sections"])==60
    too_many=client.post(path+"/draft",json=dict(ids=ids,kind="slides",count=30))
    assert too_many.status_code==422 and "supports up to" in too_many.json()["detail"]

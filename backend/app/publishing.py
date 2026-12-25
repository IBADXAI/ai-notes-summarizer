"""Local, in-memory academic exports. Chart data comes only from validated input."""

import csv
import re
import textwrap
from io import BytesIO, StringIO
from typing import Literal
from urllib.parse import quote
from xml.sax.saxutils import escape

from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import RGBColor
from fastapi import HTTPException, Response
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Table, TableStyle

from .exports import _pdf_lock, _register_fonts

Format = Literal["pdf", "docx", "txt", "md", "csv", "pptx", "svg"]
MIME = dict(pdf="application/pdf", docx="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            txt="text/plain", md="text/markdown", csv="text/csv", svg="image/svg+xml",
            pptx="application/vnd.openxmlformats-officedocument.presentationml.presentation")
THEMES = {"navy":("142F4F", "BD4624"), "forest":("123F36","126A5F"), "ink":("2C2535","7B3956")}


def meta(data):
    return "   ·   ".join(x for x in (data.student, data.course) if x)


def source(row):
    return ("Edited · " if row["edited"] else "") + row["ref"]


def guard(cell):
    return "'" + cell if cell.lstrip().startswith(("=", "+", "-", "@")) or cell[:1] in ("\t","\r","\n") else cell


def flat(data, rows, fmt):
    if fmt == "csv":
        out = StringIO(newline="")
        writer = csv.writer(out, quoting=csv.QUOTE_ALL)
        writer.writerow(["Title","Student","Course","Heading","Content","Reference","Notes"])
        for r in rows:
            writer.writerow([guard(s) for s in (data.title, data.student, data.course, r["heading"],
                                               r["body"], source(r), r["notes"])])
        return out.getvalue().encode("utf-8-sig")
    md = fmt == "md"

    def clean(text):
        if not md:
            return text
        return re.sub(r"([\\\[\]()!*#_~|>+.\x60-])", r"\\\1", escape(text))

    lines = [("# " if md else "")+clean(data.title), clean(meta(data))]
    for row in rows:
        lines.extend([("## " if md else "")+clean(row["heading"]),clean(row["body"]),
                      clean(source(row)),clean(row["notes"])])
    if data.branding:
        lines.append("Nukta")
    return "\n\n".join(line for line in lines if line).encode("utf-8")


def word(data, rows):
    document = Document()
    document.core_properties.author = ""
    document.core_properties.last_modified_by = ""
    document.core_properties.title = data.title
    for style in ("Title", "Heading 1"):
        document.styles[style].font.color.rgb = RGBColor.from_string(THEMES[data.theme][0])
    footer = document.sections[0].footer.paragraphs[0]
    footer.add_run("Nukta   ·   " if data.branding else "").italic = True
    footer.add_run("Page ")
    field = OxmlElement("w:fldSimple")
    field.set(qn("w:instr"), "PAGE")
    footer._p.append(field)
    document.add_heading(data.title, level=0)
    if meta(data):
        document.add_paragraph(meta(data))
    if data.plan.kind in ("comparison","glossary","cards","schedule"):
        table = document.add_table(rows=0, cols=3)
        table.style = "Table Grid"
        for cols in [["Topic","Detail","Reference"], *[[r["heading"],r["body"],source(r)] for r in rows]]:
            for cell, value in zip(table.add_row().cells, cols):
                cell.text = value
    else:
        for row in rows:
            document.add_heading(row["heading"], 1)
            document.add_paragraph(row["body"])
            document.add_paragraph(source(row), "Caption")
            if row["notes"]:
                document.add_paragraph(row["notes"])
    out = BytesIO()
    document.save(out)
    return out.getvalue()


def pdf(data, rows):
    _register_fonts()
    primary, accent = ["#"+c for c in THEMES[data.theme]]
    out = BytesIO()
    doc = SimpleDocTemplate(out, pagesize=A4, title=data.title, author="",
                            leftMargin=48, rightMargin=48, topMargin=50, bottomMargin=58)
    def block(text, size=11, color=primary, bold=False):
        style = ParagraphStyle("content",fontName="NotesBold" if bold else "Notes",fontSize=size,
                               leading=size*1.4, spaceAfter=7, textColor=colors.HexColor(color))
        return Paragraph(escape(text).replace("\n","<br/>"),style)
    story = [block(data.title,24,primary,True)]
    if meta(data):
        story.append(block(meta(data),12,accent))
    if data.plan.kind in ("comparison","glossary","cards","schedule"):
        cells = [[block(c,10,"#FFFFFF",True) for c in ["Topic","Detail","Reference"]]]
        for row in rows:
            cells.append([block(row["heading"],10,primary,True),block(row["body"],10),block(source(row),9)])
        table = Table(cells,colWidths=[115,218,150],repeatRows=1,splitInRow=1)
        table.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),colors.HexColor(primary)),
                                   ("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white,colors.HexColor("#F4F3EF")]),
                                   ("VALIGN",(0,0),(-1,-1),"TOP"),("TOPPADDING",(0,0),(-1,-1),8)]))
        story.append(table)
    else:
        for row in rows:
            story.append(KeepTogether([block(row["heading"],14,primary,True), block(row["body"]),
                                       block(source(row),9,accent)]))
            if row["notes"]:
                story.append(block(row["notes"],10))
    def footer(canvas, doc):
        canvas.setStrokeColor(colors.HexColor(accent))
        canvas.line(48,43,A4[0]-48,43)
        canvas.setFont("Notes",9)
        if data.branding:
            canvas.drawString(48,26,"Nukta")
        canvas.drawRightString(A4[0]-48,26,f"Page {doc.page}")
    doc.build(story,onFirstPage=footer,onLaterPages=footer)
    return out.getvalue()


def diagram(data, rows):
    primary, accent = THEMES[data.theme]
    parts = []
    def lines(value, width, x, y, size, color):
        for line in textwrap.wrap(value, width):
            parts.append(f'<text x="{x}" y="{y}" font-size="{size}" fill="#{color}">{escape(line)}</text>')
            y += size+10
        return y
    y = lines(data.title, 45, 36, 56, 28, primary)
    y = lines(meta(data),65,36,y+3,17,primary)
    start = y
    for r in rows:
        y += 30
        parts.append(f'<path d="M36 {start} V{y-6} H76" stroke="#{accent}" stroke-width="2" fill="none"/>')
        parts.append(f'<circle cx="76" cy="{y-6}" r="5" fill="#{accent}"/>')
        start=y-6
        y=lines(r["heading"],55,98,y,21,accent)
        y=lines(r["body"],72,98,y,17,primary)
        y=lines(source(r),84,98,y,14,primary)
    if data.branding:
        y=lines("Nukta",20,36,y+22,16,primary)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="{y+25}" '
            f'font-family="Arial,sans-serif" viewBox="0 0 1100 {y+25}">'
            '<rect width="100%" height="100%" fill="#FAF8F3"/>'+ "".join(parts)+"</svg>").encode()


def slides(data, rows):
    from pptx import Presentation
    from pptx.chart.data import CategoryChartData
    from pptx.dml.color import RGBColor
    from pptx.enum.chart import XL_CHART_TYPE
    from pptx.enum.shapes import MSO_SHAPE
    from pptx.util import Inches, Pt

    deck = Presentation()
    deck.slide_width, deck.slide_height = Inches(13.333), Inches(7.5)
    deck.core_properties.author = ""
    deck.core_properties.last_modified_by = ""
    deck.core_properties.title = data.title
    primary, accent = THEMES[data.theme]
    paper = "FAF8F3"
    rgb = RGBColor.from_string

    def box(slide, text, x, y, w, h, size, color, bold=False):
        shape = slide.shapes.add_textbox(Inches(x),Inches(y),Inches(w),Inches(h))
        frame=shape.text_frame
        frame.word_wrap=True
        frame.margin_left=frame.margin_top=frame.margin_bottom=frame.margin_right=0
        frame.text=text
        for p in frame.paragraphs:
            p.font.name="Arial"
            p.font.size=Pt(size)
            p.font.bold=bold
            p.font.color.rgb=rgb(color)
            p.space_before=Pt(0)
            p.space_after=Pt(0)
            p.line_spacing=1.15

    def new(dark=False):
        slide=deck.slides.add_slide(deck.slide_layouts[6])
        slide.background.fill.solid()
        slide.background.fill.fore_color.rgb=rgb(primary if dark else paper)
        rule=slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(.8), Inches(.65), Inches(.85), Inches(.09))
        rule.fill.solid()
        rule.fill.fore_color.rgb=rgb("F1BD8B" if dark else accent)
        rule.line.fill.background()
        color=paper if dark else primary
        box(slide, "NUKTA" if data.branding else "", .8,6.92,3,.32,11,color,True)
        box(slide, f"{len(deck.slides):02} / {len(rows)+2:02}",11.45,6.92,1.3,.32,11,color)
        return slide

    cover=new(True)
    box(cover,data.title,.8,1.55,11.7,3.15,40 if len(data.title)<55 else 30,paper,True)
    box(cover,meta(data),.8,5.0,11.4,1.65,16,paper)
    refs=[]
    for i,r in enumerate(rows,1):
        slide=new()
        ref=source(r)
        refs.append(ref)
        box(slide,r["heading"],.8,1.02,11.6,1.55,30 if len(r["heading"])<55 else 23,primary,True)
        if r["chart"]:
            chart_data=CategoryChartData()
            chart_data.categories=[k for k,_ in r["chart"]]
            chart_data.add_series(r["heading"],[v for _,v in r["chart"]])
            chart=slide.shapes.add_chart(XL_CHART_TYPE.BAR_CLUSTERED,Inches(.8),Inches(2.35),
                                         Inches(11.5),Inches(3.5),chart_data).chart
            chart.has_legend=False
            chart.has_title=False
            values = [v for _, v in r["chart"]]
            if min(values) >= 0:
                chart.value_axis.minimum_scale = 0
            elif max(values) <= 0:
                chart.value_axis.maximum_scale = 0
            chart.plots[0].has_data_labels=True
            chart.series[0].format.fill.solid()
            chart.series[0].format.fill.fore_color.rgb=rgb(accent)
        else:
            body=" ".join(r["body"].split())
            if len(body)>340 or len(max(body.split(),key=len,default=""))>55:
                raise HTTPException(422, f"Shorten slide {i+1} to 340 characters and break long tokens. Use speaker notes for details.")
            box(slide,body,.8,2.62,11.5,3.2,23 if len(body)<=200 else 18,primary)
        box(slide,f"[{i}] "+textwrap.shorten(ref, width=112, placeholder="…"),.8,6.12,11.5,.65,12,accent)
        slide.notes_slide.notes_text_frame.text=(r["notes"]+"\n\n"+ref+"\n"+r["quote"]).strip()
    last=new()
    box(last,"References",.8,1.02,11.5,1,34,primary,True)
    for i,ref in enumerate(refs):
        columns=2 if len(refs)>14 else 1
        width=5.65 if columns==2 else 11.4
        line=f"[{i+1}] "+ref
        maximum=40 if columns==2 else 78
        line=line if len(line)<=maximum else line[:maximum-1]+"…"
        box(last,line,.8+(i//14)*5.95,2.0+(i%14)*.325,width,.32,12,primary)
    last.notes_slide.notes_text_frame.text="\n".join(f"[{i+1}] {ref}" for i,ref in enumerate(refs))
    out=BytesIO()
    deck.save(out)
    return out.getvalue()


def download(data, rows, fmt: Format):
    if fmt == "pptx":
        if data.plan.kind != "slides":
            raise HTTPException(422, "Prepare a presentation first.")
        result = slides(data, rows)
    elif fmt == "pdf":
        with _pdf_lock:
            result = pdf(data, rows)
    elif fmt == "docx":
        result = word(data, rows)
    elif fmt == "svg":
        result = diagram(data, rows)
    else:
        result = flat(data, rows, fmt)
    name = quote(re.sub(r"[^\w .-]", "_", data.title).strip(". ") or "study", safe="")
    return Response(result, media_type=MIME[fmt], headers={
        "Content-Disposition":f"attachment; filename*=UTF-8''{name}.{fmt}",
        "X-Content-Type-Options":"nosniff", "Content-Security-Policy":"default-src 'none'; sandbox",
    })

#!/usr/bin/env python3
"""Gera o roteiro em papel timbrado da AGERI a partir de content/roadmap.json."""

from __future__ import annotations

import json
from pathlib import Path

from docx import Document
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Mm, Pt, RGBColor

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / "content" / "roadmap.json").read_text(encoding="utf-8"))
LOGO = ROOT / "public" / "brand" / "logo-white.png"
OUT = ROOT / "public" / "roadmap-taina-amaro.docx"

NAVY = "071026"
BLUE = "1A64D7"
INK = "0B1733"
MUTED = "334155"
RULE = "D5DEEA"
CODE_BG = "F4F7FB"


def shade(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)


def margins(cell, top=60, bottom=60, left=100, right=100) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_mar = OxmlElement("w:tcMar")
    for name, value in (("top", top), ("left", left), ("bottom", bottom), ("right", right)):
        node = OxmlElement(f"w:{name}")
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")
        tc_mar.append(node)
    tc_pr.append(tc_mar)


def borders(table, color: str = "FFFFFF", size: str = "0") -> None:
    tbl_pr = table._tbl.tblPr
    existing = tbl_pr.find(qn("w:tblBorders"))
    if existing is not None:
        tbl_pr.remove(existing)
    box = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        node = OxmlElement(f"w:{edge}")
        node.set(qn("w:val"), "nil" if size == "0" else "single")
        node.set(qn("w:sz"), size)
        node.set(qn("w:space"), "0")
        node.set(qn("w:color"), color)
        box.append(node)
    tbl_pr.append(box)


def font(run, *, name="Calibri", size=11, bold=False, color: str | None = None, italic=False) -> None:
    run.bold = bold
    run.italic = italic
    run.font.name = name
    run.font.size = Pt(size)
    if color:
        run.font.color.rgb = RGBColor.from_string(color)
    r_pr = run._element.get_or_add_rPr()
    r_fonts = r_pr.find(qn("w:rFonts"))
    if r_fonts is None:
        r_fonts = OxmlElement("w:rFonts")
        r_pr.append(r_fonts)
    for attr in ("ascii", "hAnsi", "cs"):
        r_fonts.set(qn(f"w:{attr}"), name)


def spacing(paragraph, before=0, after=6, line=1.08) -> None:
    fmt = paragraph.paragraph_format
    fmt.space_before = Pt(before)
    fmt.space_after = Pt(after)
    fmt.line_spacing = line


def paragraph_border(paragraph, color: str = BLUE) -> None:
    p_pr = paragraph._p.get_or_add_pPr()
    p_bdr = OxmlElement("w:pBdr")
    top = OxmlElement("w:top")
    top.set(qn("w:val"), "single")
    top.set(qn("w:sz"), "12")
    top.set(qn("w:space"), "1")
    top.set(qn("w:color"), color)
    p_bdr.append(top)
    p_pr.append(p_bdr)


def add_text(doc: Document, text: str, *, size=11, bold=False, color=INK, before=0, after=6, italic=False):
    paragraph = doc.add_paragraph()
    run = paragraph.add_run(text)
    font(run, size=size, bold=bold, color=color, italic=italic)
    spacing(paragraph, before=before, after=after)
    return paragraph


def heading(doc: Document, text: str, level: int) -> None:
    if level == 1:
        add_text(doc, text, size=16, bold=True, color=BLUE, before=16, after=4)
    elif level == 2:
        add_text(doc, text, size=13, bold=True, color=INK, before=12, after=3)
    else:
        add_text(doc, text, size=11.5, bold=True, color=BLUE, before=8, after=2)


def bullets(doc: Document, items: list[str], *, mark="•") -> None:
    for item in items:
        paragraph = doc.add_paragraph()
        run = paragraph.add_run(f"{mark}  {item}")
        font(run, size=11, color=INK)
        spacing(paragraph, before=0, after=3)
        paragraph.paragraph_format.left_indent = Cm(0.4)


def numbered(doc: Document, items: list[str]) -> None:
    for index, item in enumerate(items, start=1):
        paragraph = doc.add_paragraph()
        run = paragraph.add_run(f"{index:02d}  {item}")
        font(run, size=11, color=INK)
        spacing(paragraph, before=0, after=3)
        paragraph.paragraph_format.left_indent = Cm(0.4)


def code_block(doc: Document, label: str, code: str) -> None:
    table = doc.add_table(rows=1, cols=1)
    borders(table, color=RULE, size="4")
    cell = table.cell(0, 0)
    shade(cell, CODE_BG)
    margins(cell, top=60, bottom=60, left=120, right=120)
    cell.paragraphs[0].clear()
    label_run = cell.paragraphs[0].add_run(label)
    font(label_run, size=9, bold=True, color=BLUE)
    spacing(cell.paragraphs[0], before=0, after=2)
    for line in code.split("\n"):
        paragraph = cell.add_paragraph()
        run = paragraph.add_run(line if line else " ")
        font(run, name="Consolas", size=9, color=INK)
        spacing(paragraph, before=0, after=0, line=1.0)
    spacer = doc.add_paragraph()
    spacing(spacer, before=0, after=4)


def hyperlink(paragraph, text: str, url: str) -> None:
    part = paragraph.part
    rel_id = part.relate_to(
        url,
        "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
        is_external=True,
    )
    hyper = OxmlElement("w:hyperlink")
    hyper.set(qn("r:id"), rel_id)
    run = OxmlElement("w:r")
    r_pr = OxmlElement("w:rPr")
    color = OxmlElement("w:color")
    color.set(qn("w:val"), BLUE)
    r_pr.append(color)
    underline = OxmlElement("w:u")
    underline.set(qn("w:val"), "single")
    r_pr.append(underline)
    size = OxmlElement("w:sz")
    size.set(qn("w:val"), "22")
    r_pr.append(size)
    r_fonts = OxmlElement("w:rFonts")
    r_fonts.set(qn("w:ascii"), "Calibri")
    r_fonts.set(qn("w:hAnsi"), "Calibri")
    r_pr.append(r_fonts)
    run.append(r_pr)
    text_node = OxmlElement("w:t")
    text_node.text = text
    run.append(text_node)
    hyper.append(run)
    paragraph._p.append(hyper)


def build_header(section) -> None:
    header = section.header
    header.is_linked_to_previous = False
    paragraph = header.paragraphs[0]
    paragraph.clear()
    table = header.add_table(1, 2, width=Mm(174))
    borders(table)
    table.autofit = False
    logo_cell, text_cell = table.rows[0].cells
    shade(logo_cell, NAVY)
    shade(text_cell, NAVY)
    margins(logo_cell, top=80, bottom=80, left=120, right=80)
    margins(text_cell, top=80, bottom=80, left=80, right=140)
    logo_cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
    text_cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
    logo_cell.paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.LEFT
    run = logo_cell.paragraphs[0].add_run()
    run.add_picture(str(LOGO), width=Mm(38))
    spacing(logo_cell.paragraphs[0], before=0, after=0)
    meta = DATA["meta"]
    lines = [
        (meta["company"], True, 12),
        ("Observabilidade e monitoramento", False, 9),
        ("Trilha interna de estudos", False, 9),
    ]
    first = text_cell.paragraphs[0]
    first.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    name, bold, size = lines[0]
    font(first.add_run(name), size=size, bold=bold, color="FFFFFF")
    spacing(first, before=0, after=0)
    for name, bold, size in lines[1:]:
        paragraph = text_cell.add_paragraph()
        paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        font(paragraph.add_run(name), size=size, bold=bold, color="D6E6FF")
        spacing(paragraph, before=0, after=0)
    # Remove the empty paragraph that python-docx leaves above the table.
    empty = header.paragraphs[0]
    if empty.text == "":
        element = empty._element
        element.getparent().remove(element)


def build_footer(section) -> None:
    footer = section.footer
    footer.is_linked_to_previous = False
    paragraph = footer.paragraphs[0]
    paragraph_border(paragraph, BLUE)
    meta = DATA["meta"]
    left = paragraph.add_run(
        f"{meta['address']}  ·  {meta['email']}  ·  ageri.com.br"
    )
    font(left, size=8, color=MUTED)
    spacing(paragraph, before=4, after=0)
    page = footer.add_paragraph()
    page.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    label = page.add_run(f"{meta['person']}  ·  {meta['date']}  ·  ")
    font(label, size=8, color=MUTED)
    add_page_field(page)
    spacing(page, before=0, after=0)


def add_page_field(paragraph) -> None:
    run = paragraph.add_run()
    font(run, size=8, color=MUTED)
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run._r.append(begin)
    run._r.append(instr)
    run._r.append(end)


def build() -> None:
    doc = Document()
    section = doc.sections[0]
    section.page_width = Mm(210)
    section.page_height = Mm(297)
    section.left_margin = Mm(18)
    section.right_margin = Mm(18)
    section.top_margin = Mm(34)
    section.bottom_margin = Mm(22)
    section.header_distance = Mm(8)
    section.footer_distance = Mm(8)
    build_header(section)
    build_footer(section)

    meta = DATA["meta"]
    core = doc.core_properties
    core.title = f"{meta['title']} — {meta['person']}"
    core.subject = meta["subtitle"]
    core.author = meta["company"]
    core.category = "Estudo interno"
    core.language = "pt-BR"

    add_text(doc, meta["title"].upper(), size=11, bold=True, color=BLUE, before=0, after=2)
    add_text(doc, meta["subtitle"], size=20, bold=True, color=INK, before=0, after=2)
    add_text(
        doc,
        f"Para {meta['person']}  ·  {meta['date']}",
        size=11,
        color=MUTED,
        before=0,
        after=8,
    )

    heading(doc, "1. Ponto de partida", 1)
    add_text(doc, DATA["start"]["lead"])
    bullets(doc, DATA["start"]["already"])
    add_text(doc, DATA["start"]["aim"], before=4)
    add_text(doc, DATA["order"], color=MUTED, italic=True)

    heading(doc, "2. Mapa da stack", 1)
    add_text(
        doc,
        "Cada ferramenta responde uma pergunta. A linguagem da consulta muda com o sinal.",
    )
    for signal in DATA["signals"]:
        add_text(
            doc,
            f"{signal['name']}  —  {signal['tool']}",
            size=11,
            bold=True,
            color=INK,
            before=6,
            after=1,
        )
        add_text(doc, signal["question"], after=1)
        add_text(doc, f"Linguagem: {signal['language']}", size=10, color=MUTED, after=2)

    heading(doc, "Quem fica dono do quê", 2)
    bullets(doc, DATA["rules"])

    for offset, block in enumerate(DATA["blocks"], start=3):
        heading(doc, f"{offset}. Bloco {block['index']} — {block['title']}", 1)
        add_text(doc, block["outcome"], italic=True)
        if block.get("note"):
            add_text(doc, block["note"], color=MUTED)
        for topic in block["topics"]:
            heading(doc, topic["title"], 3)
            bullets(doc, topic["points"])
        for sample in block.get("samples", []):
            code_block(doc, sample["label"], sample["code"])
        heading(doc, "Laboratório", 2)
        numbered(doc, block["lab"])
        heading(doc, "Pronto quando", 2)
        bullets(doc, block["done"], mark="☐")
        if block.get("later"):
            heading(doc, "Segunda leitura, dentro deste assunto", 3)
            bullets(doc, block["later"])

    heading(doc, "10. O que deixar para depois do bloco 06", 1)
    bullets(doc, DATA["defer"])

    heading(doc, "11. Fontes", 1)
    add_text(
        doc,
        "Documentação oficial. Vídeo entra para destravar um laboratório, não para substituir o laboratório.",
        color=MUTED,
    )
    for source in DATA["sources"]:
        paragraph = doc.add_paragraph()
        spacing(paragraph, before=1, after=1)
        hyperlink(paragraph, source["label"], source["href"])
        space = paragraph.add_run(f"   {source['href']}")
        font(space, size=9, color=MUTED)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    doc.save(OUT)
    print(OUT)


if __name__ == "__main__":
    build()

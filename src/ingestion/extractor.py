"""PDF text extraction using pypdfium2 (PDFium bindings).

Prefers the embedded text layer. Does not perform OCR. Pages without a
usable text layer are reported as unextractable and routed to review.
"""

from __future__ import annotations

import os
import re
import sys
import unicodedata
from dataclasses import dataclass, field
from typing import Any

_HERE = os.path.dirname(os.path.abspath(__file__))
if _HERE not in sys.path:
    sys.path.insert(0, _HERE)

import pypdfium2 as pdfium  # noqa: E402

from models import (  # noqa: E402
    ExtractionStatus,
    ExtractedGradeRow,
    ExtractedName,
    ExtractionWarning,
    GradeKind,
    NameParseStatus,
)


@dataclass
class PageText:
    page_number: int
    text: str
    has_text_layer: bool
    char_count: int


def extract_pages(source_path: str) -> list[PageText]:
    """Extract text from every page of a PDF.

    Returns one PageText per page. Pages with no text layer are marked
    has_text_layer=False with empty text.
    """
    pages: list[PageText] = []
    pdf = pdfium.PdfDocument(source_path)
    try:
        for index in range(len(pdf)):
            page = pdf[index]
            try:
                textpage = page.get_textpage()
                text = textpage.get_text_range() or ""
                has_layer = bool(text.strip())
            except Exception:
                text = ""
                has_layer = False
            pages.append(
                PageText(
                    page_number=index + 1,
                    text=text,
                    has_text_layer=has_layer,
                    char_count=len(text),
                )
            )
    finally:
        pdf.close()
    return pages


def normalize_text(text: str) -> str:
    """Unicode normalize and collapse whitespace for internal matching."""
    text = unicodedata.normalize("NFKC", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def strip_accents(text: str) -> str:
    """Return an accent-insensitive form of the text for search matching."""
    normalized = unicodedata.normalize("NFD", text)
    return "".join(c for c in normalized if not unicodedata.combining(c))


def normalize_name_for_search(name: str) -> str:
    """Build a normalized search representation without altering the original.

    Steps:
    1. Unicode NFKC normalization
    2. Trim and collapse whitespace
    3. Case-fold
    4. Normalize apostrophes/hyphens
    5. Accent-insensitive form for matching (kept alongside original)
    """
    text = normalize_text(name)
    text = text.casefold()
    text = text.replace("\u2019", "'").replace("\u2018", "'")
    text = text.replace("\u2013", "-").replace("\u2014", "-")
    return text


def search_key(name: str) -> str:
    """Accent-insensitive, case-insensitive, whitespace-collapsed search key."""
    return strip_accents(normalize_name_for_search(name))


def classify_grade(raw: str | None) -> tuple[GradeKind, float | None]:
    """Classify a raw grade cell without converting missing values to zero.

    Preserves the distinction between numeric 0, ABS, blank, dash and
    unparsed values. Returns (kind, optional_decimal).
    """
    if raw is None:
        return GradeKind.UNPARSED, None
    trimmed = raw.strip()
    if trimmed == "":
        return GradeKind.BLANK, None
    if trimmed in ("-", "\u2013", "\u2014", "\u00d7"):
        return GradeKind.DASH, None
    upper = trimmed.upper()
    if upper in ("ABS", "ABSENT", "AB.", "ABS."):
        return GradeKind.ABSENCE, None
    if upper in ("N/A", "NA", "N\\A", "NEANT", "NEANT."):
        return GradeKind.NOT_APPLICABLE, None
    numeric_text = trimmed.replace("\u00a0", "").replace(" ", "").replace(",", ".")
    try:
        value = float(numeric_text)
        return GradeKind.NUMERIC, value
    except ValueError:
        return GradeKind.UNPARSED, None


def extract_table_rows(page_text: str, page_number: int) -> list[dict[str, Any]]:
    """Attempt to detect grade-table rows from plain text.

    This is a heuristic fallback used when coordinate-aware extraction is not
    available. It looks for lines that contain a name-like pattern followed by
    a grade-like token. Results are flagged for review.
    """
    rows: list[dict[str, Any]] = []
    lines = page_text.splitlines()
    row_number = 0
    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue
        grade_match = re.search(
            r"\b(\d{1,2}(?:[.,]\d{1,2})?|ABS|-|)\b\s*$", stripped
        )
        if not grade_match:
            continue
        name_part = stripped[: grade_match.start()].strip()
        if not name_part:
            continue
        row_number += 1
        rows.append({
            "page": page_number,
            "source_row": row_number,
            "raw_line": stripped,
            "name_part": name_part,
            "grade_raw": grade_match.group(1),
        })
    return rows


def detect_name_columns(page_text: str) -> dict[str, int | None]:
    """Detect likely Nom/Prénom column positions from header text.

    Returns column indices (0-based) or None when not confidently detected.
    """
    lower = page_text.lower()
    nom_idx = None
    prenom_idx = None
    note_idx = None
    for pattern in ["nom", "nom complet", "family name", "surname"]:
        idx = lower.find(pattern)
        if idx != -1:
            nom_idx = idx
            break
    for pattern in ["pr\u00e9nom", "prenom", "first name", "given name"]:
        idx = lower.find(pattern)
        if idx != -1:
            prenom_idx = idx
            break
    for pattern in ["note", "grade", "mark"]:
        idx = lower.find(pattern)
        if idx != -1:
            note_idx = idx
            break
    return {"nom": nom_idx, "prenom": prenom_idx, "note": note_idx}


def extract_names_from_text(page_text: str, page_number: int) -> list[ExtractedName]:
    """Extract student names from a page of text.

    Looks for Nom/Prénom column patterns. Falls back to heuristic line
    parsing when column detection fails. All results are raw extractions
    with source spelling preserved.
    """
    names: list[ExtractedName] = []
    columns = detect_name_columns(page_text)
    lines = page_text.splitlines()
    row_number = 0

    if columns["nom"] is not None or columns["prenom"] is not None:
        for line in lines:
            stripped = line.strip()
            if not stripped:
                continue
            row_number += 1
            first_name = ""
            family_name = ""
            if columns["prenom"] is not None and columns["nom"] is not None:
                prenom_pos = columns["prenom"]
                nom_pos = columns["nom"]
                if prenom_pos < nom_pos:
                    first_name = stripped[prenom_pos:nom_pos].strip()
                    family_name = stripped[nom_pos:].strip()
                else:
                    family_name = stripped[nom_pos:prenom_pos].strip()
                    first_name = stripped[prenom_pos:].strip()
            elif columns["nom"] is not None:
                family_name = stripped[columns["nom"]:].strip()
            elif columns["prenom"] is not None:
                first_name = stripped[columns["prenom"]:].strip()
            full_name = " ".join([p for p in [first_name, family_name] if p]).strip()
            if full_name:
                names.append(
                    ExtractedName(
                        first_name_raw=first_name,
                        family_name_raw=family_name,
                        full_name_raw=full_name,
                        page=page_number,
                        source_row=row_number,
                        name_parse_status=NameParseStatus.PARSED,
                    )
                )
    else:
        # Heuristic fallback: look for lines that look like "Name Grade"
        for line in lines:
            stripped = line.strip()
            if not stripped:
                continue
            grade_match = re.search(r"\b(\d{1,2}(?:[.,]\d)?|ABS|-)\s*$", stripped)
            if not grade_match:
                continue
            name_part = stripped[: grade_match.start()].strip()
            if len(name_part) < 2:
                continue
            row_number += 1
            parts = name_part.split(" ", 1)
            if len(parts) == 2:
                first_name, family_name = parts
            else:
                first_name = ""
                family_name = name_part
            full_name = name_part
            names.append(
                ExtractedName(
                    first_name_raw=first_name,
                    family_name_raw=family_name,
                    full_name_raw=full_name,
                    page=page_number,
                    source_row=row_number,
                    name_parse_status=NameParseStatus.UNPARSED,
                )
            )
    return names


def extract_document(
    source_path: str,
    parser_profile: str = "ISIMM_STANDARD_GRADE_SHEET_V1",
) -> tuple[list[PageText], ExtractionStatus, list[ExtractionWarning], list[ExtractionError]]:
    """Extract all text from a PDF document.

    Returns (pages, status, warnings, errors).
    """
    warnings: list[ExtractionWarning] = []
    errors: list[ExtractionError] = []

    try:
        pages = extract_pages(source_path)
    except Exception as exc:
        errors.append(
            ExtractionError(
                field="pdf_open",
                message=f"Could not open PDF: {exc}",
                fatal=True,
            )
        )
        return [], ExtractionStatus.FAILED, warnings, errors

    if not pages:
        errors.append(
            ExtractionError(field="pdf_empty", message="PDF contains no pages", fatal=True)
        )
        return [], ExtractionStatus.FAILED, warnings, errors

    textless_pages = [p.page_number for p in pages if not p.has_text_layer]
    if textless_pages:
        warnings.append(
            ExtractionWarning(
                field="text_layer",
                message=f"Pages without text layer: {textless_pages}",
            )
        )

    total_chars = sum(p.char_count for p in pages)
    if total_chars == 0:
        status = ExtractionStatus.NOT_ALLOWED
    elif textless_pages:
        status = ExtractionStatus.PARTIAL
    else:
        status = ExtractionStatus.SUCCEEDED

    return pages, status, warnings, errors

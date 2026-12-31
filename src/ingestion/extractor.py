"""PDF text extraction using pypdfium2 (PDFium bindings).

Prefers the embedded text layer. Does not perform OCR. Pages without a
usable text layer are reported as unextractable and routed to review.
"""

from __future__ import annotations

import math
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
    ExtractionError,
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
        if not math.isfinite(value):
            return GradeKind.UNPARSED, None
        return GradeKind.NUMERIC, value
    except ValueError:
        return GradeKind.UNPARSED, None


_GROUP_START = re.compile(r"^(TD|GEX|EEA)", re.IGNORECASE)


def _looks_like_group(token: str) -> bool:
    """Heuristic: a group/code token such as TD1-EEA1, TD-DEROG, GEX1, EEA1GEX1."""
    upper = token.upper()
    if _GROUP_START.match(upper):
        return True
    return ("TD" in upper and "-" in upper) or bool(re.fullmatch(r"GEX\d+", upper))


def _is_grade_token(token: str | None) -> bool:
    """A grade cell is numeric, ABS/absent, dash, N/A, or blank."""
    if token is None:
        return False
    text = token.strip()
    if text == "":
        return True
    if text in ("-", "\u2013", "\u2014", "\u00d7"):
        return True
    upper = text.upper()
    if upper in ("ABS", "ABSENT", "AB.", "ABS."):
        return True
    # Kept as unparsed so OCR-damaged "ABS" values remain visible for review.
    if upper == "BS":
        return True
    if upper in ("N/A", "NA", "N\\A", "NEANT", "NEANT."):
        return True
    numeric = text.replace("\u00a0", "").replace(" ", "").replace(",", ".")
    try:
        value = float(numeric)
        return math.isfinite(value)
    except ValueError:
        return False


def parse_grade_data_line(line: str, page_number: int) -> dict[str, Any] | None:
    """Parse one whitespace-delimited grade-sheet data row.

    Expected layout (ISIMM DS sheets):
        matricule NOM prenom... note GrpEns GrpExam
    where note is numeric/ABS/dash and the last one or two tokens are group
    codes. The matricule is used for layout detection only and is NOT returned
    for persistence (schema has no matricule column).
    """
    tokens = line.split()
    if len(tokens) < 4:
        return None
    # Header/metadata lines do not start with a numeric matricule.
    if not re.fullmatch(r"\d+", tokens[0]):
        return None

    # PDF text layers sometimes remove the space between a name and its grade
    # (for example "RANIM7.5" or "ABDERRAHMENABS"). Split only grade-shaped
    # suffixes on a name token; do not split class/group codes such as ING3,
    # PSD1, TD1, or GEX1.
    suffix_pattern = re.compile(
        r"^(.+?)(ABSENT|ABS\.?|AB\.?|N/A|NEANT|BS|\d{1,2}(?:[.,]\d{1,2})?)$",
        re.IGNORECASE,
    )
    code_prefix = re.compile(r"^(?:TD|GEX|EEA|CPI|ING|MP|MR|PSD|MIM|TIC|INF|SE)\d", re.IGNORECASE)
    for index in range(2, len(tokens)):
        token = tokens[index]
        if _is_grade_token(token):
            continue
        match = suffix_pattern.fullmatch(token)
        if not match or code_prefix.match(token):
            continue
        prefix, suffix = match.groups()
        if not prefix:
            continue
        suffix_upper = suffix.upper()
        has_group_tail = any(
            re.match(r"^(?:TD|GEX|EEA|CPI|ING|MP|MR|PSD|MIM|TIC|INF|SE)\w*", tail, re.IGNORECASE)
            for tail in tokens[index + 1:]
        )
        is_named_grade = suffix_upper in {"ABS", "ABS.", "ABSENT", "AB", "AB.", "N/A", "NEANT", "BS"}
        if not is_named_grade and (not has_group_tail and "." not in suffix and "," not in suffix):
            continue
        tokens[index:index + 1] = [prefix, suffix]
        break

    # The grade column precedes class and group columns in these sheets. Read
    # the first grade-shaped token after the name so separated class codes
    # (for example "MRGL 2") cannot overwrite a grade earlier in the row.
    grade_idx = next(
        (
            index for index in range(2, len(tokens))
            if _is_grade_token(tokens[index])
            and tokens[index] not in ("-", "\u2013", "\u2014", "\u00d7")
        ),
        -1,
    )
    if grade_idx < 0:
        # Dash is a valid grade, but it also appears as a separator before the
        # final group field ("grade class - exam-group"). Use it only when no
        # numeric/absence value exists anywhere in the row.
        grade_idx = next(
            (index for index in range(2, len(tokens)) if tokens[index] in ("-", "\u2013", "\u2014", "\u00d7")),
            -1,
        )
    if grade_idx < 2:
        return None

    name_tokens = tokens[1:grade_idx]
    # Some layouts include a CIN column between matricule and the name. CIN is
    # never persisted; discard an 8-digit value if it appears in this region.
    name_tokens = [token for token in name_tokens if not re.fullmatch(r"\d{8}", token)]
    name_tokens = [token.lstrip("\u064b\u064c\u064d\u064e\u064f\u0650\u0651\u0652") for token in name_tokens]
    grade_raw = tokens[grade_idx]
    if not name_tokens or not _is_grade_token(grade_raw):
        return None

    family_name = name_tokens[0]
    first_name = " ".join(name_tokens[1:]) if len(name_tokens) > 1 else ""
    full_name = " ".join(name_tokens)
    return {
        "page": page_number,
        "source_row": None,  # caller assigns the running row number
        "raw_line": line.strip(),
        "first_name_raw": first_name or None,
        "family_name_raw": family_name,
        "full_name_raw": full_name,
        "grade_raw": grade_raw,
        "groups": [token for token in tokens[grade_idx + 1:] if token not in ("-", "\u2013", "\u2014")],
    }


def _parse_grade_data_lines(page_text: str, page_number: int) -> list[dict[str, Any]]:
    """Parse rows and join names/grades split onto a continuation line."""
    lines = [line.strip() for line in page_text.splitlines() if line.strip()]
    rows: list[dict[str, Any]] = []
    index = 0
    while index < len(lines):
        line = lines[index]
        parsed = parse_grade_data_line(line, page_number)
        if parsed is None and re.match(r"^\d+\s+\S+", line) and index + 1 < len(lines):
            combined = f"{line} {lines[index + 1]}"
            parsed = parse_grade_data_line(combined, page_number)
            if parsed is not None:
                index += 1
        if parsed is not None:
            parsed["source_row"] = len(rows) + 1
            rows.append(parsed)
        index += 1
    return rows


def extract_table_rows(page_text: str, page_number: int) -> list[dict[str, Any]]:
    """Extract grade-table rows from a page using structured parsing.

    Replaces the previous line/regex heuristic, which matched header lines and
    returned empty grades. Only true data rows (numeric matricule + name + a
    valid grade cell) are returned.
    """
    return _parse_grade_data_lines(page_text, page_number)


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

    Uses the same structured row parser as extract_table_rows so names and
    grade rows always agree on which lines are students. Returns one name per
    data row; headers and course prose yield nothing.
    """
    names: list[ExtractedName] = []
    for parsed in _parse_grade_data_lines(page_text, page_number):
        names.append(
            ExtractedName(
                first_name_raw=parsed["first_name_raw"],
                family_name_raw=parsed["family_name_raw"],
                full_name_raw=parsed["full_name_raw"],
                page=page_number,
                source_row=parsed["source_row"],
                name_parse_status=NameParseStatus.PARSED,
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

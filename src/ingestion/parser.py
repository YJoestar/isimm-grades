"""Document classification and metadata extraction.

Classifies a document by inspecting its text content for grade-sheet
structure (Nom, Prénom, Note columns) versus course manual content.
"""

from __future__ import annotations

import os
import re
import sys
from dataclasses import dataclass, field
from typing import Any

_HERE = os.path.dirname(os.path.abspath(__file__))
if _HERE not in sys.path:
    sys.path.insert(0, _HERE)

from models import ExtractionStatus  # noqa: E402


@dataclass
class DocumentClassification:
    is_grade_sheet: bool
    confidence: float
    detected_columns: dict[str, bool] = field(default_factory=dict)
    programme_family: str | None = None
    level: str | None = None
    subject: str | None = None
    assessment: str | None = None
    teacher: str | None = None
    date_raw: str | None = None
    semester_declared: str | None = None
    evidence: list[str] = field(default_factory=list)


@dataclass
class ParsedDocument:
    classification: DocumentClassification
    metadata: dict[str, Any] = field(default_factory=dict)


GRADE_SHEET_HEADERS = ["nom", "pr\u00e9nom", "prenom", "note", "matricule", "cin"]
PROGRAMME_KEYWORDS = {
    "preparatory": ["preparatoire", "pr\u00e9paratoire", "cpi", "cycle pr\u00e9paratoire"],
    "licence": ["licence", "l1", "l2", "l3"],
    "engineering": ["ingenieur", "ing\u00e9nieur", "ing1", "ing2", "ing3", "cycle ing\u00e9nieur"],
    "master": ["master", "m1", "m2"],
}


def detect_programme_family(text: str) -> str | None:
    lower = text.lower()
    for family, keywords in PROGRAMME_KEYWORDS.items():
        for kw in keywords:
            if kw in lower:
                return family
    return None


def detect_programme_from_path(relative_path: str | None) -> str | None:
    """Derive the programme family from the archive folder structure.

    Folder layout: Semestre<N>/<Cycle>/<Programme>/<Level>/<file>.pdf, e.g.
    Semestre1/Licence/EEA/EEA1/... -> licence; Cycle preparatoire/CPI1 ->
    preparatory; Cycle Ingenieur/ING INFO/ING1 -> engineering; Mastere -> master.
    """
    if not relative_path:
        return None
    path = relative_path.lower()
    if "mastere" in path or "master" in path:
        return "master"
    if "cycle ingenieur" in path or "ing info" in path or "ing micro" in path or "/ing" in path:
        return "engineering"
    if "cycle preparatoire" in path or "cpi" in path:
        return "preparatory"
    if "licence" in path:
        return "licence"
    return None


def detect_field(text: str, patterns: list[str]) -> str | None:
    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            # Prefer the first capture group when the pattern has one, so the
            # returned value does not include the label (e.g. "Matière").
            if match.groups() and match.group(1) is not None:
                return match.group(1).strip()
            return match.group(0).strip()
    return None


def classify_document(pages_text: list[str]) -> DocumentClassification:
    """Inspect document text to determine if it is a grade sheet.

    A grade sheet is expected to have Nom and Prénom columns plus a Note
    column. Course manuals will not have this structure.
    """
    combined = "\n".join(pages_text).lower()
    first_pages = "\n".join(pages_text[:3]).lower()

    detected = {
        "nom": "nom" in first_pages,
        "prenom": any(k in first_pages for k in ["pr\u00e9nom", "prenom"]),
        "note": "note" in first_pages,
        "matricule": "matricule" in combined,
    }

    header_hits = sum(1 for v in detected.values() if v)
    confidence = header_hits / len(detected)

    is_grade_sheet = confidence >= 0.5 and detected["nom"] and detected["note"]

    evidence: list[str] = []
    if detected["nom"]:
        evidence.append("Nom column detected")
    if detected["prenom"]:
        evidence.append("Pr\u00e9nom column detected")
    if detected["note"]:
        evidence.append("Note column detected")
    if detected["matricule"]:
        evidence.append("Matricule column detected (will not be stored)")

    programme = detect_programme_family(combined)

    return DocumentClassification(
        is_grade_sheet=is_grade_sheet,
        confidence=confidence,
        detected_columns=detected,
        programme_family=programme,
        evidence=evidence,
    )


def _parse_pdf_date(raw: str) -> tuple[str | None, str, str]:
    """Parse a PDF-declared date with a documented day-first rule.

    Returns (iso_date, precision, status). Ambiguous or impossible values are
    not guessed: precision is 'unknown' and status 'ambiguous'/'invalid'.
    """
    import datetime as _dt
    import re as _re

    value = raw.strip()
    if not value or "#" in value:
        return None, "unknown", "placeholder" if "#" in value else "missing"
    patterns = [
        (_re.compile(r"(\d{4})-(\d{2})-(\d{2})"), "%Y-%m-%d", "day"),
        (_re.compile(r"(\d{1,2})[/.](\d{1,2})[/.](\d{4})"), "%d/%m/%Y", "day"),
        (_re.compile(r"(\d{1,2})[/-](\d{1,2})[/-](\d{4})"), "%d/%m/%Y", "day"),
    ]
    for pattern, fmt, precision in patterns:
        match = pattern.search(value)
        if not match:
            continue
        try:
            parsed = _dt.datetime.strptime(match.group(0).replace(".", "/"), fmt)
        except ValueError:
            return None, "unknown", "invalid"
        return parsed.date().isoformat(), precision, "parsed"
    return None, "unknown", "ambiguous"


def extract_document_metadata(
    pages_text: list[str],
    classification: DocumentClassification,
    relative_path: str | None = None,
) -> dict[str, Any]:
    """Extract document-level metadata from PDF text and source path.

    Only fields that can be reliably identified from the source text/path are
    returned. Unknown fields are omitted rather than inferred. The matricule is
    never included (schema has no matricule column).
    """
    combined = "\n".join(pages_text)
    metadata: dict[str, Any] = {}

    # Programme family: prefer the folder structure, fall back to text detection.
    programme = detect_programme_from_path(relative_path) or classification.programme_family
    if programme:
        metadata["programme_family"] = programme

    # Subject: from the "Matière <subject> <assessment>" line (no colon used).
    subject_line = detect_field(
        combined,
        [r"mati\u00e8re\s+([^\n]+)", r"subject\s*[:\-]\s*([^\n]+)", r"module\s*[:\-]\s*([^\n]+)"],
    )
    if subject_line:
        # Split a trailing assessment token (DS/TP/OR/Examen/CC/contrôle) off the subject.
        assessment_in_line = detect_field(
            subject_line,
            [r"(DS\d*|TP\d*|OR\d*|Examen|CC|Contr\u00f4le|Contrat)\s*$"],
        )
        subject_clean = re.sub(
            r"\s*(DS\d*|TP\d*|OR\d*|Examen|CC|Contr\u00f4le|Contrat)\s*$",
            "",
            subject_line,
        ).strip()
        if subject_clean:
            metadata["subject_raw"] = subject_clean
        if assessment_in_line:
            metadata["assessment_raw"] = assessment_in_line

    # Fallback assessment when not captured on the subject line.
    if "assessment_raw" not in metadata:
        assessment = detect_field(
            combined,
            [r"(\bDS\b|\bTP\b|\bOral\b|\bExamen\b|\bCC\b|\bcontrat\b|\bcontr\u00f4le\b)"],
        )
        if assessment:
            metadata["assessment_raw"] = assessment

    teacher = detect_field(
        combined,
        [r"enseignant\s*[:\-]\s*([^\n]+)", r"teacher\s*[:\-]\s*([^\n]+)", r"professeur\s*[:\-]\s*([^\n]+)"],
    )
    if teacher:
        metadata["teacher_raw"] = teacher

    # PDF-declared date: capture only the date token, never trailing teacher text.
    date_line = detect_field(
        combined,
        [r"date\s*[:\-]?\s*([^\n]*)", r"date de l'?examen\s*[:\-]?\s*([^\n]*)"],
    )
    if date_line:
        date_match = re.search(
            r"(\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}|\d{4}-\d{2}-\d{2})",
            date_line,
        )
        if date_match:
            date_raw = date_match.group(1)
            metadata["date_raw"] = date_raw
            parsed, precision, status = _parse_pdf_date(date_raw)
            metadata["date_parsed"] = parsed
            metadata["date_precision"] = precision
            metadata["date_parse_status"] = status

    semester = detect_field(
        combined,
        [r"semestre\s*[:\-]\s*([^\n]+)", r"semester\s*[:\-]\s*([^\n]+)", r"semestre\s+(\S+)"],
    )
    if semester:
        metadata["semester_declared"] = semester

    return metadata

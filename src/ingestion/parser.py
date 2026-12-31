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


def detect_field(text: str, patterns: list[str]) -> str | None:
    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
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


def extract_document_metadata(
    pages_text: list[str], classification: DocumentClassification
) -> dict[str, Any]:
    """Extract document-level metadata from PDF text.

    Only fields that can be reliably identified from the source text are
    returned. Unknown fields are omitted rather than inferred.
    """
    combined = "\n".join(pages_text)
    metadata: dict[str, Any] = {}

    if classification.programme_family:
        metadata["programme_family"] = classification.programme_family

    subject = detect_field(
        combined,
        [r"mati\u00e8re\s*[:\-]\s*([^\n]+)", r"subject\s*[:\-]\s*([^\n]+)", r"module\s*[:\-]\s*([^\n]+)"],
    )
    if subject:
        metadata["subject_raw"] = subject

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

    date_raw = detect_field(
        combined,
        [r"date\s*[:\-]\s*([^\n]+)", r"(\d{1,2}[/-]\d{1,2}[/-]\d{4})"],
    )
    if date_raw and "#" not in date_raw:
        metadata["date_raw"] = date_raw

    semester = detect_field(
        combined,
        [r"semestre\s*[:\-]\s*([^\n]+)", r"semester\s*[:\-]\s*([^\n]+)"],
    )
    if semester:
        metadata["semester_declared"] = semester

    return metadata

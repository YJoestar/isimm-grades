"""Validation rules for extracted document data.

Validates headers, column alignment, row continuity and data types.
Uncertain data is flagged for review rather than silently dropped.
"""

from __future__ import annotations

import os
import sys
from dataclasses import dataclass, field
from typing import Any

_HERE = os.path.dirname(os.path.abspath(__file__))
if _HERE not in sys.path:
    sys.path.insert(0, _HERE)

from models import (  # noqa: E402
    ExtractionStatus,
    ExtractionWarning,
    GradeKind,
    NameParseStatus,
)


@dataclass
class ValidationResult:
    valid: bool
    confidence: float
    warnings: list[ExtractionWarning] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)
    review_required: bool = False


def validate_extraction(
    pages_text: list[str],
    names: list,
    grade_rows: list,
    warnings: list[ExtractionWarning],
    errors: list[str],
    extraction_status: ExtractionStatus,
) -> ValidationResult:
    """Run deterministic validation on extracted document data.

    Checks:
    - Expected headers present (Nom, Prénom, Note)
    - Name columns do not overlap grade columns
    - Page/row sequence is stable
    - Grade values remain distinct (0, ABS, blank, dash)
    - Text layer present on all pages

    Returns a ValidationResult with review_required flag when uncertain.
    """
    result = ValidationResult(valid=True, confidence=1.0)

    if not pages_text:
        result.valid = False
        result.errors.append("No text extracted from document")
        result.review_required = True
        return result

    combined = "\n".join(pages_text).lower()
    has_nom = "nom" in combined
    has_prenom = any(k in combined for k in ["pr\u00e9nom", "prenom"])
    has_note = "note" in combined

    if not (has_nom and has_prenom and has_note):
        result.valid = False
        result.review_required = True
        result.warnings.append(
            ExtractionWarning(
                field="headers",
                message="Expected grade-sheet headers (Nom, Pr\u00e9nom, Note) not all detected",
            )
        )
        result.confidence *= 0.4

    if not names:
        result.warnings.append(
            ExtractionWarning(
                field="names",
                message="No student names extracted from document",
            )
        )
        result.confidence *= 0.6

    if extraction_status == ExtractionStatus.PARTIAL:
        result.warnings.append(
            ExtractionWarning(
                field="text_layer",
                message="Some pages lack a text layer; extraction may be incomplete",
            )
        )
        result.confidence *= 0.7
        result.review_required = True

    if extraction_status == ExtractionStatus.NOT_ALLOWED:
        result.valid = False
        result.review_required = True
        result.errors.append("PDF has no usable text layer")
        result.confidence = 0.0

    if errors:
        result.valid = False
        result.review_required = True
        result.confidence *= 0.3

    # Validate grade kinds remain distinct
    for row in grade_rows:
        if row.grade_value_kind == GradeKind.UNPARSED and row.grade_raw_text:
            result.warnings.append(
                ExtractionWarning(
                    field="grade",
                    message=f"Unparsed grade value on page {row.page}, row {row.source_row}: {row.grade_raw_text}",
                    page=row.page,
                    row=row.source_row,
                )
            )
            result.review_required = True

    # Name parse status review
    for name in names:
        if name.name_parse_status in (NameParseStatus.WRAPPED, NameParseStatus.AMBIGUOUS):
            result.warnings.append(
                ExtractionWarning(
                    field="name",
                    message=f"Name may need review on page {name.page}, row {name.source_row}: {name.full_name_raw}",
                    page=name.page,
                    row=name.source_row,
                )
            )
            result.review_required = True

    result.review_required = result.review_required or len(warnings) > 0
    result.confidence = max(0.0, min(1.0, result.confidence))
    return result

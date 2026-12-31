"""Import staging and database persistence preparation.

Stages extracted data for persistence, handles deduplication logic, and
produces the payloads that the Next.js ingestion API writes to Supabase
using the server-only service-role key.

No database writes happen directly from this module. It prepares import
staging records and deduplication decisions.
"""

from __future__ import annotations

import hashlib
import json
import os
import sys
import uuid
from dataclasses import asdict, dataclass, field
from typing import Any

_HERE = os.path.dirname(os.path.abspath(__file__))
if _HERE not in sys.path:
    sys.path.insert(0, _HERE)

from models import (  # noqa: E402
    FileStatus,
    ImportBatchResult,
    ImportFileRecord,
    ImportMode,
    ExtractionStatus,
    ExtractedName,
    ExtractedGradeRow,
)


def batch_id() -> str:
    return uuid.uuid4().hex


def fingerprint_grade_row(
    document_version_id: str,
    page_number: int,
    source_row_number: int,
    first_name_raw: str | None,
    family_name_raw: str | None,
    grade_raw_text: str | None,
) -> str:
    """Stable fingerprint for a source row: version + page + row + content."""
    payload = "|".join(
        [
            document_version_id,
            str(page_number),
            str(source_row_number),
            first_name_raw or "",
            family_name_raw or "",
            grade_raw_text or "",
        ]
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def normalize_full_name(first_name: str | None, family_name: str | None) -> str:
    parts = [p for p in [first_name, family_name] if p]
    return " ".join(parts)


@dataclass
class StagedName:
    candidate_key: str
    display_name: str
    normalized_name: str
    programme_family: str | None
    academic_context: dict[str, Any]
    source_occurrences: list[dict[str, Any]] = field(default_factory=list)


@dataclass
class ImportStaging:
    batch_id: str
    import_mode: ImportMode
    documents: list[dict[str, Any]] = field(default_factory=list)
    names: list[StagedName] = field(default_factory=list)
    grade_rows: list[dict[str, Any]] = field(default_factory=list)
    name_candidate_links: list[dict[str, Any]] = field(default_factory=list)
    persistence_files: list[dict[str, Any]] = field(default_factory=list)
    duplicates_detected: int = 0


def stage_document(
    staging: ImportStaging,
    source_path: str,
    source_filename: str,
    content_sha256: str,
    byte_size: int,
    page_count: int | None,
    status: FileStatus,
    extraction_status: ExtractionStatus,
    names_extracted: int,
    grade_rows_extracted: int,
    warnings_count: int,
    errors_count: int,
    error_message: str | None = None,
    warning_details: dict[str, Any] | None = None,
    error_details: dict[str, Any] | None = None,
    document_id: str | None = None,
) -> None:
    staging.documents.append({
        "source_path": source_path,
        "source_filename": source_filename,
        "content_sha256": content_sha256,
        "byte_size": byte_size,
        "page_count": page_count,
        "status": status,
        "extraction_status": extraction_status,
        "names_extracted": names_extracted,
        "grade_rows_extracted": grade_rows_extracted,
        "warnings_count": warnings_count,
        "errors_count": errors_count,
        "error_message": error_message,
        "warning_details": warning_details or {},
        "error_details": error_details or {},
        "document_id": document_id,
    })


def stage_name(
    staging: ImportStaging,
    display_name: str,
    normalized_name: str,
    programme_family: str | None,
    academic_context: dict[str, Any],
    source_occurrence: dict[str, Any],
) -> None:
    """Stage a name occurrence, deduplicating by normalized name + context.

    The same name in different contexts remains a separate candidate.
    Different source spellings are preserved as separate occurrences.
    """
    candidate_key = f"{normalized_name}|{json.dumps(academic_context, sort_keys=True)}"
    for staged in staging.names:
        if staged.candidate_key == candidate_key:
            staged.source_occurrences.append(source_occurrence)
            staging.duplicates_detected += 1
            return
    staging.names.append(
        StagedName(
            candidate_key=candidate_key,
            display_name=display_name,
            normalized_name=normalized_name,
            programme_family=programme_family,
            academic_context=academic_context,
            source_occurrences=[source_occurrence],
        )
    )


def stage_grade_row(
    staging: ImportStaging,
    document_version_id: str,
    page_number: int,
    source_row_number: int,
    first_name_raw: str | None,
    family_name_raw: str | None,
    full_name_raw: str | None,
    normalized_full_name: str | None,
    name_parse_status: str,
    grade_raw_text: str | None,
    grade_value_kind: str,
    grade_decimal: float | None,
    parser_confidence: float | None,
    source_row_fingerprint: str,
    review_status: str,
    academic_context: dict[str, Any],
) -> None:
    staging.grade_rows.append({
        "document_version_id": document_version_id,
        "page_number": page_number,
        "source_row_number": source_row_number,
        "first_name_raw": first_name_raw,
        "family_name_raw": family_name_raw,
        "full_name_raw": full_name_raw,
        "normalized_full_name": normalized_full_name,
        "name_parse_status": name_parse_status,
        "grade_raw_text": grade_raw_text,
        "grade_value_kind": grade_value_kind,
        "grade_decimal": grade_decimal,
        "parser_confidence": parser_confidence,
        "source_row_fingerprint": source_row_fingerprint,
        "review_status": review_status,
        "academic_context": academic_context,
    })


def build_batch_result(
    batch_id: str,
    import_mode: ImportMode,
    environment: str,
    files_discovered: int,
    file_records: list[ImportFileRecord],
    names_extracted: int = 0,
    names_imported: int = 0,
    grade_records_imported: int = 0,
) -> ImportBatchResult:
    processed = sum(1 for r in file_records if r.status in (FileStatus.IMPORTED, FileStatus.EXTRACTED, FileStatus.PARSED))
    failed = sum(1 for r in file_records if r.status == FileStatus.FAILED)
    skipped = sum(1 for r in file_records if r.status == FileStatus.SKIPPED)

    status = "completed"
    if failed and processed == 0:
        status = "failed"
    elif failed:
        status = "partial"

    return ImportBatchResult(
        batch_id=batch_id,
        import_mode=import_mode,
        environment=environment,
        status=status,
        files_discovered=files_discovered,
        files_processed=processed,
        files_failed=failed,
        files_skipped=skipped,
        names_extracted=names_extracted,
        names_imported=names_imported,
        duplicates_detected=sum(1 for r in file_records if r.warnings_count > 0),
        grade_records_imported=grade_records_imported,
        safe_summary=json.dumps({
            "files_discovered": files_discovered,
            "files_processed": processed,
            "files_failed": failed,
            "files_skipped": skipped,
            "names_extracted": names_extracted,
            "names_imported": names_imported,
            "grade_records_imported": grade_records_imported,
        }),
        file_records=file_records,
    )

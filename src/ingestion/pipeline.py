"""Pipeline orchestration: source discovery → validation → extraction → parsing → normalization → validation → staging → reporting.

Each stage is independently testable. The pipeline is provider-agnostic: it
consumes DocumentSource instances and never knows whether bytes came from a
local archive or Google Drive.
"""

from __future__ import annotations

import hashlib
import os
import sys
from dataclasses import asdict, dataclass, field
from typing import Any

_HERE = os.path.dirname(os.path.abspath(__file__))
if _HERE not in sys.path:
    sys.path.insert(0, _HERE)

from extractor import extract_document, extract_names_from_text, extract_table_rows, classify_grade  # noqa: E402
from importer import (  # noqa: E402
    ImportStaging,
    build_batch_result,
    batch_id,
    stage_document,
    stage_name,
    stage_grade_row,
)
from normalizer import normalize_for_search, normalize_display  # noqa: E402
from parser import classify_document, extract_document_metadata  # noqa: E402
from provider import DocumentSource  # noqa: E402
from models import (  # noqa: E402
    DiscoveredFile,
    ExtractionStatus,
    FileStatus,
    GradeKind,
    ImportBatchResult,
    ImportFileRecord,
    ImportMode,
    NameParseStatus,
)


@dataclass
class PipelineContext:
    import_mode: ImportMode
    environment: str
    batch_id: str
    dry_run: bool = False


def run_pipeline(
    source: DocumentSource,
    context: PipelineContext,
) -> ImportBatchResult:
    """Execute the full ingestion pipeline.

    Stages:
    1. Source discovery
    2. File validation
    3. Duplicate detection (by content hash)
    4. PDF text extraction
    5. Document classification
    6. Metadata extraction
    7. Student-name extraction
    8. Grade-row extraction
    9. Data normalization
    10. Validation
    11. Import staging
    12. Database persistence (deferred to API layer)
    13. Import reporting
    """
    staging = ImportStaging(batch_id=context.batch_id, import_mode=context.import_mode)

    # Stage 1: Source discovery
    discovered = source.discover()
    files_discovered = len(discovered)

    file_records: list[ImportFileRecord] = []
    names_extracted_total = 0

    # Stage 2-13: Process each discovered file
    for entry in discovered:
        record = process_file(
            source=source,
            entry=entry,
            context=context,
            staging=staging,
        )
        file_records.append(record)
        names_extracted_total += record.names_extracted

    # Stage 13: Import reporting
    result = build_batch_result(
        batch_id=context.batch_id,
        import_mode=context.import_mode,
        environment=context.environment,
        files_discovered=files_discovered,
        file_records=file_records,
        names_extracted=names_extracted_total,
    )
    result.persistence_files = staging.persistence_files  # attached for payload/CLI
    return result


def process_file(
    source: DocumentSource,
    entry: dict[str, Any],
    context: PipelineContext,
    staging: ImportStaging,
) -> ImportFileRecord:
    """Process a single discovered file through stages 2-12."""
    source_path = entry["source_path"]
    source_filename = entry["source_filename"]
    relative_path = entry["relative_path"]
    content_sha256 = entry["content_sha256"]
    byte_size = entry["byte_size"]

    if not entry.get("readable", True):
        return ImportFileRecord(
            source_path=source_path,
            source_filename=source_filename,
            content_sha256=content_sha256,
            byte_size=byte_size,
            page_count=None,
            status=FileStatus.FAILED,
            extraction_status=ExtractionStatus.FAILED,
            error_message=entry.get("read_error", "File unreadable"),
            error_details={"discovery_error": entry.get("read_error")},
        )

    # Stage 3: Duplicate detection by content hash
    existing_hash = content_sha256
    # Duplicate detection is handled by the database layer (unique constraint
    # on document_id + content_sha256). Here we mark the file for processing.

    # Stage 4: PDF text extraction
    pages, extraction_status, extract_warnings, extract_errors = extract_document(source_path)

    page_count = len(pages) if pages else None
    pages_text = [p.text for p in pages]

    warnings = list(extract_warnings)
    errors = list(extract_errors)

    # Stage 5: Document classification
    classification = classify_document(pages_text)

    # Stage 6: Metadata extraction (programme from folder path, subject/assessment from text)
    metadata = extract_document_metadata(pages_text, classification, relative_path)

    # Stage 7: Student-name extraction
    names: list = []
    for page in pages:
        if page.has_text_layer:
            page_names = extract_names_from_text(page.text, page.page_number)
            names.extend(page_names)

    # Stage 8: Grade-row extraction (heuristic from text)
    grade_rows: list = []
    if classification.is_grade_sheet:
        for page in pages:
            if page.has_text_layer:
                raw_rows = extract_table_rows(page.text, page.page_number)
                row_number = 0
                for raw in raw_rows:
                    row_number += 1
                    grade_kind, grade_decimal = classify_grade(raw.get("grade_raw"))
                    first_name = raw.get("first_name_raw") or ""
                    family_name = raw.get("family_name_raw") or ""
                    full_name = raw.get("full_name_raw") or ""
                    fp = hashlib_grade_fingerprint(
                        content_sha256, page.page_number, row_number,
                        first_name, family_name, raw.get("grade_raw")
                    )
                    grade_rows.append(type("GR", (), {
                        "page": page.page_number,
                        "source_row": row_number,
                        "first_name_raw": first_name or None,
                        "family_name_raw": family_name or None,
                        "full_name_raw": full_name or None,
                        "normalized_full_name": normalize_for_search(full_name) if full_name else None,
                        "name_parse_status": NameParseStatus.PARSED,
                        "grade_raw_text": raw.get("grade_raw"),
                        "grade_value_kind": grade_kind,
                        "grade_decimal": grade_decimal,
                        "parser_confidence": 0.5,
                        "source_row_fingerprint": fp,
                        "academic_context": metadata,
                        "groups": raw.get("groups", []),
                        "candidate_key": (f"{normalize_for_search(full_name)}|{metadata.get('programme_family')}" if full_name else None),
                        "warnings": [],
                        "errors": [],
                    })())

    # Stage 9: Data normalization
    normalized_names = []
    for name in names:
        normalized_names.append({
            "display_name": normalize_display(name.full_name_raw),
            "normalized_name": normalize_for_search(name.full_name_raw),
            "full_name_raw": name.full_name_raw,
            "first_name_raw": name.first_name_raw,
            "family_name_raw": name.family_name_raw,
            "page": name.page,
            "source_row": name.source_row,
            "name_parse_status": name.name_parse_status,
            "academic_context": name.academic_context,
        })

    # Stage 10: Validation
    from validator import validate_extraction  # noqa: E402
    validation = validate_extraction(
        pages_text=pages_text,
        names=names,
        grade_rows=grade_rows,
        warnings=warnings,
        errors=[e.message for e in errors],
        extraction_status=extraction_status,
    )
    warnings.extend(validation.warnings)
    errors.extend(validation.errors)

    # Determine file status
    if extraction_status == ExtractionStatus.NOT_ALLOWED:
        file_status = FileStatus.FAILED
    elif validation.review_required:
        file_status = FileStatus.REVIEW_REQUIRED
    elif extraction_status == ExtractionStatus.FAILED:
        file_status = FileStatus.FAILED
    else:
        file_status = FileStatus.IMPORTED if not context.dry_run else FileStatus.EXTRACTED

    # Stage 11: Import staging
    stage_document(
        staging=staging,
        source_path=source_path,
        source_filename=source_filename,
        content_sha256=content_sha256,
        byte_size=byte_size,
        page_count=page_count,
        status=file_status,
        extraction_status=extraction_status,
        names_extracted=len(names),
        grade_rows_extracted=len(grade_rows),
        warnings_count=len(warnings),
        errors_count=len(errors),
        error_message=errors[0] if errors else None,
        warning_details={"warnings": [asdict(w) for w in warnings]},
        error_details={"errors": errors},
        document_id=None,
    )

    # Stage 9/11: Stage names for deduplication
    for n in normalized_names:
        stage_name(
            staging=staging,
            display_name=n["display_name"],
            normalized_name=n["normalized_name"],
            programme_family=metadata.get("programme_family"),
            academic_context={
                "programme_family": metadata.get("programme_family"),
                "subject": metadata.get("subject_raw"),
                "assessment": metadata.get("assessment_raw"),
            },
            source_occurrence={
                "source_path": source_path,
                "source_filename": source_filename,
                "page": n["page"],
                "source_row": n["source_row"],
                "full_name": n.get("full_name_raw"),
                "display_name": n["display_name"],
            },
        )

    # Stage 11: Stage grade rows (only for full import mode)
    if context.import_mode == ImportMode.FULL:
        for row in grade_rows:
            stage_grade_row(
                staging=staging,
                document_version_id="",  # filled by persistence layer
                page_number=row.page,
                source_row_number=row.source_row,
                first_name_raw=row.first_name_raw,
                family_name_raw=row.family_name_raw,
                full_name_raw=row.full_name_raw,
                normalized_full_name=row.normalized_full_name,
                name_parse_status=row.name_parse_status,
                grade_raw_text=row.grade_raw_text,
                grade_value_kind=row.grade_value_kind,
                grade_decimal=row.grade_decimal,
                parser_confidence=row.parser_confidence,
                source_row_fingerprint=row.source_row_fingerprint,
                review_status="needs_review" if validation.review_required else "approved",
                academic_context=row.academic_context,
            )

    # Persistence payload for this file (consumed by the API/populate layer).
    persistence_file = {
        "source_filename": source_filename,
        "relative_path": relative_path,
        "content_sha256": content_sha256,
        "byte_size": byte_size,
        "page_count": page_count,
        "metadata": metadata,
        "status": file_status.value if hasattr(file_status, "value") else str(file_status),
        "extraction_status": extraction_status.value if hasattr(extraction_status, "value") else str(extraction_status),
        "names_extracted": len(names),
        "grade_rows_extracted": len(grade_rows),
        "grade_rows": [
            {
                "page": row.page,
                "source_row": row.source_row,
                "first_name_raw": row.first_name_raw,
                "family_name_raw": row.family_name_raw,
                "full_name_raw": row.full_name_raw,
                "normalized_full_name": row.normalized_full_name,
                "name_parse_status": row.name_parse_status.value if hasattr(row.name_parse_status, "value") else str(row.name_parse_status),
                "grade_raw_text": row.grade_raw_text,
                "grade_value_kind": row.grade_value_kind.value if hasattr(row.grade_value_kind, "value") else str(row.grade_value_kind),
                "grade_decimal": row.grade_decimal,
                "parser_confidence": row.parser_confidence,
                "source_row_fingerprint": row.source_row_fingerprint,
                "candidate_key": row.candidate_key,
                "groups": row.groups,
            }
            for row in grade_rows
        ],
    }
    staging.persistence_files.append(persistence_file)

    return ImportFileRecord(
        source_path=source_path,
        source_filename=source_filename,
        content_sha256=content_sha256,
        byte_size=byte_size,
        page_count=page_count,
        status=file_status,
        extraction_status=extraction_status,
        names_extracted=len(names),
        grade_rows_extracted=len(grade_rows),
        warnings_count=len(warnings),
        errors_count=len(errors),
        error_message=errors[0] if errors else None,
        warning_details={"warnings": [asdict(w) for w in warnings]},
        error_details={"errors": errors},
    )


def hashlib_grade_fingerprint(
    content_sha256: str,
    page_number: int,
    source_row_number: int,
    first_name: str,
    family_name: str,
    grade_raw: str | None,
) -> str:
    payload = "|".join([
        content_sha256,
        str(page_number),
        str(source_row_number),
        first_name or "",
        family_name or "",
        grade_raw or "",
    ])
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def pipeline_to_api_payload(result: ImportBatchResult) -> dict[str, Any]:
    """Convert pipeline result to a JSON payload for the Next.js ingestion API."""
    return {
        "batch_id": result.batch_id,
        "import_mode": result.import_mode,
        "environment": result.environment,
        "status": result.status,
        "files_discovered": result.files_discovered,
        "files_processed": result.files_processed,
        "files_failed": result.files_failed,
        "files_skipped": result.files_skipped,
        "names_extracted": result.names_extracted,
        "names_imported": result.names_imported,
        "duplicates_detected": result.duplicates_detected,
        "grade_records_imported": result.grade_records_imported,
        "error_code": result.error_code,
        "safe_summary": result.safe_summary,
        "file_records": [
            {
                "source_path": r.source_path,
                "source_filename": r.source_filename,
                "content_sha256": r.content_sha256,
                "byte_size": r.byte_size,
                "page_count": r.page_count,
                "status": r.status,
                "extraction_status": r.extraction_status,
                "names_extracted": r.names_extracted,
                "grade_rows_extracted": r.grade_rows_extracted,
                "warnings_count": r.warnings_count,
                "errors_count": r.errors_count,
                "error_message": r.error_message,
                "warning_details": r.warning_details,
                "error_details": r.error_details,
            }
            for r in result.file_records
        ],
        "persistence_files": getattr(result, "persistence_files", []),
    }

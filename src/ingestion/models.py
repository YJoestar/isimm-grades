"""Shared types for the local ingestion pipeline."""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import Any


class ImportMode(str, Enum):
    DRY_RUN = "dry_run"
    NAMES_ONLY = "names_only"
    FULL = "full"


class FileStatus(str, Enum):
    DISCOVERED = "discovered"
    VALIDATED = "validated"
    EXTRACTED = "extracted"
    PARSED = "parsed"
    IMPORTED = "imported"
    FAILED = "failed"
    SKIPPED = "skipped"
    REVIEW_REQUIRED = "review_required"


class ExtractionStatus(str, Enum):
    NOT_STARTED = "not_started"
    PROCESSING = "processing"
    SUCCEEDED = "succeeded"
    PARTIAL = "partial"
    FAILED = "failed"
    NOT_ALLOWED = "not_allowed"


class GradeKind(str, Enum):
    NUMERIC = "numeric"
    ABSENCE = "absence"
    BLANK = "blank"
    DASH = "dash"
    NOT_APPLICABLE = "not_applicable"
    UNPARSED = "unparsed"


class NameParseStatus(str, Enum):
    PARSED = "parsed"
    WRAPPED = "wrapped"
    AMBIGUOUS = "ambiguous"
    UNPARSED = "unparsed"
    REVIEW_REQUIRED = "review_required"


@dataclass
class DiscoveredFile:
    source_path: str
    source_filename: str
    relative_path: str
    byte_size: int
    content_sha256: str
    mime_type: str


@dataclass
class FileMetadata:
    source_path: str
    source_filename: str
    relative_path: str
    byte_size: int
    content_sha256: str
    mime_type: str
    page_count: int | None = None
    pdf_metadata: dict[str, Any] = field(default_factory=dict)


@dataclass
class ExtractionWarning:
    field: str
    message: str
    page: int | None = None
    row: int | None = None


@dataclass
class ExtractionError:
    field: str
    message: str
    page: int | None = None
    row: int | None = None
    fatal: bool = False


@dataclass
class ExtractedName:
    first_name_raw: str
    family_name_raw: str
    full_name_raw: str
    page: int
    source_row: int
    name_parse_status: NameParseStatus = NameParseStatus.UNPARSED
    academic_context: dict[str, Any] = field(default_factory=dict)


@dataclass
class ExtractedGradeRow:
    page: int
    source_row: int
    first_name_raw: str | None
    family_name_raw: str | None
    full_name_raw: str | None
    normalized_full_name: str | None
    name_parse_status: NameParseStatus
    grade_raw_text: str | None
    grade_value_kind: GradeKind
    grade_decimal: float | None = None
    parser_confidence: float | None = None
    source_row_fingerprint: str = ""
    academic_context: dict[str, Any] = field(default_factory=dict)
    warnings: list[ExtractionWarning] = field(default_factory=list)
    errors: list[ExtractionError] = field(default_factory=list)


@dataclass
class DocumentExtractionResult:
    source_path: str
    source_filename: str
    relative_path: str
    content_sha256: str
    byte_size: int
    page_count: int
    parser_profile: str
    extraction_status: ExtractionStatus
    names: list[ExtractedName] = field(default_factory=list)
    grade_rows: list[ExtractedGradeRow] = field(default_factory=list)
    warnings: list[ExtractionWarning] = field(default_factory=list)
    errors: list[ExtractionError] = field(default_factory=list)
    metadata: dict[str, Any] = field(default_factory=dict)


@dataclass
class FileValidationResult:
    valid: bool
    mime_type: str
    page_count: int | None = None
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


@dataclass
class ImportFileRecord:
    source_path: str
    source_filename: str
    content_sha256: str
    byte_size: int
    page_count: int | None
    status: FileStatus
    extraction_status: ExtractionStatus
    names_extracted: int = 0
    grade_rows_extracted: int = 0
    warnings_count: int = 0
    errors_count: int = 0
    error_message: str | None = None
    warning_details: dict[str, Any] = field(default_factory=dict)
    error_details: dict[str, Any] = field(default_factory=dict)


@dataclass
class ImportBatchResult:
    batch_id: str
    import_mode: ImportMode
    environment: str
    status: str
    files_discovered: int = 0
    files_processed: int = 0
    files_failed: int = 0
    files_skipped: int = 0
    names_extracted: int = 0
    names_imported: int = 0
    duplicates_detected: int = 0
    grade_records_imported: int = 0
    error_code: str | None = None
    safe_summary: str | None = None
    file_records: list[ImportFileRecord] = field(default_factory=list)

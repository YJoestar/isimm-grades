#!/usr/bin/env python3
"""CLI entry point for the local ingestion pipeline.

Invoked by Next.js API routes. Reads the archive root from the
LOCAL_ARCHIVE_ROOT environment variable and runs the pipeline in the
requested import mode. Outputs a JSON result to stdout.
"""

from __future__ import annotations

import json
import os
import sys
from typing import Any

# Ensure the ingestion package directory is importable when run as a script.
_HERE = os.path.dirname(os.path.abspath(__file__))
if _HERE not in sys.path:
    sys.path.insert(0, _HERE)

from pipeline import ImportMode, PipelineContext, run_pipeline, pipeline_to_api_payload  # noqa: E402
from provider import LocalArchiveProvider  # noqa: E402


def main() -> int:
    archive_root = os.getenv("LOCAL_ARCHIVE_ROOT")
    if not archive_root:
        print(json.dumps({"error": "LOCAL_ARCHIVE_ROOT not configured"}), file=sys.stderr)
        return 2

    import_mode_raw = os.getenv("IMPORT_MODE", "dry_run")
    try:
        import_mode = ImportMode(import_mode_raw)
    except ValueError:
        print(json.dumps({"error": f"Invalid import mode: {import_mode_raw}"}), file=sys.stderr)
        return 2

    environment = os.getenv("INGESTION_ENVIRONMENT", "local")
    dry_run = os.getenv("DRY_RUN", "true").lower() == "true"

    retry_paths_raw = os.getenv("INGESTION_RETRY_PATHS")
    retry_paths = None
    if retry_paths_raw:
        try:
            parsed_paths = json.loads(retry_paths_raw)
        except json.JSONDecodeError:
            print(json.dumps({"error": "INGESTION_RETRY_PATHS must be a JSON array"}), file=sys.stderr)
            return 2
        if not isinstance(parsed_paths, list) or not all(isinstance(path, str) for path in parsed_paths):
            print(json.dumps({"error": "INGESTION_RETRY_PATHS must be a JSON array of paths"}), file=sys.stderr)
            return 2
        retry_paths = set(parsed_paths)

    # For names_only and full modes, dry_run is False
    if import_mode in (ImportMode.NAMES_ONLY, ImportMode.FULL):
        dry_run = False

    source = LocalArchiveProvider(archive_root, only_paths=retry_paths)
    context = PipelineContext(
        import_mode=import_mode,
        environment=environment,
        batch_id=__import__("uuid", fromlist=["uuid4"]).uuid4().hex,
        dry_run=dry_run,
    )

    try:
        result = run_pipeline(source, context)
    except Exception as exc:  # pipeline errors are reported, not swallowed
        print(json.dumps({"error": f"Pipeline failed: {type(exc).__name__}: {exc}"}), file=sys.stderr)
        return 1

    print(json.dumps(pipeline_to_api_payload(result), ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

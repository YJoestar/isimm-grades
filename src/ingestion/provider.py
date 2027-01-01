"""Document source abstraction for the ingestion pipeline.

The parser and downstream stages never know whether a PDF came from a ZIP
archive, a local directory or Google Drive. They only consume bytes and
metadata through the DocumentSource interface.
"""

from __future__ import annotations

import hashlib
import os
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any


class DocumentSource(ABC):
    """Common interface for retrieving documents from any provider."""

    @abstractmethod
    def discover(self) -> list[dict[str, Any]]:
        """Recursively discover all PDF files. Returns metadata dicts."""
        raise NotImplementedError

    @abstractmethod
    def get_metadata(self, source_path: str) -> dict[str, Any]:
        """Return metadata for a single document."""
        raise NotImplementedError

    @abstractmethod
    def read_bytes(self, source_path: str) -> bytes:
        """Return the raw document bytes."""
        raise NotImplementedError

    @abstractmethod
    def calculate_hash(self, source_path: str) -> str:
        """Return the SHA-256 content hash of the document."""
        raise NotImplementedError

    @abstractmethod
    def stable_id(self, source_path: str) -> str:
        """Return a stable provider-specific identifier for the document."""
        raise NotImplementedError


def sha256_of_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


class LocalArchiveProvider(DocumentSource):
    """Reads PDF files from an extracted local archive directory.

    This is the local equivalent of the future Google Drive provider. It
    recursively discovers PDFs, computes content hashes, and supplies bytes
    to the extraction pipeline without any knowledge of Google Drive APIs.
    """

    def __init__(self, root_directory: str, only_paths: set[str] | None = None):
        self.root_directory = os.path.abspath(root_directory)
        self.only_paths = (
            {os.path.abspath(path) for path in only_paths}
            if only_paths is not None
            else None
        )
        if not os.path.isdir(self.root_directory):
            raise FileNotFoundError(
                f"Archive root directory not found: {self.root_directory}"
            )

    def discover(self) -> list[dict[str, Any]]:
        discovered: list[dict[str, Any]] = []
        for dirpath, _dirnames, filenames in os.walk(self.root_directory):
            for filename in sorted(filenames):
                if not filename.lower().endswith(".pdf"):
                    continue
                full_path = os.path.join(dirpath, filename)
                relative_path = os.path.relpath(full_path, self.root_directory)
                try:
                    data = self.read_bytes(full_path)
                except OSError as exc:
                    discovered.append({
                        "source_path": full_path,
                        "source_filename": filename,
                        "relative_path": relative_path,
                        "byte_size": 0,
                        "content_sha256": "",
                        "mime_type": "application/pdf",
                        "readable": False,
                        "read_error": str(exc),
                    })
                    continue
                discovered.append({
                    "source_path": full_path,
                    "source_filename": filename,
                    "relative_path": relative_path,
                    "byte_size": len(data),
                    "content_sha256": sha256_of_bytes(data),
                    "mime_type": "application/pdf",
                    "readable": True,
                })
        if self.only_paths is not None:
            discovered = [
                entry for entry in discovered
                if os.path.abspath(entry["source_path"]) in self.only_paths
            ]
        return discovered

    def get_metadata(self, source_path: str) -> dict[str, Any]:
        abs_path = os.path.abspath(source_path)
        if not abs_path.startswith(self.root_directory + os.sep) and abs_path != self.root_directory:
            raise ValueError(f"Path outside archive root: {source_path}")
        stat = os.stat(abs_path)
        relative_path = os.path.relpath(abs_path, self.root_directory)
        return {
            "source_path": abs_path,
            "source_filename": os.path.basename(abs_path),
            "relative_path": relative_path,
            "byte_size": stat.st_size,
            "mime_type": "application/pdf",
        }

    def read_bytes(self, source_path: str) -> bytes:
        abs_path = os.path.abspath(source_path)
        if not abs_path.startswith(self.root_directory + os.sep) and abs_path != self.root_directory:
            raise ValueError(f"Path outside archive root: {source_path}")
        with open(abs_path, "rb") as handle:
            return handle.read()

    def calculate_hash(self, source_path: str) -> str:
        return sha256_of_bytes(self.read_bytes(source_path))

    def stable_id(self, source_path: str) -> str:
        """Stable local identifier: the relative path within the archive."""
        abs_path = os.path.abspath(source_path)
        relative_path = os.path.relpath(abs_path, self.root_directory)
        return f"local-archive:{relative_path}"

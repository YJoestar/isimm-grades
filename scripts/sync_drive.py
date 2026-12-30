#!/usr/bin/env python3
"""Discover metadata in the configured public Drive folder; does not download PDFs.

This starter is deliberately metadata-only. PDF row extraction and personal-grade
indexing must remain disabled until the privacy/hosting gate is approved.
"""
from __future__ import annotations

import json
import os
import sys
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import requests

API_ROOT = "https://www.googleapis.com/drive/v3/files"
FOLDER_MIME = "application/vnd.google-apps.folder"
SHORTCUT_MIME = "application/vnd.google-apps.shortcut"


@dataclass
class DriveItem:
    file_id: str
    name: str
    mime_type: str
    parent_ids: list[str]
    folder_path: str
    modified_time: str | None
    size_bytes: int | None
    md5_checksum: str | None
    web_view_link: str | None
    can_download: bool | None
    is_shortcut: bool
    requires_resource_key: bool


def load_resource_keys() -> dict[str, str]:
    raw = os.getenv("DRIVE_RESOURCE_KEYS_JSON", "{}").strip() or "{}"
    try:
        obj = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise RuntimeError("DRIVE_RESOURCE_KEYS_JSON must be a JSON object mapping file IDs to resource keys") from exc
    if not isinstance(obj, dict) or any(not isinstance(k, str) or not isinstance(v, str) for k, v in obj.items()):
        raise RuntimeError("DRIVE_RESOURCE_KEYS_JSON must be a JSON object of string keys and values")
    return obj


def resource_header(keys: dict[str, str], file_ids: list[str]) -> dict[str, str]:
    pairs = [f"{fid}/{keys[fid]}" for fid in file_ids if fid in keys]
    return {"X-Goog-Drive-Resource-Keys": ",".join(pairs)} if pairs else {}


def list_children(
    session: requests.Session,
    api_key: str,
    folder_id: str,
    resource_keys: dict[str, str],
) -> list[dict[str, Any]]:
    page_token: str | None = None
    result: list[dict[str, Any]] = []
    while True:
        params: dict[str, Any] = {
            "key": api_key,
            "q": f"'{folder_id}' in parents and trashed = false",
            "pageSize": 1000,
            "supportsAllDrives": "true",
            "includeItemsFromAllDrives": "true",
            "fields": (
                "nextPageToken,files(id,name,mimeType,parents,modifiedTime,size,md5Checksum,"
                "webViewLink,resourceKey,capabilities(canDownload),"
                "shortcutDetails(targetId,targetMimeType,targetResourceKey))"
            ),
        }
        if page_token:
            params["pageToken"] = page_token
        response = session.get(
            API_ROOT,
            params=params,
            headers=resource_header(resource_keys, [folder_id]),
            timeout=(10, 45),
        )
        if response.status_code in (429, 500, 502, 503, 504):
            raise RuntimeError(f"Transient Drive API response {response.status_code}; rerun the sync later")
        if not response.ok:
            raise RuntimeError(f"Drive API error {response.status_code}: {response.text[:500]}")
        payload = response.json()
        result.extend(payload.get("files", []))
        page_token = payload.get("nextPageToken")
        if not page_token:
            break
    return result


def discover(root_id: str, api_key: str, resource_keys: dict[str, str]) -> list[DriveItem]:
    session = requests.Session()
    discovered: list[DriveItem] = []
    visited_folders: set[str] = set()

    def walk(folder_id: str, path: str) -> None:
        if folder_id in visited_folders:
            return
        visited_folders.add(folder_id)
        children = list_children(session, api_key, folder_id, resource_keys)
        children.sort(key=lambda item: (item.get("name", "").casefold(), item.get("id", "")))
        for item in children:
            file_id = item.get("id")
            if not file_id:
                continue
            name = item.get("name", "(unnamed)")
            mime_type = item.get("mimeType", "application/octet-stream")
            item_path = f"{path}/{name}" if path else name
            can_download = item.get("capabilities", {}).get("canDownload")
            # Retain discovered resource keys in memory for recursive traversal only.
            discovered_key = item.get("resourceKey")
            if isinstance(discovered_key, str) and discovered_key:
                resource_keys[file_id] = discovered_key
            has_key = bool(discovered_key or file_id in resource_keys)
            discovered.append(
                DriveItem(
                    file_id=file_id,
                    name=name,
                    mime_type=mime_type,
                    parent_ids=item.get("parents", []),
                    folder_path=item_path,
                    modified_time=item.get("modifiedTime"),
                    size_bytes=int(item["size"]) if item.get("size", "").isdigit() else None,
                    md5_checksum=item.get("md5Checksum"),
                    web_view_link=item.get("webViewLink"),
                    can_download=can_download,
                    is_shortcut=(mime_type == SHORTCUT_MIME),
                    requires_resource_key=has_key,
                )
            )
            if mime_type == FOLDER_MIME:
                walk(file_id, item_path)

    walk(root_id, "")
    return discovered


def main() -> int:
    root_id = os.getenv("DRIVE_ROOT_FOLDER_ID", "11cky-THcM5WZzZ633otzWXkag0-LZRqj").strip()
    api_key = os.getenv("GOOGLE_DRIVE_API_KEY", "").strip()
    if not root_id or not api_key:
        print("Missing DRIVE_ROOT_FOLDER_ID or GOOGLE_DRIVE_API_KEY", file=sys.stderr)
        return 2

    keys = load_resource_keys()
    started = datetime.now(timezone.utc).isoformat()
    try:
        items = discover(root_id, api_key, keys)
    except Exception as exc:  # surfaced to GitHub Actions logs; avoid printing secrets
        print(f"Drive discovery failed: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 1

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "started_at": started,
        "source_folder_id": root_id,
        "mode": "metadata_only_no_pdf_download_no_grade_extraction",
        "file_count": len(items),
        "pdf_count": sum(1 for item in items if item.mime_type == "application/pdf"),
        "unsupported_count": sum(1 for item in items if item.mime_type != "application/pdf" and item.mime_type != FOLDER_MIME),
        "items": [asdict(item) for item in items],
    }
    output = Path(os.getenv("DRIVE_MANIFEST_OUT", "drive-manifest.json"))
    output.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Discovered {len(items)} entries ({payload['pdf_count']} PDFs). Manifest: {output}")
    print("No PDFs were downloaded and no student grade rows were extracted.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

"""Create a metadata-only manifest from a publicly shared Drive folder.

This reads Google Drive's public folder listing pages and never downloads PDFs.
"""
from __future__ import annotations

import html
import json
import re
import subprocess
import sys
import time
from pathlib import Path
from requests.packages.urllib3.exceptions import InsecureRequestWarning

ROOT_ID = "11cky-THcM5WZzZ633otzWXkag0-LZRqj"
PAGE_RE = re.compile(
    r'<div[^>]*data-id="([A-Za-z0-9_-]{20,})"[^>]*jsname="vtaz5c"[^>]*[^>]*data-tooltip="([^"]*)"',
    re.IGNORECASE,
)


def listing(folder_id: str) -> list[tuple[str, str, bool]]:
    url = f"https://drive.google.com/drive/folders/{folder_id}"
    response = subprocess.run(
        ["curl.exe", "--fail", "--location", "--silent", "--show-error", "--max-time", "45", url],
        check=False,
        capture_output=True,
    )
    if response.returncode != 0:
        raise RuntimeError(response.stderr.decode("utf-8", errors="replace")[:400] or "curl failed")
    text = response.stdout.decode("utf-8", errors="replace")
    pairs: list[tuple[str, str, bool]] = []
    seen: set[str] = set()
    for match in PAGE_RE.finditer(text):
        file_id, raw_name = match.groups()
        name = html.unescape(raw_name).strip()
        name = re.sub(r"\s+(?:Shared folder|PDF document|PDF)$", "", name, flags=re.IGNORECASE).strip()
        if not name or file_id == folder_id or file_id in seen:
            continue
        seen.add(file_id)
        prefix = text[max(0, match.start() - 500):match.start()]
        is_folder = re.search(r'aria-label="[^"<>]*\s+Shared folder"', prefix) is not None
        pairs.append((file_id, name, is_folder))
    return pairs


def main() -> int:
    if len(sys.argv) == 3 and sys.argv[1] == "--inspect-folder":
        print(json.dumps(listing(sys.argv[2])[:60], ensure_ascii=False))
        return 0
    output: list[dict[str, object]] = []
    counts = {"folder_entries": 0, "pdf_named_entries": 0, "other_entries": 0}
    visited: set[str] = set()

    def walk(folder_id: str, path: str) -> None:
        if folder_id in visited:
            return
        visited.add(folder_id)
        for file_id, name, is_folder in listing(folder_id):
            relative_path = f"{path}/{name}" if path else name
            if name.casefold().endswith(".pdf"):
                counts["pdf_named_entries"] += 1
                output.append({
                    "file_id": file_id,
                    "name": name,
                    "folder_path": relative_path,
                    "web_view_link": f"https://drive.google.com/file/d/{file_id}/view",
                })
            elif is_folder:
                counts["folder_entries"] += 1
                walk(file_id, relative_path)
            else:
                counts["other_entries"] += 1
            time.sleep(0.03)

    try:
        walk(ROOT_ID, "")
    except Exception as exc:
        print(f"Public Drive listing failed: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 1

    target = Path("artifacts/drive-manifest.json")
    target.write_text(json.dumps({"root_id": ROOT_ID, "pdf_count": len(output), "items": output}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"folder_count": len(visited), "pdf_count": len(output), **counts, "manifest": str(target)}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

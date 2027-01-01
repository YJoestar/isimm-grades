import tempfile
import unittest

from pathlib import Path

from src.ingestion.provider import LocalArchiveProvider


class LocalArchiveRetryFilterTests(unittest.TestCase):
    def test_discovery_can_be_limited_to_requested_files(self):
        with tempfile.TemporaryDirectory() as root:
            first = Path(root) / "first.pdf"
            second = Path(root) / "second.pdf"
            first.write_bytes(b"first")
            second.write_bytes(b"second")

            provider = LocalArchiveProvider(root, only_paths={str(second)})

            self.assertEqual([str(second.resolve())], [item["source_path"] for item in provider.discover()])

    def test_empty_retry_list_discovers_no_files(self):
        with tempfile.TemporaryDirectory() as root:
            (Path(root) / "document.pdf").write_bytes(b"synthetic")

            self.assertEqual([], LocalArchiveProvider(root, only_paths=set()).discover())

    def test_default_discovery_still_finds_all_files(self):
        with tempfile.TemporaryDirectory() as root:
            (Path(root) / "one.pdf").write_bytes(b"one")
            (Path(root) / "ignore.txt").write_text("not a PDF", encoding="utf-8")

            self.assertEqual(1, len(LocalArchiveProvider(root).discover()))


if __name__ == "__main__":
    unittest.main()

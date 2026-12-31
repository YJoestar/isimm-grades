"""Name normalization for search and deduplication.

Produces a normalized search name while preserving the original display name.
Never modifies the original spelling.
"""

from __future__ import annotations

import unicodedata


def normalize_display(name: str) -> str:
    """Return the original display name with only leading/trailing whitespace trimmed.

    The internal spacing and character composition of the source name is
    preserved exactly as printed.
    """
    return name.strip()


def normalize_for_search(name: str) -> str:
    """Build a normalized search representation.

    Steps:
    1. Unicode NFKC normalization
    2. Trim and collapse internal whitespace
    3. Case-fold
    4. Normalize apostrophes and hyphen variants
    5. Accent-insensitive form (diacritics removed)

    The original display name is never overwritten by this function.
    """
    text = unicodedata.normalize("NFKC", name)
    text = text.strip()
    text = re_collapse_whitespace(text)
    text = text.casefold()
    text = text.replace("\u2019", "'").replace("\u2018", "'")
    text = text.replace("\u2032", "'")
    text = text.replace("\u2013", "-").replace("\u2014", "-").replace("\u2212", "-")
    return strip_accents(text)


def re_collapse_whitespace(text: str) -> str:
    return " ".join(text.split())


def strip_accents(text: str) -> str:
    normalized = unicodedata.normalize("NFD", text)
    return "".join(c for c in normalized if not unicodedata.combining(c))


def make_search_key(name: str) -> str:
    """Accent-insensitive, case-insensitive, whitespace-collapsed key."""
    return normalize_for_search(name)


def tokens(name: str) -> list[str]:
    """Return search tokens from a normalized name."""
    normalized = normalize_for_search(name)
    return [t for t in normalized.split(" ") if t]

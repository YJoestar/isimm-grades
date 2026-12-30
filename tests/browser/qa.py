"""Responsive browser QA for M-ARK / ISIMM Results (synthetic data only).

Requires Python Playwright with installed Chromium:
    python tests/browser/qa.py
Environment:
    BASE_URL (default http://127.0.0.1:3000)
    OUTPUT_DIR (default .impeccable/review)
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("BASE_URL", "http://127.0.0.1:3000")
OUTPUT_DIR = Path(os.environ.get("OUTPUT_DIR", ".impeccable/review"))
WIDTHS = [320, 375, 768, 1440]
PAGES = ["/", "/archive", "/documents/synthetic-doc-001", "/account", "/sign-in", "/sign-up"]
LOCALES = ["en", "fr"]
THEMES = ["light", "dark"]

CONTRAST_JS = """
() => {
  function lum(hex) {
    const parts = hex.match(/\\d+/g).slice(0, 3).map(n => parseInt(n, 10) / 255);
    const lin = parts.map(c => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  }
  const body = getComputedStyle(document.body);
  const bg = body.backgroundColor;
  const fg = body.color;
  const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
  return { fg, bg, ratio: (a + 0.05) / (b + 0.05) };
}
"""


def main() -> int:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    failures: list[dict] = []
    checks = 0

    with sync_playwright() as p:
        browser = p.chromium.launch()
        for locale in LOCALES:
            for theme in THEMES:
                context = browser.new_context(
                    viewport={"width": 1440, "height": 900},
                    locale=locale,
                    color_scheme=theme,
                )
                context.add_cookies(
                    [
                        {"name": "mark_locale", "value": locale, "url": BASE_URL},
                        {"name": "mark_theme", "value": theme, "url": BASE_URL},
                    ]
                )
                page = context.new_page()
                console_errors: list[str] = []
                page.on("pageerror", lambda err: console_errors.append(str(err)))
                page.on(
                    "console",
                    lambda msg: console_errors.append(msg.text) if msg.type == "error" else None,
                )

                for path in PAGES:
                    for width in WIDTHS:
                        page.set_viewport_size({"width": width, "height": 900})
                        page.goto(f"{BASE_URL}{path}", wait_until="networkidle")
                        checks += 1
                        slug = path.strip("/").replace("/", "-") or "home"
                        metrics = page.evaluate(
                            """() => ({
                              scrollWidth: document.documentElement.scrollWidth,
                              innerWidth: window.innerWidth,
                              h1: document.querySelector('h1')?.textContent?.trim() || '',
                              lang: document.documentElement.lang,
                              theme: document.documentElement.dataset.theme,
                            })"""
                        )
                        contrast = page.evaluate(CONTRAST_JS)
                        if metrics["scrollWidth"] > metrics["innerWidth"] + 1:
                            failures.append(
                                {
                                    "path": path,
                                    "width": width,
                                    "locale": locale,
                                    "theme": theme,
                                    "issue": "horizontal overflow",
                                    "metrics": metrics,
                                }
                            )
                        if not metrics["h1"]:
                            failures.append(
                                {
                                    "path": path,
                                    "width": width,
                                    "locale": locale,
                                    "theme": theme,
                                    "issue": "missing h1",
                                }
                            )
                        if metrics["lang"] != locale or metrics["theme"] != theme:
                            failures.append(
                                {
                                    "path": path,
                                    "width": width,
                                    "locale": locale,
                                    "theme": theme,
                                    "issue": "locale/theme mismatch",
                                    "metrics": metrics,
                                }
                            )
                        if contrast["ratio"] < 4.5:
                            failures.append(
                                {
                                    "path": path,
                                    "width": width,
                                    "locale": locale,
                                    "theme": theme,
                                    "issue": "body contrast < 4.5",
                                    "contrast": contrast,
                                }
                            )
                        if width in (320, 1440) and path in ("/", "/archive", "/documents/synthetic-doc-001"):
                            page.screenshot(
                                path=str(OUTPUT_DIR / f"{slug}-{locale}-{theme}-{width}.png"),
                                full_page=True,
                            )
                        if console_errors:
                            failures.append(
                                {
                                    "path": path,
                                    "width": width,
                                    "locale": locale,
                                    "theme": theme,
                                    "issue": "console errors",
                                    "errors": console_errors.copy(),
                                }
                            )
                            console_errors.clear()

                context.close()
        browser.close()

    report = {"checks": checks, "failures": failures}
    (OUTPUT_DIR / "qa-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Browser QA: {checks} checks, {len(failures)} failures")
    for item in failures[:20]:
        print("  FAIL", item)
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())

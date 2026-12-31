#!/usr/bin/env python3
"""Site publication checks: no warning mark, no github.io links."""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIP_DIRS = {".git", ".github", "scripts"}
BINARY_SUFFIXES = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".zip", ".ico"}
WARNING = "\u26a0"


def iter_files() -> list[Path]:
    files = []
    for path in ROOT.rglob("*"):
        if not path.is_file():
            continue
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        files.append(path)
    return files


def main() -> int:
    warn_hits = []
    github_hits = []
    for path in iter_files():
        if path.suffix.lower() in BINARY_SUFFIXES:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        rel = path.relative_to(ROOT).as_posix()
        if WARNING in text:
            warn_hits.append(rel)
        if "github.io" in text.lower():
            github_hits.append(rel)
    if warn_hits:
        raise SystemExit("warning mark found in: " + ", ".join(warn_hits[:20]))
    if github_hits:
        raise SystemExit("github.io found in: " + ", ".join(github_hits[:20]))
    if not (ROOT / "privacy.html").is_file():
        raise SystemExit("privacy.html is missing")
    if not (ROOT / "terms.html").is_file():
        raise SystemExit("terms.html is missing")
    print("site checks ok")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

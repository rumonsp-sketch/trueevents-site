#!/usr/bin/env python3
"""Fail if CNAME is missing or is not exactly trueevents.app."""

from pathlib import Path

CNAME = Path("CNAME")
EXPECTED = "trueevents.app"


def main() -> int:
    if not CNAME.is_file():
        raise SystemExit("CNAME is missing")
    raw = CNAME.read_bytes()
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise SystemExit(f"CNAME is not valid UTF-8: {exc}") from exc
    if text.strip() != EXPECTED:
        raise SystemExit(
            "CNAME content after stripping whitespace must be exactly "
            f"{EXPECTED!r}, got {text!r}"
        )
    print("CNAME ok")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

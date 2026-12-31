#!/usr/bin/env python3
"""Fail if CNAME is missing or is not exactly the bytes trueevents.app."""

from pathlib import Path

CNAME = Path("CNAME")
# main stores CNAME as exactly these 14 bytes, with no trailing newline.
EXPECTED = b"trueevents.app"


def main() -> int:
    if not CNAME.is_file():
        raise SystemExit("CNAME is missing")
    raw = CNAME.read_bytes()
    if raw != EXPECTED:
        raise SystemExit(
            "CNAME must be exactly the bytes "
            f"{EXPECTED!r}, got {raw!r}"
        )
    print("CNAME ok")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

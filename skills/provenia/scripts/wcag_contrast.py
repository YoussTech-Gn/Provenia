#!/usr/bin/env python3
# Deprecated: use scripts/provenia.mjs contrast; retained unchanged for v3 callers.
"""Optional helper for Provenia: exact WCAG 2.x contrast ratio for opaque sRGB pairs.

Standard library only. Prints JSON. Not required by the skill: without a shell,
compute the ratio by the formula in SKILL.md D1 and say so.

Usage:
  python wcag_contrast.py FG BG [--large]
  python wcag_contrast.py --pairs "#1F6F5C:#FFFFFF" "#767676:#FFFFFF"

Colors are #RGB or #RRGGBB (the leading # is optional). Transparent colors must
be composited by the caller first; this script does not guess a backdrop.
"""
import argparse
import json
import re
import sys


def parse_hex(value):
    s = value.strip().lstrip("#")
    if re.fullmatch(r"[0-9a-fA-F]{3}", s):
        s = "".join(ch * 2 for ch in s)
    if not re.fullmatch(r"[0-9a-fA-F]{6}", s):
        raise ValueError(f"not a #RGB or #RRGGBB color: {value!r}")
    return tuple(int(s[i:i + 2], 16) / 255 for i in (0, 2, 4))


def channel(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def luminance(rgb):
    r, g, b = (channel(c) for c in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def ratio(fg, bg):
    l1, l2 = luminance(parse_hex(fg)), luminance(parse_hex(bg))
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)


def result(fg, bg, large):
    r = ratio(fg, bg)
    return {
        "foreground": fg,
        "background": bg,
        "ratio": round(r, 2),
        "ratio_exact": r,
        "large_text": large,
        "aa_text": r >= (3.0 if large else 4.5),
        "aaa_text": r >= (4.5 if large else 7.0),
        "aa_non_text": r >= 3.0,
        "note": "Computed for this exact opaque pair only. Large-text status is the caller's claim.",
    }


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("colors", nargs="*", help="FG BG")
    p.add_argument("--large", action="store_true", help="treat text as WCAG large text")
    p.add_argument("--pairs", nargs="+", help="FG:BG pairs")
    a = p.parse_args(argv)
    try:
        if a.pairs:
            out = [result(*pair.split(":", 1), a.large) for pair in a.pairs]
        elif len(a.colors) == 2:
            out = [result(a.colors[0], a.colors[1], a.large)]
        else:
            p.error("give FG BG or --pairs")
        json.dump({"results": out}, sys.stdout, indent=2)
        print()
        return 0
    except (ValueError, TypeError) as e:
        json.dump({"error": str(e)}, sys.stdout)
        print()
        return 2


if __name__ == "__main__":
    sys.exit(main())

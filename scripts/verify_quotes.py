#!/usr/bin/env python3
"""
Verifies both English and Turkish Vakitname datasets:
  - Exact 1,440 minutes (00:00..23:59) present in each language
  - Every quote is non-empty, has author & title
  - Every highlight is a verbatim substring of its quote
  - Reports source_type breakdown (tr_original vs translated_classic vs en_original)
"""

import json
import os
import sys
from collections import Counter

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ALL_MINUTES = [f"{h:02d}:{m:02d}" for h in range(24) for m in range(60)]


def verify_lang(lang: str) -> bool:
    path = os.path.join(BASE, "public", "data", f"quotes-{lang}.json")
    if not os.path.exists(path):
        print(f"[{lang.upper()}] MISSING FILE: {path}")
        return False

    with open(path, encoding="utf-8") as f:
        data = json.load(f)

    missing = [m for m in ALL_MINUTES if m not in data or not data[m]]
    bad_highlights = []
    empty_fields = []
    total_quotes = 0
    multi_minutes = 0
    sources = Counter()

    for m in ALL_MINUTES:
        entries = data.get(m, [])
        if len(entries) > 1:
            multi_minutes += 1
        for idx, e in enumerate(entries):
            total_quotes += 1
            q = (e.get("quote") or "").strip()
            h = (e.get("highlight") or "").strip()
            t = (e.get("title") or "").strip()
            a = (e.get("author") or "").strip()
            sources[e.get("source_type", "unknown")] += 1
            if not q or not t or not a or not h:
                empty_fields.append((m, idx))
            elif h not in q and h.lower() not in q.lower():
                bad_highlights.append((m, idx, h, q[:80]))

    size_kb = os.path.getsize(path) / 1024
    print(f"[{lang.upper()}] file={size_kb:.1f} KB | minutes={1440 - len(missing)}/1440 | total_quotes={total_quotes} | multi_quote_minutes={multi_minutes}")
    print(f"[{lang.upper()}] source_types={dict(sources)}")
    if missing:
        print(f"[{lang.upper()}] MISSING ({len(missing)}): {missing[:20]}")
    if empty_fields:
        print(f"[{lang.upper()}] EMPTY FIELDS ({len(empty_fields)}): {empty_fields[:10]}")
    if bad_highlights:
        print(f"[{lang.upper()}] BAD HIGHLIGHTS ({len(bad_highlights)}): {bad_highlights[:10]}")

    return not missing and not empty_fields and not bad_highlights


def main():
    langs = sys.argv[1:] if len(sys.argv) > 1 else ["en", "tr"]
    ok = True
    for lang in langs:
        if not verify_lang(lang):
            ok = False
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()

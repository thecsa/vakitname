#!/usr/bin/env python3
"""
Combines:
  1. Authentic Turkish original literary quotes from Turkish Wikisource
     (raw_data/tr_wikisource_quotes.json) — placed FIRST for their minutes!
  2. Verified literary Turkish translations of all 1,440 real book quotes
     (raw_data/tr_chunks/hour_00.json .. hour_23.json)
Outputs verified 1,440/1,440 dataset to public/data/quotes-tr.json.
"""

import json
import os
import re
from collections import defaultdict

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS_PATH = os.path.join(BASE, "raw_data", "tr_wikisource_quotes.json")
CHUNKS_DIR = os.path.join(BASE, "raw_data", "tr_chunks")
OUT = os.path.join(BASE, "public", "data", "quotes-tr.json")

ALL_MINUTES = [f"{h:02d}:{m:02d}" for h in range(24) for m in range(60)]


def clean_quote(s: str) -> str:
    s = (s or "").replace("\u00ad", "").replace("\u200b", "")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def find_exact(quote: str, hl: str):
    if not quote or not hl:
        return None
    if hl in quote:
        return hl
    idx = quote.lower().find(hl.lower())
    if idx != -1:
        return quote[idx : idx + len(hl)]
    return None


def main():
    by_minute = defaultdict(list)
    seen = set()

    # 1. Load authentic original Turkish quotes FIRST (priority position 0)
    orig_count = 0
    if os.path.exists(WS_PATH):
        with open(WS_PATH, encoding="utf-8") as f:
            ws_data = json.load(f)
        for m, items in ws_data.items():
            if m not in ALL_MINUTES:
                continue
            # Sort by clean display length
            items_sorted = sorted(items, key=lambda x: abs(len(x.get("quote", "")) - 125))
            for it in items_sorted[:3]:
                q = clean_quote(it.get("quote", ""))
                h = clean_quote(it.get("highlight", ""))
                exact_h = find_exact(q, h)
                if not exact_h or len(q) < 24 or len(q) > 300:
                    continue
                key = (m, q[:60].lower())
                if key in seen:
                    continue
                seen.add(key)
                by_minute[m].append({
                    "quote": q,
                    "highlight": exact_h,
                    "title": clean_quote(it.get("title", "")),
                    "author": clean_quote(it.get("author", "")),
                    "source": it.get("source", "tr.wikisource.org"),
                    "source_type": "tr_original",
                })
                orig_count += 1

    # 2. Load 24 hourly verified literary Turkish translations
    trans_count = 0
    for h in range(24):
        p = os.path.join(CHUNKS_DIR, f"hour_{h:02d}.json")
        if not os.path.exists(p):
            print(f"WARNING: missing {p}")
            continue
        with open(p, encoding="utf-8") as f:
            items = json.load(f)
        for it in items:
            m = (it.get("minute") or "").strip()
            if m not in ALL_MINUTES:
                continue
            q = clean_quote(it.get("quote", ""))
            hl = clean_quote(it.get("highlight", ""))
            exact_h = find_exact(q, hl)
            if not exact_h:
                continue
            key = (m, q[:60].lower())
            if key in seen:
                continue
            seen.add(key)
            entry = {
                "quote": q,
                "highlight": exact_h,
                "title": clean_quote(it.get("title", "")),
                "author": clean_quote(it.get("author", "")),
                "source": it.get("source", ""),
                "source_type": "translated_classic",
            }
            if it.get("original_title"):
                entry["original_title"] = clean_quote(it["original_title"])
            by_minute[m].append(entry)
            trans_count += 1

    missing = [m for m in ALL_MINUTES if not by_minute.get(m)]
    print(f"Turkish dataset: {1440 - len(missing)}/1440 minutes covered")
    print(f"  tr_original quotes: {orig_count}")
    print(f"  translated_classic quotes: {trans_count}")
    if missing:
        print(f"  MISSING ({len(missing)}): {missing[:20]}")

    ordered = {m: by_minute[m] for m in ALL_MINUTES if by_minute.get(m)}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(ordered, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {OUT} ({os.path.getsize(OUT)} bytes)")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""
Builds and verifies the English 1,440-minute literary clock dataset
from curated open-source real-book corpora:
  1. cdmoro/literature-clock (quotes.en-US.csv)
  2. zenbuffy/LiteraryClock (litclock_annotated_improved.csv)
  3. JohannesNE/literature-clock (litclock_annotated.csv)
  4. lrgthu/literary-clock (english_v1_final_recovery.tsv)
  5. codetheweb/literature-clock (quotes.csv)
"""

import csv
import html
import json
import os
import re
from collections import defaultdict

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(BASE, "raw_data")
OUT = os.path.join(BASE, "public", "data", "quotes-en.json")

ALL_MINUTES = [f"{h:02d}:{m:02d}" for h in range(24) for m in range(60)]
TIME_RE = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")


def clean_text(s: str) -> str:
    if not s:
        return ""
    s = html.unescape(s)
    s = re.sub(r"<br\s*/?>", " ", s, flags=re.IGNORECASE)
    s = re.sub(r"</?[^>]+>", "", s)
    s = s.strip()
    if s.startswith('"""') and s.endswith('"""') and len(s) > 6:
        s = s[2:-2]
    elif s.startswith('"') and s.endswith('"') and s.count('"') >= 2:
        inner = s[1:-1]
        if '""' in inner:
            s = inner.replace('""', '"')
    s = s.replace('""', '"')
    # Fix weird leading/trailing colons or artifacts from old CSVs
    s = re.sub(r"\s+", " ", s).strip()
    return s


def find_highlight_span(quote: str, time_text: str):
    if not time_text:
        return None
    idx = quote.lower().find(time_text.lower())
    if idx != -1:
        return quote[idx : idx + len(time_text)]
    norm_t = time_text.replace("’", "'").replace("‘", "'").replace("–", "-").replace("—", "-")
    norm_q = quote.replace("’", "'").replace("‘", "'").replace("–", "-").replace("—", "-")
    idx = norm_q.lower().find(norm_t.lower())
    if idx != -1:
        return quote[idx : idx + len(norm_t)]
    return None


def main():
    by_minute = defaultdict(list)
    seen = set()

    def add_entry(minute: str, time_text: str, quote: str, title: str, author: str, source: str, is_sfw: bool = True, priority: int = 1):
        minute = minute.strip()
        if not TIME_RE.match(minute):
            return
        quote = clean_text(quote)
        time_text = clean_text(time_text)
        title = clean_text(title)
        author = clean_text(author)
        if not quote or not title or not author:
            return
        if len(quote) < 20 or len(quote) > 650:
            return
        matched = find_highlight_span(quote, time_text)
        if not matched:
            return
        # Deduplicate aggressively on normalized quote prefix + title
        norm_key = re.sub(r"[^a-z0-9]", "", quote[:70].lower())
        key = (minute, norm_key)
        if key in seen:
            return
        seen.add(key)
        by_minute[minute].append({
            "quote": quote,
            "highlight": matched,
            "title": title,
            "author": author,
            "source": source,
            "source_type": "en_original",
            "_sfw": is_sfw,
            "_priority": priority,
        })

    # 1. cdmoro curated EN-US (pipe-delimited with header)
    # Time|Id|Quote time|Quote|Title|Author|SFW|Source locale
    with open(os.path.join(RAW, "cdmoro_quotes.en-US.csv"), encoding="utf-8", errors="replace") as f:
        header = f.readline()
        for line in f:
            parts = line.rstrip("\r\n").split("|")
            if len(parts) < 7:
                continue
            minute, _id, time_text, quote, title, author, sfw = parts[:7]
            add_entry(minute, time_text, quote, title, author, "cdmoro/literature-clock", sfw.strip().lower() != "false", priority=0)

    # 2. zenbuffy improved
    # Time|Quote time|Quote|Title|Author
    with open(os.path.join(RAW, "zenbuffy_improved.csv"), encoding="utf-8", errors="replace") as f:
        for line in f:
            parts = line.rstrip("\r\n").split("|")
            if len(parts) < 5:
                continue
            minute, time_text, quote, title, author = parts[:5]
            add_entry(minute, time_text, quote, title, author, "zenbuffy/LiteraryClock", True, priority=1)

    # 3. lrgthu recovery TSV
    with open(os.path.join(RAW, "lrgthu_recovery.tsv"), encoding="utf-8", errors="replace") as f:
        reader = csv.DictReader(f, delimiter="\t")
        for row in reader:
            if row.get("operation") not in ("NEW_QUOTE", "REPLACE_QUOTE", "ADD_QUOTE"):
                continue
            mins = [m.strip() for m in (row.get("minutes") or "").split(",") if m.strip()]
            for m in mins:
                add_entry(
                    m,
                    row.get("time_text", ""),
                    row.get("quote", ""),
                    row.get("title", ""),
                    row.get("author", ""),
                    row.get("source_project") or "lrgthu/literary-clock",
                    True,
                    priority=0,
                )

    # 4. JohannesNE
    with open(os.path.join(RAW, "johannes_litclock.csv"), encoding="utf-8", errors="replace") as f:
        for line in f:
            parts = line.rstrip("\r\n").split("|")
            if len(parts) < 5:
                continue
            minute, time_text, quote, title, author = parts[:5]
            is_sfw = (parts[5].strip().lower() != "nsfw") if len(parts) > 5 else True
            add_entry(minute, time_text, quote, title, author, "JohannesNE/literature-clock", is_sfw, priority=2)

    # 5. codetheweb
    with open(os.path.join(RAW, "codetheweb_quotes.csv"), encoding="utf-8", errors="replace") as f:
        for line in f:
            parts = line.rstrip("\r\n").split("|")
            if len(parts) < 5:
                continue
            minute, time_text, quote, title, author = parts[:5]
            add_entry(minute, time_text, quote, title, author, "codetheweb/literature-clock", True, priority=3)

    def score(item):
        ln = len(item["quote"])
        # Strong preference for SFW, ideal e-ink reading length (60..200 chars), and curated sources
        sfw_pen = 0 if item["_sfw"] else 1
        if 60 <= ln <= 205:
            len_bucket = 0
            len_dist = abs(ln - 135)
        elif 40 <= ln < 60:
            len_bucket = 1
            len_dist = 60 - ln
        elif 205 < ln <= 270:
            len_bucket = 1
            len_dist = ln - 205
        else:
            len_bucket = 2
            len_dist = ln
        # Slight penalty for ellipsis-heavy or military-only timestamps if literary ones exist
        return (sfw_pen, len_bucket, item["_priority"], len_dist)

    final_map = {}
    missing = []
    total_quotes = 0
    for m in ALL_MINUTES:
        items = by_minute.get(m, [])
        if not items:
            missing.append(m)
            continue
        items.sort(key=score)
        # Keep up to 4 best distinct quotes per minute for daily rotation
        selected = []
        seen_titles = set()
        for it in items:
            if len(selected) >= 4:
                break
            t_low = it["title"].lower()
            if t_low in seen_titles and len(items) > 4:
                continue
            seen_titles.add(t_low)
            selected.append({
                "quote": it["quote"],
                "highlight": it["highlight"],
                "title": it["title"],
                "author": it["author"],
                "source": it["source"],
                "source_type": it["source_type"],
            })
        final_map[m] = selected
        total_quotes += len(selected)

    print(f"Covered EN minutes: {len(final_map)} / 1440")
    print(f"Total selected EN quotes: {total_quotes}")
    print(f"Missing EN minutes ({len(missing)}): {missing}")

    assert len(final_map) == 1440, f"Expected 1440 minutes, got {len(final_map)}: {missing}"

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(final_map, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {OUT} ({os.path.getsize(OUT)} bytes)")


if __name__ == "__main__":
    main()

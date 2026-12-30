#!/usr/bin/env python3
"""
Strict Red->Green Data Quality Test Suite for Vakitname (EN & TR).
Exits non-zero (RED) on ANY violation across all 1,440 EN & 1,440 TR minutes.
"""

import json
import os
import re
import sys
from collections import Counter, defaultdict

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ALL_MINUTES = [f"{h:02d}:{m:02d}" for h in range(24) for m in range(60)]

RED = "\033[91m"
GREEN = "\033[92m"
YELLOW = "\033[93m"
RESET = "\033[0m"

DIGITAL_TIME_RE = re.compile(r"(?<!\d)([01]?\d|2[0-3])[:\.]([0-5]\d)(?!\d)")
MILITARY_4DIGIT_RE = re.compile(r"(?<!\d)([01]\d|2[0-3])([0-5]\d)(?!\d)")
HTML_OR_ARTIFACT_RE = re.compile(r'(<[^>]+>|&\w+;|[\u00ad\u200b\ufeff]|""|  |--|\.\s\.\s\.)')
TR_ENGLISH_LEAK_RE = re.compile(
    r"\b(a\.m\.|p\.m\.|o'clock|o’clock|midnight|hours|hrs|minutes past|minutes to|quarter past|quarter to|half past)\b",
    re.IGNORECASE,
)


def check_dataset(lang: str):
    path = os.path.join(BASE, "public", "data", f"quotes-{lang}.json")
    failures = defaultdict(list)

    if not os.path.exists(path):
        failures["MISSING_FILE"].append(path)
        return failures, 0

    with open(path, encoding="utf-8") as f:
        data = json.load(f)

    total_quotes = 0
    for m in ALL_MINUTES:
        hh, mm = map(int, m.split(":"))
        hhmm_compact = f"{hh:02d}{mm:02d}"
        h12 = hh % 12 or 12
        h12mm_compact = f"{h12:02d}{mm:02d}"

        entries = data.get(m, [])
        if not entries:
            failures["MISSING_MINUTE"].append(m)
            continue

        for idx, e in enumerate(entries):
            total_quotes += 1
            loc = f"{lang}:{m}[{idx}]"
            q = e.get("quote", "")
            hl = e.get("highlight", "")
            title = e.get("title", "")
            author = e.get("author", "")

            # 1. Required fields
            if not q.strip() or not hl.strip() or not title.strip() or not author.strip():
                failures["EMPTY_FIELD"].append((loc, q[:60]))
                continue

            # 2. Exact highlight substring
            if hl not in q:
                failures["HIGHLIGHT_NOT_EXACT_SUBSTRING"].append((loc, hl, q[:80]))

            # 3. Military compact 4-digit time like 1308, 0428, 0444, 2245h, 0200 hours, saat 2245
            mil_hits = set()
            for match in MILITARY_4DIGIT_RE.finditer(hl):
                code = match.group(0)
                if code in (hhmm_compact, h12mm_compact) or re.search(r"hours|hrs|saat|h\b", hl, re.I):
                    mil_hits.add(code)
            for match in MILITARY_4DIGIT_RE.finditer(q):
                code = match.group(0)
                if code == hhmm_compact:
                    is_year = 1500 <= int(code) <= 2030 and code not in hl
                    if not is_year:
                        mil_hits.add(code)
            for match in re.finditer(r"(?<!\d)([01]\d|2[0-3])([0-5]\d)\s*(?:h|hrs|hours)\b", q, re.I):
                mil_hits.add(match.group(1) + match.group(2))
            for match in re.finditer(r"\bsaat\s+([01]\d|2[0-3])([0-5]\d)\b", q, re.I):
                mil_hits.add(match.group(1) + match.group(2))
            for code in sorted(mil_hits):
                failures["MILITARY_COMPACT_TIME"].append((loc, code, hl, q[:90]))

            # 4. Dot-separated digital time in highlight (e.g. 2.55 or 13.08 instead of 2:55 or 13:08)
            if re.search(r"(?<!\d)([01]?\d|2[0-3])\.([0-5]\d)(?!\d)", hl):
                failures["DOT_TIME_FORMAT"].append((loc, hl, q[:90]))

            # 5. Digital time in highlight must match minute key accurately!
            dm = DIGITAL_TIME_RE.search(hl)
            if dm:
                dh, dmin = int(dm.group(1)), int(dm.group(2))
                hour_ok = (dh == hh) or (dh % 12 == hh % 12)
                min_ok = (dmin == mm)
                if not (hour_ok and min_ok):
                    failures["DIGITAL_TIME_MISMATCH"].append((loc, f"key={m}", f"hl={hl}", q[:80]))

            # 6. HTML, double-quotes, soft hyphens, double spaces, double hyphens
            am = HTML_OR_ARTIFACT_RE.search(q) or HTML_OR_ARTIFACT_RE.search(title) or HTML_OR_ARTIFACT_RE.search(author)
            if am:
                failures["TEXT_ARTIFACT"].append((loc, repr(am.group(0)), q[:90]))

            # 7. Weird leading colon/punctuation artifacts from CSV (like ":We had" or starting lowercase fragment)
            stripped = q.lstrip(" \"'“‘«—–-")
            if q.startswith(":") or q.startswith(";") or q.startswith(","):
                failures["BROKEN_START"].append((loc, q[:80]))
            elif stripped and stripped[0].islower() and not q.startswith("...") and not q.startswith("…"):
                failures["LOWERCASE_FRAGMENT_START"].append((loc, q[:80]))

            # 8. Readable e-ink length (25..310 chars)
            if len(q) < 25:
                failures["TOO_SHORT"].append((loc, len(q), q))
            elif len(q) > 310:
                failures["TOO_LONG"].append((loc, len(q), q[:85]))

            # 9. Turkish-specific checks
            if lang == "tr":
                leak = TR_ENGLISH_LEAK_RE.search(q)
                if leak:
                    failures["TR_ENGLISH_LEAK"].append((loc, leak.group(0), q[:90]))
                # Broken detached Turkish suffix like "saat on yirmi iki ydi"
                if re.search(r"\b(ydi|ydı|ydu|ydü|de|da|te|ta)\b", "") or re.search(r"\s+(ydi|ydı|ydu|ydü)\b", q):
                    failures["TR_BROKEN_SUFFIX"].append((loc, q[:90]))

    return failures, total_quotes


def main():
    langs = sys.argv[1:] if len(sys.argv) > 1 else ["en", "tr"]
    any_fail = False
    for lang in langs:
        failures, total = check_dataset(lang)
        fail_count = sum(len(v) for v in failures.values())
        status = f"{GREEN}PASS (GREEN){RESET}" if fail_count == 0 else f"{RED}FAIL (RED){RESET}"
        print(f"\n=== [{lang.upper()}] {status} | quotes={total} | violations={fail_count} ===")
        for rule, items in sorted(failures.items()):
            any_fail = True
            print(f"  {RED}[RED] {rule}: {len(items)} violations{RESET}")
            for sample in items[:5]:
                print(f"        -> {sample}")

    sys.exit(1 if any_fail else 0)


if __name__ == "__main__":
    main()

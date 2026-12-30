#!/usr/bin/env python3
"""
Extracts authentic Turkish time quotes from multi-chapter / ProofreadPage novels
on Turkish Wikisource using action=parse (so transcluded <pages/> render fully),
and merges them into raw_data/tr_wikisource_quotes.json.
"""

import html
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict

# Reuse patterns and extractor from scan_tr_wikisource
import sys
sys.path.insert(0, os.path.dirname(__file__))
import scan_tr_wikisource as base_scanner

BASE = "/home/thecsa/Projeler/author-clock"
OUT = os.path.join(BASE, "raw_data", "tr_wikisource_quotes.json")
UA = "AuthorClockScanner/1.0 (https://github.com/local/author-clock; personal@localhost) Python/3"


def ws_parse_text(page_title: str, retries=4) -> str:
    url = "https://tr.wikisource.org/w/api.php?" + urllib.parse.urlencode({
        "action": "parse",
        "page": page_title,
        "prop": "text",
        "format": "json",
    })
    for attempt in range(retries):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=25) as r:
                data = json.loads(r.read().decode("utf-8"))
                raw_html = data.get("parse", {}).get("text", {}).get("*", "")
                if not raw_html:
                    return ""
                # Strip style/script/tables
                t = re.sub(r"<(style|script|table)[^>]*>.*?</\1>", " ", raw_html, flags=re.DOTALL | re.IGNORECASE)
                t = re.sub(r"</(p|div|br|li|h[1-6])>", "\n", t, flags=re.IGNORECASE)
                t = re.sub(r"<[^>]+>", " ", t)
                t = html.unescape(t)
                t = re.sub(r"[ \t]+", " ", t)
                t = re.sub(r"\n{2,}", "\n", t)
                return t.strip()
        except urllib.error.HTTPError as e:
            if e.code == 429:
                wait = int(e.headers.get("Retry-After", 4 * (attempt + 1)))
                time.sleep(wait)
            else:
                return ""
        except Exception:
            return ""
    return ""


def main():
    existing = {}
    if os.path.exists(OUT):
        with open(OUT, encoding="utf-8") as f:
            existing = json.load(f)

    by_minute = defaultdict(list)
    seen = set()
    for m, items in existing.items():
        for it in items:
            key = (m, it["quote"][:70].lower())
            seen.add(key)
            by_minute[m].append(it)

    novels = [
        ("Kürk Mantolu Madonna", "Sabahattin Ali"),
        ("Kuyucaklı Yusuf/Birinci Kısım", "Sabahattin Ali"),
        ("Kuyucaklı Yusuf/İkinci Kısım", "Sabahattin Ali"),
        ("Kuyucaklı Yusuf/Üçüncü Kısım", "Sabahattin Ali"),
        ("Aşk-ı Memnu/Bölüm 1", "Halid Ziya Uşaklıgil"),
        ("Aşk-ı Memnu/Bölüm 2", "Halid Ziya Uşaklıgil"),
        ("Aşk-ı Memnu/Bölüm 3", "Halid Ziya Uşaklıgil"),
        ("Aşk-ı Memnu/Bölüm 4", "Halid Ziya Uşaklıgil"),
        ("Aşk-ı Memnu/Bölüm 5", "Halid Ziya Uşaklıgil"),
        ("Ayaşlı ile Kiracıları", "Memduh Şevket Esendal"),
    ]

    added = 0
    for page, author in novels:
        text = ws_parse_text(page)
        print(f"Parsed {page}: {len(text)} chars")
        if len(text) < 200:
            time.sleep(1.2)
            continue
        url = "https://tr.wikisource.org/wiki/" + urllib.parse.quote(page.replace(" ", "_"))
        extracted = base_scanner.extract_quotes_from_text(text, page, author, url)
        for it in extracted:
            key = (it["minute"], it["quote"][:70].lower())
            if key not in seen:
                seen.add(key)
                by_minute[it["minute"]].append(it)
                added += 1
        time.sleep(1.5)

    total = sum(len(v) for v in by_minute.values())
    print(f"Added {added} novel quotes! Total authentic TR quotes: {total} across {len(by_minute)} minutes.")
    for m in sorted(by_minute.keys()):
        it = by_minute[m][0]
        print(f"  {m} | [{it['highlight']}] | {it['title']} ({it['author']}) -> {it['quote'][:85]}")

    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(dict(by_minute), f, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()

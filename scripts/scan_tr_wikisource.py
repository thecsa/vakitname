#!/usr/bin/env python3
"""
Scans real Turkish public-domain literary works from Turkish Wikisource:
  - Sabahattin Ali (Kürk Mantolu Madonna, Kuyucaklı Yusuf, stories)
  - Halid Ziya Uşaklıgil (Aşk-ı Memnu)
  - Ömer Seyfettin (short stories)
  - Mehmet Rauf (stories & novels)
  - Memduh Şevket Esendal, Ahmet Rasim, Namık Kemal
Uses respectful 50-title batching and extracts verbatim time-mentioning sentences.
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

BASE = "/home/thecsa/Projeler/author-clock"
OUT = os.path.join(BASE, "raw_data", "tr_wikisource_quotes.json")
UA = "AuthorClockScanner/1.0 (https://github.com/local/author-clock; personal@localhost) Python/3"

AUTHOR_PAGES = {
    "Kişi:Ömer Seyfettin": "Ömer Seyfettin",
    "Kişi:Sabahattin Ali": "Sabahattin Ali",
    "Kişi:Mehmet Rauf": "Mehmet Rauf",
    "Kişi:Halid Ziya Uşaklıgil": "Halid Ziya Uşaklıgil",
    "Kişi:Memduh Şevket Esendal": "Memduh Şevket Esendal",
    "Kişi:Ahmet Rasim": "Ahmet Rasim",
}

MULTI_CHAPTER_WORKS = [
    ("Kürk Mantolu Madonna", "Sabahattin Ali"),
    ("Kuyucaklı Yusuf", "Sabahattin Ali"),
    ("Aşk-ı Memnu", "Halid Ziya Uşaklıgil"),
    ("Ayaşlı ile Kiracıları", "Memduh Şevket Esendal"),
]

HOUR_WORDS = {
    "bir": 1, "biri": 1, "bire": 1, "birde": 1, "birden": 1, "biriydi": 1, "biridir": 1,
    "iki": 2, "ikiyi": 2, "ikiye": 2, "ikide": 2, "ikiden": 2, "ikisi": 2, "ikisiydi": 2,
    "üç": 3, "üçü": 3, "üçe": 3, "üçte": 3, "üçten": 3, "üçtü": 3,
    "dört": 4, "dördü": 4, "dörde": 4, "dörtte": 4, "dörtten": 4, "dörttü": 4,
    "beş": 5, "beşi": 5, "beşe": 5, "beşte": 5, "beşten": 5, "beşti": 5,
    "altı": 6, "altıyı": 6, "altıya": 6, "altıda": 6, "altıdan": 6, "altısı": 6, "altıydı": 6,
    "yedi": 7, "yediyi": 7, "yediye": 7, "yedide": 7, "yediden": 7, "yedisi": 7, "yediydi": 7,
    "sekiz": 8, "sekizi": 8, "sekize": 8, "sekizde": 8, "sekizden": 8, "sekizdi": 8,
    "dokuz": 9, "dokuzu": 9, "dokuza": 9, "dokuzda": 9, "dokuzdan": 9, "dokuzdu": 9,
    "on": 10, "onu": 10, "ona": 10, "onda": 10, "ondan": 10, "ondu": 10,
    "on bir": 11, "on biri": 11, "on bire": 11, "on birde": 11, "on birden": 11, "on birdi": 11,
    "onbir": 11, "onbiri": 11, "onbire": 11, "onbirde": 11,
    "on iki": 12, "on ikiyi": 12, "on ikiye": 12, "on ikide": 12, "on ikiden": 12, "on ikiydi": 12,
    "oniki": 12, "onikiyi": 12, "onikiye": 12, "onikide": 12,
}

MIN_WORD_BASE = {
    "bir": 1, "iki": 2, "üç": 3, "dört": 4, "beş": 5, "altı": 6, "yedi": 7, "sekiz": 8, "dokuz": 9,
    "on": 10, "on bir": 11, "on iki": 12, "on üç": 13, "on dört": 14, "çeyrek": 15, "on beş": 15,
    "on altı": 16, "on yedi": 17, "on sekiz": 18, "on dokuz": 19,
    "yirmi": 20, "yirmi bir": 21, "yirmi iki": 22, "yirmi üç": 23, "yirmi dört": 24, "yirmi beş": 25,
    "yirmi altı": 26, "yirmi yedi": 27, "yirmi sekiz": 28, "yirmi dokuz": 29,
    "otuz": 30, "otuz beş": 35, "kırk": 40, "kırk beş": 45, "elli": 50, "elli beş": 55,
}

HOUR_ALT = "|".join(re.escape(k) for k in sorted(HOUR_WORDS.keys(), key=len, reverse=True))
MIN_ALT = "|".join(re.escape(k) for k in sorted(MIN_WORD_BASE.keys(), key=len, reverse=True))

PATTERNS = [
    ("digital", re.compile(r"\b(?:saat\s+)?([01]?\d|2[0-3])[:\.]([0-5]\d)(?:'?[dt]?[ae]n?)?\b", re.IGNORECASE)),
    ("midnight", re.compile(r"\b(?:tam\s+)?gece\s+yarısı(?:na|nda|ndan|ydı|nı)?\b", re.IGNORECASE)),
    ("past", re.compile(
        rf"\b(?:(?:sabah|akşam|gece|öğleden\s+(?:sonra|evvel|önce))\s+)?(?:saat\s+)?({HOUR_ALT})\s+({MIN_ALT})(?:\s+dakika)?\s+(?:geçe|geçiyor(?:du)?|geçmişti|geçerken|geçtikten)\b",
        re.IGNORECASE,
    )),
    ("to", re.compile(
        rf"\b(?:(?:sabah|akşam|gece|öğleden\s+(?:sonra|evvel|önce))\s+)?(?:saat\s+)?({HOUR_ALT})\s+({MIN_ALT})(?:\s+dakika)?\s+(?:kala|kalmıştı|kalırken|var(?:dı)?)\b",
        re.IGNORECASE,
    )),
    ("half", re.compile(
        rf"\b(?:(?:sabah|akşam|gece|öğleden\s+(?:sonra|evvel|önce))\s+)?saat\s+({HOUR_ALT})\s+buçu[kğ](?:ta|tan|tu|a|u|la)?\b",
        re.IGNORECASE,
    )),
    ("exact_word", re.compile(
        rf"\b(?:(?:sabah|akşam|gece|öğleden\s+(?:sonra|evvel|önce))\s+)?saat\s+(?:tam\s+)?({HOUR_ALT})\b(?!\s*(?:buçu|çeyrek|saat|dakika|kadar|sür|boyunca|önce|sonra\s+gel|geç|kal|var|bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on|yirmi|otuz|kırk|elli))",
        re.IGNORECASE,
    )),
    ("exact_digit", re.compile(
        r"\b(?:(?:sabah|akşam|gece|öğleden\s+(?:sonra|evvel|önce))\s+)?saat\s+(?:tam\s+)?([1-9]|1[0-9]|2[0-3])(?:'?(?:da|de|ta|te|dan|den|tan|ten|a|e|ı|i|u|ü|ydı|ydi|du|dü|tu|tü))?\b(?!\s*(?:buçu|çeyrek|saat|dakika|kadar|sür|geç|kal|[:\.]))",
        re.IGNORECASE,
    )),
]


def ws_api(params, retries=5):
    params = dict(params)
    params["format"] = "json"
    url = "https://tr.wikisource.org/w/api.php?" + urllib.parse.urlencode(params)
    for attempt in range(retries):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=25) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 429:
                wait = int(e.headers.get("Retry-After", 5 * (attempt + 1)))
                print(f"  429 backoff {wait}s...")
                time.sleep(wait)
            else:
                raise
    return {}


def strip_wikitext(wt: str) -> str:
    text = html.unescape(wt)
    for _ in range(5):
        new_t = re.sub(r"\{\{[^{}]*\}\}", " ", text)
        if new_t == text:
            break
        text = new_t
    text = re.sub(r"<ref[^>]*>.*?</ref>", " ", text, flags=re.DOTALL | re.IGNORECASE)
    text = re.sub(r"<noinclude>.*?</noinclude>", " ", text, flags=re.DOTALL | re.IGNORECASE)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\[\[[^\]|]+\|([^\]]+)\]\]", r"\1", text)
    text = re.sub(r"\[\[([^\]]+)\]\]", r"\1", text)
    text = re.sub(r"'{2,5}", "", text)
    text = re.sub(r"^=+.*?=+$", "\n", text, flags=re.MULTILINE)
    text = re.sub(r"^\*+.*$", "", text, flags=re.MULTILINE)
    # Remove wiki indentation colons at line start (e.g. ":— Kim gelecek...")
    text = re.sub(r"^:+", "", text, flags=re.MULTILINE)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{2,}", "\n", text)
    return text.strip()


def split_sentences(text: str):
    sents = []
    for para in text.split("\n"):
        para = para.strip().lstrip(": ")
        if len(para) < 25:
            continue
        parts = re.split(r"(?<=[.!?…])\s+(?=[A-ZÇĞİÖŞÜ\"“'‘—-])", para)
        for p in parts:
            p = p.strip().lstrip(": ")
            if 30 <= len(p) <= 240:
                sents.append(p)
    return sents


def infer_24h(h12: int, sentence_lower: str) -> int:
    if h12 >= 13 or h12 == 0:
        return h12 % 24
    has_night = any(w in sentence_lower for w in ["gece", "yatsı", "karanlık", "ay ışığ"])
    has_evening = any(w in sentence_lower for w in ["akşam", "güneş bat", "grup vakti", "lamba yak"])
    has_afternoon = any(w in sentence_lower for w in ["öğleden sonra", "ikindi", "öğle sonu"])
    has_morning = any(w in sentence_lower for w in ["sabah", "öğleden evvel", "öğleden önce", "şafak", "tan yeri", "uyandı", "kahvaltı", "kuşluk"])

    if h12 == 12:
        return 0 if has_night else 12
    if has_morning:
        return h12
    if has_afternoon:
        return h12 + 12 if h12 < 12 else h12
    if has_evening:
        return h12 + 12 if h12 <= 11 else h12
    if has_night:
        if 1 <= h12 <= 5:
            return h12
        if 7 <= h12 <= 11:
            return h12 + 12
        return h12
    if 1 <= h12 <= 5:
        return h12 + 12
    return h12


def extract_quotes_from_text(text: str, title: str, author: str, page_url: str):
    results = []
    clean_title = title.split("/")[0].strip()
    for sent in split_sentences(text):
        low = sent.lower()
        if any(bad in low for bad in ["vikikaynak", "kategori:", "baskı", "yayınları", "isbn", "sayfa:", "çeviren:", "dosya:", "madde ", "kanun", "tashih"]):
            continue
        if "saat" not in low and "gece yarısı" not in low and not re.search(r"\b\d{1,2}:\d{2}\b", sent):
            continue

        for kind, pat in PATTERNS:
            m = pat.search(sent)
            if not m:
                continue
            span = m.group(0)
            hh, mm = None, None
            if kind == "digital":
                h_raw, m_raw = int(m.group(1)), int(m.group(2))
                if "." in span and "saat" not in low:
                    continue
                hh, mm = h_raw, m_raw
                if hh <= 12 and "saat" in low:
                    hh = infer_24h(hh, low)
            elif kind == "midnight":
                hh, mm = 0, 0
            elif kind == "past":
                h_val = HOUR_WORDS.get(m.group(1).lower())
                m_val = MIN_WORD_BASE.get(m.group(2).lower())
                if h_val and m_val is not None:
                    hh = infer_24h(h_val, low)
                    mm = m_val
            elif kind == "to":
                h_val = HOUR_WORDS.get(m.group(1).lower())
                m_val = MIN_WORD_BASE.get(m.group(2).lower())
                if h_val and m_val is not None and 1 <= m_val <= 59:
                    target_h = infer_24h(h_val, low)
                    total_m = (target_h * 60 - m_val) % 1440
                    hh, mm = total_m // 60, total_m % 60
            elif kind == "half":
                h_val = HOUR_WORDS.get(m.group(1).lower())
                if h_val:
                    hh = infer_24h(h_val, low)
                    mm = 30
            elif kind == "exact_word":
                h_val = HOUR_WORDS.get(m.group(1).lower())
                if h_val:
                    if re.search(r"\b(bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on)\s+saat\b", span, re.IGNORECASE):
                        continue
                    hh = infer_24h(h_val, low)
                    mm = 0
            elif kind == "exact_digit":
                h_val = int(m.group(1))
                if 0 <= h_val <= 23:
                    hh = infer_24h(h_val, low) if h_val <= 12 else h_val
                    mm = 0

            if hh is not None and mm is not None and 0 <= hh <= 23 and 0 <= mm <= 59:
                if span in sent:
                    results.append({
                        "minute": f"{hh:02d}:{mm:02d}",
                        "quote": sent,
                        "highlight": span,
                        "title": clean_title,
                        "author": author,
                        "source": page_url,
                        "source_type": "tr_original",
                    })
                    break
    return results


def main():
    page_author = {}

    # 1. Expand multi-chapter novels
    for work, author in MULTI_CHAPTER_WORKS:
        pr = ws_api({
            "action": "query",
            "list": "allpages",
            "apprefix": work + "/",
            "apnamespace": "0",
            "aplimit": "100",
        })
        for ap in pr.get("query", {}).get("allpages", []):
            page_author[ap["title"]] = author
        time.sleep(1.2)

    # 2. Get links from author pages
    r = ws_api({
        "action": "query",
        "titles": "|".join(AUTHOR_PAGES.keys()),
        "prop": "links",
        "plnamespace": "0",
        "pllimit": "max",
    })
    for p in r.get("query", {}).get("pages", {}).values():
        if "missing" in p:
            continue
        author_name = AUTHOR_PAGES.get(p["title"], "")
        for l in p.get("links", []):
            page_author[l["title"]] = author_name
    time.sleep(1.5)

    # Prioritize multi-chapter novels + Ömer Seyfettin + Mehmet Rauf + Sabahattin Ali
    targets = sorted(page_author.items())
    print(f"Total Turkish Wikisource literary pages to fetch: {len(targets)}")

    by_minute = defaultdict(list)
    seen = set()
    total_found = 0
    fetched = 0

    for i in range(0, len(targets), 40):
        batch = targets[i : i + 40]
        title_to_author = dict(batch)
        res = ws_api({
            "action": "query",
            "titles": "|".join(t for t, _ in batch),
            "prop": "revisions",
            "rvprop": "content",
            "rvslots": "main",
            "redirects": "1",
        })
        pages = res.get("query", {}).get("pages", {})
        for p in pages.values():
            if "missing" in p:
                continue
            revs = p.get("revisions", [])
            if not revs:
                continue
            wt = revs[0].get("slots", {}).get("main", {}).get("*", "")
            t = p["title"]
            author_name = title_to_author.get(t) or page_author.get(t.split("/")[0].strip(), "")
            if not wt or not author_name:
                continue
            fetched += 1
            clean = strip_wikitext(wt)
            page_url = "https://tr.wikisource.org/wiki/" + urllib.parse.quote(t.replace(" ", "_"))
            for item in extract_quotes_from_text(clean, t, author_name, page_url):
                key = (item["minute"], item["quote"][:70].lower())
                if key in seen:
                    continue
                seen.add(key)
                by_minute[item["minute"]].append(item)
                total_found += 1
        print(f"  Batch {i // 40 + 1}: fetched={fetched}, total_quotes={total_found}, unique_mins={len(by_minute)}")
        time.sleep(2.5)

    print(f"\nDONE! Extracted {total_found} authentic Turkish literary quotes across {len(by_minute)} distinct minutes!")
    for m in sorted(by_minute.keys()):
        it = by_minute[m][0]
        print(f"  {m} | [{it['highlight']}] | {it['title']} ({it['author']}) -> {it['quote'][:85]}")

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(dict(by_minute), f, ensure_ascii=False, indent=2)
    print(f"Saved to {OUT}")


if __name__ == "__main__":
    main()

"""
Workflow: Translates 1,440 verified English book quotes (24 hourly slices of 60 quotes)
into natural, literary Turkish with exact highlight spans verified in Python.
Saves each verified hour to raw_data/tr_chunks/hour_XX.json (idempotent & resumable).
"""

import json
import os

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EN_DIR = os.path.join(BASE, "raw_data", "en_chunks")
TR_DIR = os.path.join(BASE, "raw_data", "tr_chunks")
os.makedirs(TR_DIR, exist_ok=True)

ITEM_SCHEMA = {
    "type": "array",
    "items": {
        "type": "object",
        "properties": {
            "minute": {"type": "string"},
            "quote": {"type": "string"},
            "highlight": {"type": "string"},
            "title": {"type": "string"},
            "author": {"type": "string"},
        },
        "required": ["minute", "quote", "highlight", "title", "author"],
    },
}


def find_exact_highlight(quote: str, hl: str):
    if not quote or not hl:
        return None
    if hl in quote:
        return hl
    idx = quote.lower().find(hl.lower())
    if idx != -1:
        return quote[idx : idx + len(hl)]
    return None


def validate_hour(en_items, tr_items):
    """Returns (valid_by_minute_dict, list_of_missing_or_invalid_en_items)."""
    en_by_min = {it["minute"]: it for it in en_items}
    valid = {}
    if isinstance(tr_items, list):
        for it in tr_items:
            if not isinstance(it, dict):
                continue
            m = (it.get("minute") or "").strip()
            if m not in en_by_min:
                continue
            q = " ".join((it.get("quote") or "").split()).strip()
            h = " ".join((it.get("highlight") or "").split()).strip()
            t = " ".join((it.get("title") or "").split()).strip()
            a = " ".join((it.get("author") or "").split()).strip()
            if not q or not t or not a or not h:
                continue
            exact_h = find_exact_highlight(q, h)
            if not exact_h:
                continue
            src = en_by_min[m]
            valid[m] = {
                "minute": m,
                "quote": q,
                "highlight": exact_h,
                "title": t,
                "author": a,
                "original_title": src["title"],
                "source": src.get("source", ""),
                "source_type": "translated_classic",
            }
    bad = [en_by_min[m] for m in sorted(en_by_min.keys()) if m not in valid]
    return valid, bad


def build_prompt(hour_label: str, items: list) -> str:
    compact_in = [
        {
            "minute": it["minute"],
            "quote": it["quote"],
            "highlight": it["highlight"],
            "title": it["title"],
            "author": it["author"],
        }
        for it in items
    ]
    payload = json.dumps(compact_in, ensure_ascii=False)
    return (
        f"Edebi kitap alıntısı çevirmeni olarak {hour_label} dilimindeki {len(items)} adet gerçek İngilizce kitap alıntısını "
        "doğal, akıcı ve edebi Türkçeye çevir.\n\n"
        "KESİN KURALLAR:\n"
        "1. Girdideki HER BİR dakika (`minute`) çıktıda eksiksiz yer almalı (tek bir dakika bile atlama).\n"
        "2. `quote`: Akıcı, kitap sayfasından alınmış gibi doğal edebi Türkçe çeviri olmalı; anlamı veya saati asla değiştirme.\n"
        "3. `highlight`: Türkçe `quote` metninin içinde BİREBİR HARFİ HARFİNE (aynı büyük/küçük harf ve eklerle) geçen saat ifadesi olmalı "
        "(ör. 'saat üçü iki geçe', 'gece bire yedi kala', '12:59', 'saat altıda', 'gece yarısı'). "
        "`highlight` mutlaka `quote` içinde alt dize (substring) olarak bulunmalıdır!\n"
        "4. `title`: Eserin Türkçede yerleşik bilinen adı varsa onu kullan (ör. 'Dubliners' -> 'Dublinliler', 'The Great Gatsby' -> 'Muhteşem Gatsby'), "
        "bilinen yerleşik çevirisi yoksa doğal Türkçe karşılığını veya özgün adını yaz.\n"
        "5. `author`: Yazar adını aynen koru.\n"
        "6. Hiçbir ek dosya okuma/yazma aracı çağırma; doğrudan `finish` aracını çağırarak JSON dizisini döndür.\n\n"
        f"GİRDİ ({len(items)} alıntı):\n{payload}"
    )


async def translate_hour(h: int):
    out_path = os.path.join(TR_DIR, f"hour_{h:02d}.json")
    en_path = os.path.join(EN_DIR, f"hour_{h:02d}.json")
    with open(en_path, encoding="utf-8") as f:
        en_items = json.load(f)

    # Check if already completed and valid
    if os.path.exists(out_path):
        try:
            with open(out_path, encoding="utf-8") as f:
                existing = json.load(f)
            valid, bad = validate_hour(en_items, existing)
            if not bad and len(valid) == 60:
                log(f"Hour {h:02d}: already verified (60/60), skipping")
                return 60
        except Exception:
            pass

    # Primary translation pass (split into two 30-item calls per hour? No, 60 is ~3.5k tokens output,
    # well within single turn, or 2x30 if any missed!)
    prompt = build_prompt(f"{h:02d}:00-{h:02d}:59", en_items)
    res = await agent(
        prompt,
        schema=ITEM_SCHEMA,
        role=f"TR Literary Translator {h:02d}:xx",
        model="flash",
    )
    valid, bad = validate_hour(en_items, res)
    log(f"Hour {h:02d} pass 1: {len(valid)}/60 valid, {len(bad)} to repair")

    # Repair pass if any minute was skipped or had mismatched highlight
    for attempt in range(2):
        if not bad:
            break
        repair_prompt = build_prompt(f"{h:02d}:xx repair-{attempt+1}", bad)
        repair_res = await agent(
            repair_prompt,
            schema=ITEM_SCHEMA,
            role=f"TR Repair {h:02d}:xx (#{attempt+1})",
            model="flash",
        )
        new_valid, _ = validate_hour(bad, repair_res)
        valid.update(new_valid)
        bad = [it for it in en_items if it["minute"] not in valid]
        log(f"Hour {h:02d} repair {attempt+1}: {len(valid)}/60 valid, {len(bad)} remaining")

    ordered = [valid[it["minute"]] for it in en_items if it["minute"] in valid]
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(ordered, f, ensure_ascii=False, indent=2)
    return len(ordered)


# Run in 4 waves of 6 parallel hours (24 hours total) for smooth concurrency
total_ok = 0
for wave_idx, start_h in enumerate((0, 6, 12, 18), start=1):
    hours = list(range(start_h, start_h + 6))
    phase(f"Wave {wave_idx}: Hours {start_h:02d}-{start_h+5:02d}")
    counts = await parallel(hours, translate_hour)
    wave_sum = sum(counts)
    total_ok += wave_sum
    log(f"Wave {wave_idx} complete: {wave_sum}/360 quotes verified (cumulative {total_ok}/1440)")

print(f"WORKFLOW_DONE total_verified={total_ok}/1440")

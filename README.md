# Vakitname · Cal. 1440

Günün her dakikasını (`00:00`–`23:59`, 1.440 dakika) gerçek kitap alıntılarıyla gösteren, **180° dönebilen pirinç Reverso kasalı** ve **gerçek İsviçre manivela eşapmanlı** çevrimdışı edebiyat saati.

*An offline literary chronometer that tells every minute of the day through verified book passages in Turkish and English, housed in a monumental 180° Reverso brass monolith with an exposed, mathematically exact Swiss lever movement.*

![Vakitname ön yüz — Gündüz Baskısı](docs/media/front-daylight.webp)

| Gündüz Baskısı (Rodyum · Şampanya Pirinç) | Gece Baskısı (2700K · Maillechort) |
| :---: | :---: |
| ![Vakitname arka sergi kapağı — Gündüz](docs/media/backplate-daylight.webp) | ![Vakitname arka sergi kapağı — Gece](docs/media/backplate-night.webp) |

---

## Öne Çıkan Özellikler

- **Mutlak Okuma Saflığı (Ön Yüz):** Yalnızca sessiz `IBM Plex Mono` zaman damgası, `Newsreader` variable serif kitap alıntısı, asılı açılış tırnakları, gölgesiz vurgu, tek satır kitap/yazar kolofonu ve alt kenarda çeyrek işaretli 60-çentikli kılcal saniye rayı bulunur. Marka adı, ayar etiketi veya buton içermez.
- **Sıfır Hover Titremesi:** Fare hareketi okuma yüzündeki DOM, ışık veya perspektif katmanlarını tetiklemez. Durgun ön ve arka yüzler `transform-style: flat; transform: none;` üzerinde kilitlidir; 3B perspektif yalnızca aktif Reverso dönüşü (`.in-motion`) sırasında devreye girer.
- **Vandercook Pirinç Silindir Geçişi:** Dakika değişimlerinde sıfır-blur `clip-path` perdeleriyle üstten alta süzülen saten-pirinç prova silindiri kullanılır; sabit saatli önizlemelerde (`?time=`) devreye girmez.
- **İki Fiziksel Baskı Edisyonu:** *Gündüz* (kuzey ışığı, 340gsm pamuk kâğıt, vermilyon vurgu, gümüş-rodyum perlaj mekanizma) ve *Gece* (2700K tezgâh lambası, sıcak koyu karton, altın-bakır varak, antrasit-rodyum ve sıcak maillechort köprüler).
- **Keskin İşlenmiş Ayar Konsolu (Arka Kapak):** Kalıcı `preserve-3d` veya `backdrop-filter: blur()` kullanmayan, `1px` işlenmiş metal çerçeveli, **WCAG AA** (`6.66:1–15.33:1`) kontrastlı 3 fiziksel anahtar (**Saat biçimi** `24 saat / AM·PM`, **Dil** `Türkçe / English`, **Baskı** `Gündüz / Gece`) ve düz 2B dönen inline SVG güneş/ay amblemi.
- **Prosedürel Web Audio:** Harici ses dosyası içermez; pasif okuma ve dakika geçişlerinde %100 sessizdir, yalnızca kurma tepesine ve anahtarlara dokunulduğunda mekanik tıklamalar üretir.
- **Tam Çevrimdışı PWA:** Sunucusuz statik JSON veritabanı ve `vakitname-v5` servis çalışanı ile internet olmadan çalışır.

---

## Cal. 1440 İsviçre Kalibre Mimarisi

Arka sergi penceresi (`720 × 300`, kırpılmadan `2.40:1`), yüksek-DPI Canvas2D üzerinde gerçek tam sayı dişli oranlarıyla çalışan **6.5 katmanlı** bir horoloji motorudur.

| Çark / Pinyon | Diş Sayısı | Modül | Aktarım Oranı | Rol |
| --- | ---: | ---: | ---: | --- |
| Tulumba (`Barrel`) | `72` | `2.15` | `1 : 6 saat` | Zemberek enerji deposu |
| Merkez Çark / Pinyon (`Center`) | `64 / 12` | `2.00 / 2.15` | `6 : 1` (`1 : 1 saat`) | Saat / dakika dişli kademesi |
| Üçüncü Çark / Pinyon (`Third`) | `60 / 8` | `1.95 / 2.00` | `8 : 1` (`1 : 7.5 dk`) | Ara aktarım |
| Dördüncü Çark / Pinyon (`Fourth`) | `70 / 8` | `1.85 / 1.95` | `7.5 : 1` (`1.000 RPM`) | Saniye çarkı |
| Kaçış Çarkı / Pinyon (`Escape`) | `15 / 7` | `1.85` | `10 : 1` (`10 RPM`) | Kulüp dişli kilit-darbe çarkı |
| Mandal / Taç (`Ratchet / Crown`) | `48 / 32` | `2.10` | `-2 : 3` (izole) | Anahtarsız kurma sistemi |

- **Eşapman:** `2.5 Hz / 18.000 vph` (`200 ms`/vuruş, `+12.000°`/vuruş). Balans `±250°` genlikle salınır; `A_LIFT` kaldırma penceresi tam `0°` sıfır geçişinde (`|balance| <= 26°`, `-0.5°` kilit açma geri tepmeli) gerçekleşir, uç dönüşlerde (`±250°`) kaçış çarkı `D_LOCK` ile tam `0` hızında kilitlenir.
- **Maşa & Çift Merdane:** Çentikli emniyet merdanesi (`r = 10.67`) ve D-kesitli yakut darbe pimi (`r = 16.42`) balansla birebir `1:1` döner; koruma pimi (`dart`) açıklığı tam `0.80 px`dir. İçeri bakan yakut palet taşları kaçış dış dairesine (`r = 38.0`, `60°` açıklık) oturur ve çelik durdurma pimleri (`banking pins`) `±5.5°` sınırda çatal gövdesine tam temas eder (`kissErr = 4.44e-15`).
- **5 Açık Pahlı Köprü (`8/8` Yatak):** Zemberek izleme pencereli Tulumba & Kurma Köprüsü (üzerinde `5` kollu iskeletli güneş ışını çelik `ratchet`), daraltılmış açık-kavisli Dişli Tren Köprüsü (`center` 12-yaprak çelik pinyonunun `barrel` dişleriyle teması açıkta), ince Kaçış Köprüsü (`escapeCock`), batıya eğimli bağımsız `pont d'ancre` Palet Köprüsü ve dikey iki ayaklı serbest yaylı Balans Köprüsü (Paraflex/Incabloc lir yayı, regülatör kolsuz).
- **Analitik Meshing:** `computeMeshPhases()` her bileşik milde `{ wheelPhase, pinionPhase }` değerlerini merkezden merkeze temas açısına (`atan2`) göre ayrı hesaplar (`maxPhaseErr = 5.684e-14 rad`).
- **Büyüteç Kadans Seçicisi:** Enstrüman kuşağının ortasındaki `¼× | 1× | 10×` anahtarı ön yüz saatini etkilemeden yalnızca mekanizma izleme hızını değiştirir ve geçişlerde açı sıçraması üretmez.

---

## Etkileşim & Kısayollar

- **Pirinç Kurma Tepesi (Masaüstü sağ / Mobil alt):** Tıklayarak arka sergi kapağını `180°` çevirebilirsiniz. Kısa dikey sürükleme (`4–20 px`) yalnızca izole kurma sistemini (`crown`, `ratchet`, `cliquet`) çalıştırır; daha uzun çekme (`>20 px`) kapağı elle çevirmenizi sağlar.
- **Klavye Kısayolları:** `S` kapağı açar/kapatır, `Esc` ayar kapağını kapatıp odağı kurma tepesine döndürür.
- **URL Parametreleri:** `?time=14:30&theme=dark&lang=en&format=12h` ile istediğiniz dakika, edisyon, dil ve saat biçimini doğrudan önizleyebilirsiniz.

---

## Doğrulanmış Veri Seti

Projede uydurma alıntı yoktur; tüm dakikalar kaynaklı metinlerle doldurulmuştur.

- **İngilizce (`public/data/quotes-en.json`):** `1.440 / 1.440` dakika, **3.091** temiz kitap alıntısı (`0` kalite ihlali). Açık kaynak literary clock derlemelerinden (`cdmoro/literature-clock`, `zenbuffy/LiteraryClock`, `JohannesNE/literature-clock`, `lrgthu/literature-clock`, `codetheweb/literature-clock`) doğrulanarak derlenmiştir.
- **Türkçe (`public/data/quotes-tr.json`):** `1.440 / 1.440` dakika, **1.450** alıntı (`0` kalite ihlali; `10` özgün Türkçe Vikikaynak klasik pasajı + `1.440` doğrulanmış dünya klasiğinin edebi Türkçe çevirisi).

---

## Kurulum & Komutlar

Gereksinimler: **Node.js ≥ 20** (`test:caliber` yerel TypeScript çalıştırma için Node 22.6+ önerilir), veri kalite doğrulaması için **Python 3**, E2E görsel testler için **Chromium / Chrome**.

```bash
npm install
npm run dev          # Geliştirme sunucusu
npm run test:caliber # 14 matematiksel Cal. 1440 kinetik, temas açısı ve köprü testi
npm run test:data    # EN & TR veri kalitesi denetimi (0 ihlal)
npm test             # Kalibre (14) + veri kalitesi + doğrulama + tsc --noEmit
npm run test:ui      # 22 testlik headless Chromium E2E, hover sıfır-titreme & WCAG AA paketi
npm run build        # Üretim derlemesi (dist/)
npm run preview      # Üretim önizlemesi (http://127.0.0.1:4173/)
```

`npm run test:ui` betiği çalışan bir sunucu URL'si bekler; varsayılan olarak `http://127.0.0.1:4173` adresini kullanır:

```bash
npm run build && npm run preview
# Ayrı bir terminalde:
node scripts/test_ui_layout.mjs http://127.0.0.1:4173
```

---

## Proje Yapısı

```text
├── index.html                    # Ön okuma yüzü ve arka sergi kapağı şablonu
├── public/
│   ├── data/                     # Doğrulanmış EN (3.091) ve TR (1.450) JSON alıntıları
│   ├── icon.svg                  # Uygulama ikonu
│   ├── manifest.webmanifest      # PWA bildirimi
│   └── sw.js                     # vakitname-v5 çevrimdışı servis çalışanı
├── src/
│   ├── caliber.ts                # Parametrik 720×300 geometri, temas açıları ve 4-fazlı kinetik
│   ├── movement.ts               # 6.5 katmanlı yüksek-DPI İsviçre mekanizma çizicisi
│   ├── reverso.ts                # 180° flip, iki kademeli kurma tepesi ve .in-motion yaşam döngüsü
│   ├── scene.ts                  # Three.js atmosfer, ışıklandırma ve 3B kasa kabuğu
│   ├── clock.ts                  # Dakika/faz seçimi ve vurgu bölme yardımcıları
│   ├── audio.ts                  # Prosedürel Web Audio mekanik tıklamaları
│   ├── main.ts                   # Uygulama akışı, Vandercook silindiri ve kadans bağlantıları
│   ├── styles.css                # Gündüz/Gece baskı tokenları, anıtsal ölçek ve WCAG AA konsol
│   └── types.ts                  # Ortak TypeScript tipleri
├── scripts/
│   ├── test_caliber_kinematics.mjs
│   ├── test_ui_layout.mjs
│   ├── test_data_quality.py
│   └── verify_quotes.py
└── docs/
    ├── media/                    # README önizleme görselleri (WebP)
    └── superpowers/              # v5 tasarım dokümanı, planı ve karar günlüğü
```

---

## Doğrulama Özeti (v5.0.0)

- `scripts/test_caliber_kinematics.mjs`: **`14/14` GREEN** (`maxErr = 4.263e-14`, `maxPhaseErr = 5.684e-14`, `contErr = 8.29e-7°`, `kissErr = 4.44e-15`, `lockToothErr = 0.161°`).
- `scripts/test_data_quality.py` & `verify_quotes.py`: **EN `3.091` (`0` ihlal)**, **TR `1.450` (`0` ihlal)**, `1.440 / 1.440` dakika tam kapsama.
- `scripts/test_ui_layout.mjs`: **`22/22` GREEN** (`T19` hover `changedPx = 0` Light & Dark, `T20` WCAG AA Light `6.66:1–10.08:1` / Dark `8.14:1–15.33:1` ve sıfır `preserve-3d`/blur, `T21` Vandercook durgunluk koruması, `T22` canlı kadans).
- `npm run build`: TypeScript ve Vite üretim derlemesi **0 hata**.

---

## Atıf & Lisans

Kitap alıntıları ve telif hakları ilgili yazarlara ve yayıncılara aittir; kaynak veriler açık kaynak literary clock derlemelerinden ve Vikikaynak kamu malı eserlerinden alınmıştır. Uygulama kodu kişisel ve eğitim amaçlı açık kaynak olarak paylaşılmaktadır.

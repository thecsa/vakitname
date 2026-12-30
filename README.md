# Vakitname (Cal. 1440)

Günün her dakikasını (`00:00`–`23:59`, 1.440 dakika) gerçek kitap alıntılarıyla gösteren, **Three.js atmosfer kabuğu + 180° Reverso kronometresi × Vandercook letterpress tipografisi** hibritinde tasarlanmış çevrimdışı edebiyat saati.

## Tasarım & Mekanik (v5.0.0)
- **Anıtsal Ortalı Ölçek:** Masaüstü, tablet ve telefonda tam ortalı, tüm sayfayı kaplamadan ekran alanının yarısından büyük (**%51.7–%59.2**: `1440×900` → `1066×720` [%59.2], `1024×768` → %57.7, `390×844` → %58.3, `320×720` → %58.6, `1920×1080` → %51.7).
- **Rolex Cal. 4161 Esintili Açık İsviçre Kalibresi (`720×300`, `2.40:1` kırpılmadan):**
  - Tam sayı dişli oranlı (`72/12`, `64/8`, `60/8`, `70/7`, `15` kulüp diş) parametrik geometri (`err ≤ 4.26e-14 px`), analitik temas açılı `{wheelPhase, pinionPhase}` meshing (`maxPhaseErr = 5.684e-14 rad`) ve `y = 150.0` kurma eksenine teğet taç çark.
  - **5 açık pahlı köprü** (`8/8` yatak destekli): zemberek izleme pencereli Tulumba & Kurma Köprüsü (+ 5 kollu iskeletli güneş ışını çelik `ratchet`), daraltılmış açık-kavisli Dişli Tren Köprüsü, ince Kaçış Köprüsü (`escapeCock`), batıya eğimli bağımsız **`pont d'ancre` Palet Köprüsü** ve dikey iki ayaklı serbest yaylı **Balans Köprüsü** (Paraflex/Incabloc lir yayı, regülatör kolsuz).
  - **0° sıfır geçişli `18.000 vph` (`2.5 Hz`) İsviçre manivela eşapmanı:** `250°` balans genliği, `1:1` dönen çentikli emniyet merdanesi ve D-kesitli yakut darbe pimi, kaçış dış dairesine (`r = 38.0`, `60°`) oturan içeri bakan yakut taşlar, `±5.5°` teğet durdurma pimleri (`kissErr = 4.44e-15`), `0.80 px` güvenlik pimi açıklığı ve pürüzsüz teğetsel Breguet/Parachrom pandül.
  - **Büyüteç Hız Seçicisi & İzole Kurma:** Enstrüman Kuşağındaki `¼× | 1× | 10×` seçici ön yüz saatini etkilemeden yalnızca mekanizma izleme hızını değiştirir. Kısa dikey sürükleme (`4–20 px`) yalnızca mandal çarkını, taç çarkını ve tıklama mandalını (`cliquet`) döndürür; dişli treni etkilenmez.
- **Sıfır Hover Titremesi & Keskin İşlenmiş Kontroller:** Ön yüz okuma sırasında fare hareketi DOM/ışık mutasyonu yapmaz (`0 px` piksel farkı, durgun anda `transform-style: flat`). Arka yüzde sıfır-blur `1px` işlenmiş metal çerçeveli **WCAG AA** (`6.66:1–15.33:1`) anahtarlar ve düz 2B dönen inline SVG güneş/ay amblemi bulunur.
- **İki Fiziksel Baskı Edisyonu:** *Gündüz* (kuzey ışığı, 340gsm pamuk kâğıt, şampanya pirinç, vermilyon vurgu, rodyum-gümüş mekanizma) ve *Gece* (2700K tezgâh lambası, gece kartonu, altın-bakır varak, siyah-rodyum + sıcak maillechort mekanizma).
- **Yalnızca 3 Fiziksel Ayar (Arka Kapakta):** **Saat biçimi** (`24 saat / AM · PM`), **Dil** (`Türkçe / English`), **Baskı** (`Gündüz / Gece`).
- **Prosedürel Ses:** Harici ses dosyası yok; okuma ve dakika geçişlerinde %100 sessizdir, yalnızca kurma tepesi ve anahtarlara dokunulduğunda Web Audio mekanik tıklamaları duyulur.

## Veri Doğrulaması (Sıfır Uydurma)
- **İngilizce:** `1.440 / 1.440` dakika, **3.091** doğrulanmış gerçek kitap alıntısı (`0` ihlal).
- **Türkçe:** `1.440 / 1.440` dakika, **1.450** doğrulanmış alıntı (`0` ihlal; Vikikaynak özgün Türk klasikleri + doğrulanmış dünya klasiklerinin edebi Türkçe çevirileri).

## Komutlar
```bash
npm install
npm run dev          # Geliştirme sunucusu
npm run test:caliber # 14 matematiksel Cal. 1440 kinetik ve köprü birim testi
npm test             # Kalibre (14) + Veri kalite (EN+TR 0 ihlal) + doğrulama + TypeScript
npm run test:ui      # 22 testlik headless Chromium WebGL/3D/hover/WCAG/kinetik doğrulama paketi
npm run build        # Üretim derlemesi (dist/)
npm run preview      # Üretim önizlemesi (http://127.0.0.1:4173/)
```

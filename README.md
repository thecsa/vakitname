# Author Clock — VAKİTNAME (Cal. 1440)

Günün her dakikasını (`00:00`–`23:59`, 1.440 dakika) gerçek kitap alıntılarıyla gösteren, **Three.js + 180° Reverso kronometresi × Vandercook letterpress tipografisi** hibritinde tasarlanmış çevrimdışı edebiyat saati.

## Tasarım & Mekanik (v4.0.0)
- **Anıtsal Ortalı Ölçek:** Masaüstü, tablet ve telefonda tam ortalı, tüm sayfayı kaplamadan ekran alanının yarısından büyük (**%51.7–%59.2**: `1440×900` → `1066×720` [%59.2], `1024×768` → %57.7, `390×844` → %58.3, `320×720` → %58.6, `1920×1080` → %51.7).
- **Gerçek İsviçre Manivela Eşapmanı ve 4 Köprülü Cal. 1440 (`720×300`, `2.40:1` kırpılmadan):**
  - Parametrik dişli merkezi geometrisi (`err ≤ 4.26e-14 px`), taç çark alt teğeti `y = 150.0` kurma ekseninde.
  - **4 gerçek pahlı köprü** (8/8 yatak destekli): Tulumba & Kurma Köprüsü, ince S-kavisli Dişli Tren Köprüsü, bağımsız **`pont d'ancre` Palet Köprüsü** ve Fleurisanne işlemeli **Glashütte kuğu boyunlu Balans Köprüsü** (+ Incabloc lir yayı).
  - **15 kulüp dişli kaçış çarkı**, **12° dirsekli İsviçre manivela palet çatalı** (yakut giriş/çıkış taşları, darbe kıvılcımı, `0.80 px` güvenlik mili açıklığı), **2.5 Hz (18.000 vph)** 4-fazlı kinetik (`+12.000°`/vuruş, Faz D kilit hızı `0`), nefes alan Breguet zembereği.
  - **İzole Kurma Mekanizması:** Kısa dikey sürükleme (`4–20 px`) yalnızca tulumba üstündeki güneş fırçalı mandal çarkını, taç çarkını ve esneyen tıkırdak (`cliquet`) yayını döndürür; dişli treni etkilenmez.
- **Sıfır-Blur Enstrüman Kuşağı (`Kartuş Kuşağı`):** Arka yüzde solda oymalı `VAKİTNAME · CAL. 1440` imzası, sağda iki mavi vidalı Grand Feu emaye canlı saat penceresi.
- **İki Fiziksel Baskı Edisyonu:** *Gündüz* (kuzey ışığı, 340gsm pamuk kâğıt, şampanya pirinç, vermilyon vurgu, rodyum-gümüş mekanizma) ve *Gece* (2700K tezgâh lambası, gece kartonu, altın-bakır varak, siyah-rodyum + sıcak maillechort mekanizma).
- **Ön Okuma Yüzü Mutlak Saflığı:** `container-type: size` ile dinamik ortalı tek optik okuma sütunu (`0 px` sol eksen sapması), `IBM Plex Mono` sessiz saat, `Newsreader` variable serif alıntı, asılı açılış tırnakları, gölgesiz vurgu, alt dudakta çeyrek işaretli 60-çentikli kılcal saniye rayı ve 2.5 Hz vuruşa senkron 6mm safir balans parıltısı.
- **Yalnızca 3 Fiziksel Ayar (Arka Kapakta):** **Saat biçimi** (`24 saat / AM · PM`), **Dil** (`Türkçe / English`), **Baskı** (`Gündüz / Gece`).
- **Prosedürel Ses:** Harici ses dosyası yok; okuma ve dakika geçişlerinde %100 sessizdir, yalnızca kurma tepesi ve anahtarlara dokunulduğunda Web Audio mekanik tıklamaları duyulur.

## Veri Doğrulaması (Sıfır Uydurma)
- **İngilizce:** `1.440 / 1.440` dakika, **3.091** doğrulanmış gerçek kitap alıntısı (`0` ihlal).
- **Türkçe:** `1.440 / 1.440` dakika, **1.450** doğrulanmış alıntı (`0` ihlal; Vikikaynak özgün Türk klasikleri + doğrulanmış dünya klasiklerinin edebi Türkçe çevirileri).

## Komutlar
```bash
npm install
npm run dev          # Geliştirme sunucusu
npm run test:caliber # 11 matematiksel Cal. 1440 kinetik ve köprü birim testi
npm test             # Kalibre (11) + Veri kalite (EN+TR 0 ihlal) + doğrulama + TypeScript
npm run test:ui      # 18 testlik headless Chromium WebGL/3D/ölçek/kinetik doğrulama paketi
npm run build        # Üretim derlemesi (dist/)
npm run preview      # Üretim önizlemesi (http://127.0.0.1:4173/)
```

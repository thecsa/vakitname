# Author Clock — VAKİTNAME (Cal. 1440)

Günün her dakikasını (`00:00`–`23:59`, 1.440 dakika) gerçek kitap alıntılarıyla gösteren, **Three.js + 180° Reverso kronometresi × Vandercook letterpress tipografisi** hibritinde tasarlanmış çevrimdışı edebiyat saati.

## Tasarım & Mekanik (v3.0.0)
- **İki Fiziksel Baskı Edisyonu:**
  - *Sabah Baskısı / Kuzey Işığı:* 340gsm pamuk rag kâğıt, saten şampanya pirinç kasa, karbon siyahı mürekkep ve **rubrication vermilyon** zaman vurgusu.
  - *Gece Baskısı / Saatçi Lambası:* 2700K sıcak tungsten tezgâh lambası altında gece pamuk kartonu, karartılmış gunmetal-titanyum & eskitilmiş bronz kasa, **altın-bakır varak** zaman vurgusu ve hafif Super-LumiNova saniye işaretleri.
- **Ön Okuma Yüzü Mutlak Saflığı:** Sessiz `IBM Plex Mono` zaman damgası (yanıp sönen iki nokta yok), `Newsreader` variable serif alıntı, alt kolofonda yalnızca kitap adı ve yazar, alt dudakta 60-çentikli kılcal saniye rayı ve sağ dış pahta 6mm füme-safir balans parıltısı.
- **Vandercook Pirinç Baskı Merdanesi:** Her dakika başında sıfır `filter: blur()` kullanan, `clip-path` perdesiyle piksel kilitli saten-pirinç baskı merdanesi yeni alıntıyı kâğıda basar.
- **180° Reverso Arka Sergi Kapağı:** Tek fiziksel kontrol olan tırtıllı pirinç kurma tepesine (masaüstünde `3 o'clock`, mobilde `6 o'clock`) tıklayınca veya sürükleyince (`drag-to-scrub`) kasa 3D'de 180° döner:
  - Üst yarıda canlı **Cal. 1440** mekanizması (Côtes de Genève köprüleri, 4 kenetli involüt dişli çark, 2.5 Hz balans çarkı ve spiral zemberek, yakut yataklar, canlı koyu emaye zaman penceresi).
  - Alt yarıda yalnızca 3 fiziksel mekanik kontrol: **Saat biçimi** (Dieter Rams noktalı pirinç sürgü: `24 saat / AM · PM`), **Alıntı dili** (180° dönen pirinç tambur: `Türkçe / English`), **Baskı** (kubbeli astronomik güneş/hilal diski: `Sabah / Gece`).
- **Prosedürel Ses:** Harici ses dosyası yok; okuma ve dakika geçişlerinde %100 sessizdir, yalnızca kurma tepesi ve anahtarlara dokunulduğunda Web Audio mekanik tıklamaları duyulur.

## Veri Doğrulaması (Sıfır Uydurma)
- **İngilizce:** `1.440 / 1.440` dakika, **3.091** doğrulanmış gerçek kitap alıntısı (`0` ihlal).
- **Türkçe:** `1.440 / 1.440` dakika, **1.450** doğrulanmış alıntı (`0` ihlal; Vikikaynak özgün Türk klasikleri + doğrulanmış dünya klasiklerinin edebi Türkçe çevirileri).

## Komutlar
```bash
npm install
npm run dev        # Geliştirme sunucusu
npm test           # Veri kalite (EN+TR 0 ihlal) + doğrulama + TypeScript
npm run test:ui    # 14 testlik headless Chromium WebGL/3D doğrulama paketi
npm run build      # Üretim derlemesi (dist/)
npm run preview    # Üretim önizlemesi (http://127.0.0.1:4173/)
```

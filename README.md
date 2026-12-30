# Author Clock

Günün her dakikasını (`00:00`–`23:59`, 1.440 dakika) gerçek kitap alıntılarıyla gösteren, çevrimdışı çalışan ahşap çerçeveli e-ink edebiyat saati.

## Özellikler
- Bilgisayar saatini gerçek zamanlı takip eder; her dakika başında yumuşak e-ink geçişiyle yenilenir.
- Tam 1.440 dakika İngilizce (3.379 doğrulanmış alıntı) ve 1.440 dakika Türkçe (1.450 doğrulanmış alıntı: özgün Vikikaynak Türk klasikleri + edebi dünya klasikleri çevirileri).
- Ekran tamamen pasif ve dokunulmazdır; yalnızca sağdaki pirinç düğmeye tıklanınca açılan minik panelden **24s / AM-PM**, **TR / EN** ve **Açık / Koyu** ayarları yapılır.
- Geniş ekranda yatay masa saati, dar/dikey mobil ekranda dikey çerçeve görünümüne otomatik uyarlanır.
- PWA (`manifest.webmanifest` + `sw.js`) ve sunucusuz statik JSON verisi (`public/data/quotes-tr.json`, `public/data/quotes-en.json`) sayesinde tamamen çevrimdışı çalışır ve ileride Tauri masaüstü ya da Android/iOS widget projeleriyle aynı veriyi paylaşmaya hazırdır.

## Çalıştırma
```bash
npm install
npm run dev      # Geliştirme sunucusu
npm run build    # Üretim derlemesi (dist/)
npm run preview  # Üretim önizlemesi
npm run verify:data  # 1.440/1.440 EN + TR veri doğrulama
```

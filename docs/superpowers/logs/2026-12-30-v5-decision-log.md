# Vakitname v5.0.0 — Karar, Hata ve İterasyon Günlüğü

Bu günlük, Cumhur'un isteğiyle v5.0.0 geliştirme sürecindeki her önemli adımı, tasarım kararını, bulunan kök nedenleri, kırmızıdan yeşile dönen testleri ve görsel inceleme bulgularını kronolojik olarak kaydeder.

---

## Kayıt #01 — 2026-12-30 18:34 · Ön İnceleme, Kök Nedenler ve Mimari Seçim

### Referans İncelemesi
- **Rolex Yacht-Master II Cal. 4161 parça fotoğrafı:** Parlak rodyum perlaj zemin, keskin 45° pahlı açık köprüler, çarkları ve çelik pinyonları gizlemek yerine çerçeveleyen ince köprü kolları, 18k altın şatonlu fuşya-yakut yataklar, ince 4/5 kollu sarı çarklar, güneş ışını desenli tulumba, mavi pandüllü ve iç ağırlıklı balans, zarif oyulmuş İsviçre maşası ve iki ayaklı açık balans köprüsü.
- **YouTube animasyonu (`JAuRonHZiR8`, 83 s, "Mechanical Watch Animation"):** Mekanik saatin 5 temel halkası (zemberek/enerji → dişli treni → kaçış çarkı/maşa/eşapman → balans/pandül → zaman göstergesi) incelendi; her dişlinin bir sonraki pinyona doğrudan güç aktardığı ve maşanın kaçış çarkını her yarım salınımda tutup bıraktığı doğrulandı.

### Mevcut v4.0.0 (`7b22b6c`) Denetiminde Bulunan Kök Nedenler
1. **90° balans-eşapman faz kayması (`src/caliber.ts`):** `balanceAngleRad = Math.sin(safeNow * omega - Math.PI / 2) * balAmpRad` ifadesi `bp = 0` (`A_LIFT`) anında balansı sıfır geçişi yerine `-225°` ölü uç noktasına koyuyordu.
2. **Sahte 0.14× çift merdane (`src/movement.ts`):** Güvenlik merdanesi ve yakut darbe pimi `balanceAngleRad * 0.14` ile döndürüldüğünden balansla gerçek `1:1` bağlantı yoktu.
3. **Maşa taşı yerleşimi ve şekli (`src/movement.ts`):** Maşa kalın düz çubuk gibi çizilmişti; yakut taşlar `ESCAPE_OUTER_R = 38.0` kilitleme dairesi yerine dirsek içine gömülmüştü; durdurma pimleri (`banking pins`) ve güvenlik merdanesi çentiği (`passing hollow`) yoktu.
4. **Sihirli meshing faz sayıları (`src/caliber.ts`):** `computeMeshPhases()` temas açısına (`atan2`) göre değil elle girilen sabitlerle (`0.14`, `+0.08`, `-0.06`, `* 0.45`) kuruluyordu.
5. **Kapalı köprü geometrisi (`src/caliber.ts`):** `trainBridge` çelik pinyonların ve çark temas noktalarının üzerini örtüyordu; `balanceCock` boynu maşa çatalı ile darbe pimi bölgesini kapatıyordu.
6. **Fare hover'da alıntı metni titremesi (`src/reverso.ts`, `src/styles.css`, `src/scene.ts`):** `pointermove` her pikselde `#app` üzerinde `--ptr-x`/`--ptr-y` güncelleyerek `.paper-sheen`/`.chassis-rim` katmanlarını yeniden boyuyordu; rAF döngüsü durgun anda bile CSS değişkeni yazıyordu; `.monolith-card` sürekli `preserve-3d` ve `.face` sürekli `backface-visibility: hidden` kalıyordu; Three.js arka planda gizli gereksiz dişlilerle sürekli çizim yapıyordu.
7. **Soluk ve flu arka yüz ayar butonları (`src/styles.css`):** `.drum-window`/`.drum-cylinder` üzerindeki kalıcı `perspective: 360px` + `preserve-3d` metni yumuşatıyordu; düşük opaklıklı (%8–11) yuvalar, silik kenarlıklar, CSS gradyan güneş/ay diski ve `opacity: 0.42` pasif metin düşük kontrast üretiyordu.
8. **Vandercook silindir durgun yükleme bug'ı (`01_desktop_front_light.png`):** `renderNow(true)` aynı dakika veya sabit `manualTimeOverride` durumunda koruma içermiyordu.

### Alınan Tasarım Kararları
- **K1 — Gerçek saat oranları & vuruş fiziği:** Cumhur'un onayıyla %100 gerçek tam sayı diş oranları (`72/12 · 64/8 · 60/8 · 70/7 · 15`) ve 18.000 vph (2.5 Hz) gerçek zamanlı eşapman korundu; inceleme için Enstrüman Kuşağına sade, sıfır-blur `¼× / 1× / 10×` büyüteç hız seçicisi eklenecek (ön yüz saatini etkilemez).
- **K2 — Mimari yaklaşım (`Y1`):** `Y2` (tam 3B Three.js: mikro diş ve 0.80 px açıklıkta AA yumuşaması + GPU maliyeti) ve `Y3` (canlı SVG: perlaj/gölge DOM yükü) elendi; Cumhur'un onayıyla yüksek-DPI 2.5B katmanlı horoloji motoru + durgun anda düz (`flat`) keskin DOM kontrolleri (`Y1`) seçildi.
- **K3 — 5 açık köprü:** Rolex Cal. 4161 ruhunda iki ayaklı açık balans köprüsü dahil 5 köprü (`barrelBridge`, `trainBridge`, `escapeCock`, `palletBridge`, `balanceBridge`) ile `8/8` yatak korunurken tüm pinyon temasları, maşa taşları ve çatal-pim bağlantısı açıkta bırakılacak.
- **K4 — Sınır ve kapı:** Önce tasarım dokümanı yazıldı ve bağımsız builder kontrolünden geçecek; Cumhur onaylamadan hiçbir ürün kodu değiştirilmeyecek.

### Sıradaki Adım
- Tasarım dokümanını repo içinde commit etmek, taze alt ajan ile builder check çalıştırmak, minor soruları kapatıp Cumhur'un onayına sunmak.

---

## Kayıt #02 — 2026-12-30 18:39 · Builder Check Bulguları ve Teknik Netleştirmeler

Taze araştırma alt ajanı (`21e7effa-90af-41f0-935f-9cbb403c78f3`) v5.0.0 tasarım dokümanını `src/caliber.ts` ve `src/movement.ts` ile karşılaştırarak **4 kritik horolojik belirsizlik** yakaladı ve tamamı fiziksel/saatçilik temelli olarak dokümanda kapatıldı:

1. **`A_LIFT` süresi, balans genliği ve Sinüs Teoremi uyumu (Kritik):** `250°` genlikte `22 ms` kaldırma penceresi `±42.98°` açı üretip yakut darbe pimini `±5.5°` çatal boynuzunun dışına taşırıyordu. Çözüm (*designer call*): `balAmpDeg = 250°` üzerinde fiziksel olarak birebir `|balanceAngleRad| <= 26°` penceresi (`halfLiftMs = (200/π)*asin(26/250) ≈ 6.6345 ms`, toplam `A_LIFT ≈ 13.269 ms`), `shiftedMs = simMs + halfLiftMs` faz tanımı, `A_LIFT` ilk `%20`'de otantik `-0.5°` kilit açma geri tepmesi ve `balanceAngleRad` ile ters işaretli `palletAngleRad` bağlaması. `simMs = 100` ve `300` (`±250°` dönüş noktaları) kesin olarak `D_LOCK` ve `escapeVel = 0`.
2. **Eş eksenli `ratchet` ↔ `barrel` zemberek görünürlüğü (Yüksek):** Katı `ratchet` diski (`r = 52.3`) zemberek yayını (`r = 14..59`) kapatıyordu. Çözüm (*designer call*): `ratchet` çarkı **5 kollu iskeletli güneş ışını çelik** olarak açıldı ve `barrelBridge` içine dairesel izleme penceresi tanımlandı; hem çelik çark hem mavi zemberek sargısı aynı anda görünüyor.
3. **`balanceBridge` görünürlüğü ve serbest yaylı Microstella tutarlılığı (Yüksek):** Gerçek Rolex Cal. 4161 serbest yaylı Microstella balansında mikrometre regülatör kolları olmaz (horolojik çelişki), ayrıca geniş köprü `r = 0..17` çift merdane bölgesini örterdi. Çözüm (*designer call*): regülatör kolları çıkarıldı, köprü dikey iki ayaklı, `~14 px` ince belli ve `r = 6.2 px` kompakt taş yuvalı olarak tasarlandı; `x > BALANCE_CENTER.x + 7.4 px` bölgesi (çentikli emniyet merdanesi `10.67`, koruma pimi `+11.47`, `1:1` yakut darbe pimi `16.42` ve çatal boynuzları) `%100` açık kalıyor.
4. **Bileşik çark+pinyon milleri için `computeMeshPhases()` (Orta):** Tek skaler faz aynı mil üzerindeki çark dişi ve farklı diş sayılı pinyon oyuğunu aynı anda temas açısına kilitleyemezdi. Çözüm (*designer call*): dönüş tipi `{ wheelPhase, pinionPhase }` olarak ikiye ayrıldı; `barrel` `θ_bc` açısına sabitlendi ve her eşleşen çift analitik `diş ucu → oyuk merkezi` sıfır hata kuralına bağlandı.

### Sıradaki Adım
- Güncellenmiş tasarım dokümanını commit etmek ve Cumhur'un onayına sunmak (kodlama için HARD-GATE devam ediyor).

---

## Kayıt #03 — 2026-12-30 18:49 · Task 1 Tamamlandı (Kalibre Kinematiği, Temas Açısı & 5 Açık Köprü)

- **Branch & Commitler:** `feat/v5-swiss-caliber` — `1e7a17c` (uygulama planı), `8b09611` (Task 1 çekirdek), `68f2865` (inceleme düzeltmeleri).
- **RED → GREEN:** `scripts/test_caliber_kinematics.mjs` `K01`–`K14` önce çalıştırılarak eksik export'lardan kırmızı alındı; uygulama ve inceleme düzeltmeleri sonrası **`14/14 GREEN`**, `npx tsc --noEmit` **`0` hata**.
- **Bağımsız inceleme (`43ca6cbf`) yakalamaları:** İlk geçişte `palletBridge` üst ayağının çıkış yakut taşını `±5.5°` salınım boyunca örttüğü, `K12` / `verifyCaliberGeometry()` driven-valley formülünde `- π/Z` yerine `+ π/Z` olması gerektiği, `trainBridge` üçüncü çark vidasının altın şatonla çakıştığı (`0.30 px` boşluk) ve `evaluateCaliberState()`'te `NaN`/`Infinity` koruması eksik olduğu tespit edildi. Hepsi `68f2865`'te düzeltildi ve yeni testlerle kilitlendi (`clearOfBridge=true`, `all screws clear of chatons`, `maxPhaseErr=5.684e-14`, `contErr=8.29e-7°`).
- **Task 2'ye devredilen not:** `barrelBridge.jewels[0]` dairesel `mainspringAperture (r = 44)` içinde durduğundan `src/movement.ts`'de bu taş eş eksenli tulumba/ratchet göbeğine oturtulmuş olarak çizilecek.

### Sıradaki Adım
- Task 2: `src/movement.ts` Rolex Cal. 4161 esintili 6.5+ katmanlı yüksek-DPI İsviçre mekanizma çizicisini baştan yazmak.

---

## Kayıt #04 — 2026-12-30 18:53 · Task 2 Tamamlandı (Rolex Cal. 4161 Esintili Mekanizma Çizicisi)

- **Branch & Commitler:** `609b4e5` (yeni `src/movement.ts`), `32a523e` (inceleme düzeltmeleri).
- **Yapılanlar:** Sürekli kadans saati (`0.25× / 1× / 10×`, sıfır açı sıçraması), yüksek kontrastlı rodyum/antrasit perlaj ana plaka, sabit durdurma pimleri (`banking pins`), diş-0 simetrik dişli ve pinyon çizimi, 5 kollu iskeletli güneş ışını çelik `ratchet` ve `barrelBridge` dairesel zemberek penceresi, `1:1` dönen çentikli emniyet merdanesi + D-kesitli yakut darbe pimi + serbest yaylı 4 kollu Microstella balans + mavi Parachrom pandül, 5 açık pahlı köprü (`barrelBridge`, `trainBridge`, `escapeCock`, `palletBridge`, `balanceBridge` — regülatör kolsuz Paraflex yay).
- **Bağımsız inceleme (`1bc09161`) yakalamaları:** `SPEC: PASS`, `QUALITY: FAIL` — `drawPalletStone()` yönü `180°` ters (`stone - escRest`) olduğu için eğimli darbe yüzü dışarı bakıyordu; `32a523e`'de içeri (`escRest - stone`) çevrildi. Ayrıca `getBeatPhase()` saat kaynağı `this.simTimeMs`'e eşitlendi, `setPointer()`'a `Number.isFinite` koruması eklendi, `balanceBridge` şatonu `7.4 px` yapıldı ve `drawPinion()` Bézier ucu tam `pOuterR` noktasına oturtuldu.
- **Doğrulama:** `npm run build` (`0` hata, `1.02 s`), `node scripts/test_caliber_kinematics.mjs` (`14/14 GREEN`).
- **Task 5 görsel incelemeye taşınan not:** `caliber.ts`'de `escape.wheelPhase` `D_LOCK` anında dişlerin taşlara yaslanma açısı ve `bankingPinUpper`/`Lower` pimlerinin çatal gövdesi kenarına tam teğet ofseti Task 5 yakın çekim (`crop_escapement`) turunda görsel olarak denetlenip gerekirse mükemmelleştirilecek.

### Sıradaki Adım
- Task 3: Ön yüz fare hover titremesini sıfırlama, durgun WebGL optimizasyonu, gereksiz gizli 3B dişlilerin temizlenmesi, Vandercook silindir koruması ve `T19` / `T21` RED→GREEN E2E testleri.

---

## Kayıt #05 — 2026-12-30 19:12 · Task 3 Tamamlandı (Sıfır Hover Titremesi, Idle WebGL & Vandercook Koruması)

- **Branch & Commitler:** `ae6374e` (ana uygulama), `5dbe565` (inceleme düzeltmeleri).
- **RED → GREEN:** İlk `T19_FRONT_HOVER_ZERO_JITTER` koşusunda koyu temada tam **`39.208` piksel hover bozulması** ve her iki temada `transformStyle: "preserve-3d"` / `backfaceVisibility: "hidden"` kırmızı yandı. Düzeltme sonrası **her iki temada `changedPx=0`, `transformStyle="flat"`, `backfaceVisibility="visible"`, `dx=dy=dw=dh=0`** ile `20/20 GREEN`.
- **Bonus bug yakalamaları:**
  1. `src/reverso.ts`: `nowMs - this.animStartMs` rAF başlangıç zamanı yüzünden negatife düşüp `crownPull = -1.192` üretebiliyordu; `Math.max(0, ...)` ile kapatıldı.
  2. Bağımsız inceleme (`bfc078c6`): `SPEC: PASS`, `QUALITY: FAIL` — `settleFront()`/`settleBack()` son `0°/180°` açısını WebGL'e itmediği için düşük FPS/`reduced-motion` altında WebGL son kareyi kaçırabiliyordu; `5dbe565`'te düzeltildi. Ayrıca `T21` testi gerçek `probeMinuteRender(true)` çağrısıyla `renderNow(true, false)` korumasını doğrudan sınayacak şekilde güçlendirildi.
- **Sürüm & Temizlik:** `src/scene.ts`'ten 249 satırlık ölü gizli WebGL dişli treni silindi, `package.json` `5.0.0`, `public/sw.js` `vakitname-v5` oldu.

### Sıradaki Adım
- Task 4: Arka yüz ayar butonlarını jilet gibi keskin işlenmiş enstrüman anahtarlarına çevirmek, SVG güneş/ay amblemi, Enstrüman Kuşağına `¼× / 1× / 10×` büyüteç hız seçicisi eklemek ve `T20` / `T22` RED→GREEN testlerini doğrulamak.

---

## Kayıt #06 — 2026-12-30 19:26 · Task 4 Tamamlandı (Keskin Kontroller, SVG Amblem & Büyüteç Kadans)

- **Branch & Commit:** `6e0e806` (`feat(backplate): razor-sharp WCAG-AA machined console, SVG emblem & loupe cadence`).
- **RED → GREEN:** İlk koşuda `T20` (`bad3d: ["SPAN.drum-window","SPAN.drum-cylinder"]`, `borderWidth: 0`, `hasEmblem: false`, Light `themeNight` `2.13:1`, Dark `themeDay` `2.94:1`, Dark `langActive` `1.3:1`) ve `T22` (`.loupe-btn` yok) kırmızı yandı. Düzeltme sonrası **`22/22 GREEN, 0 RED`**!
- **Ölçülen sonuçlar:**
  - `bad3d: []`, `badBlur: []`, tüm 4 enstrüman çerçevesi `1px solid`, `hasEmblem: true` (`20` SVG vektör primitif).
  - WCAG AA kontrastları: Light `6.66:1–10.08:1`, Dark `8.14:1–15.33:1` (hepsi `>= 4.5:1`, `opacity: 1`).
  - `320px` Enstrüman Kuşağı: `calToLoupe: 34.2px`, `loupeToEnamel: 34.2px`, sıfır çakışma, tek satır.
  - `T22` canlı kadans: `0.25×` → `0.159 rad`, `1×` → `0.419 rad`, `10×` → `4.189 rad` (ön/arka saat sabit `14:30`).
- **Derleme & veri:** `npm run build` (`0` hata), `npm test` (`14/14` kalibre, EN `3.091` & TR `1.450` sıfır ihlal).

### Sıradaki Adım
- Task 5: Yüksek-DPI yakın çekim kırpımlarıyla (`escapement`, `train/barrel`, `controls`) acımasız görsel inceleme turu, bulunan kusurları giderme ve tüm branch için son bağımsız inceleme + `main`'e birleştirme.

---

## Kayıt #07 — 2026-12-30 19:29 · Görsel İnceleme İterasyon #1 (Yüksek-DPI Lup Denetimi)

`shots_v5/` altında `crop_escapement_{light,dark}.png`, `crop_train_barrel_{light,dark}.png` ve `crop_controls_{light,dark}.png` (`2×` lup kırpımları) incelendi.

- **Kusursuz bulunanlar:**
  - `crop_controls_{light,dark}.png`: Müze kalitesi! SVG güneş/ay amblemi, `24 saat` turuncu nokta, `1px` işlenmiş metal çerçeveler, `¼× | 1× | 10×` büyüteç kuşağı, mavi vidalı Grand Feu emaye saat penceresi jilet gibi keskin.
  - `01_desktop_front_light.png`: Vandercook silindir hayaleti tamamen yok; sıfır gölge, tertemiz optik sütun.
  - `palletBridge`: Her iki yakut taş (`entry` & `exit`) ve eğimli darbe yüzeyleri köprünün dışında ve doğru şekilde kaçış çarkına dönük.
  - `balanceBridge`: Sağ taraf (`1:1` çentikli merdane, koruma pimi, yakut darbe pimi, çatal boynuzları) tamamen açık ve okunur.
  - `ratchet` + zemberek: 5 kollu iskeletli güneş ışını çelik çarkın altından mavi zemberek sargısı harika görünüyor.

- **Düzeltilecek 6 gerçek horolojik kusur (İterasyon #1):**
  1. **Pandül (`hairspring`) kırık V-köşesi:** Dış Breguet/Parachrom kıvrımı iç spirallerin üstünden sert bir düz çizgiyle keserek pirinç pime (`stud`) dönüyor; yumuşak teğetsel S-eğrisiyle (`quadratic/bezier`) pürüzsüz çıkışa dönüştürülecek.
  2. **Durdurma pimleri (`banking pins`) konumu:** `bankingPinUpper`/`Lower` çatal boynuzunun sağında boşlukta duruyor; `caliber.ts`'te çatal gövdesi yarı genişliği + pim yarıçapı ofsetiyle tam `±5.5°` temas kenarına oturtulacak.
  3. **Kaçış çarkı kulüp diş profili & `D_LOCK` temas açısı:** Kulüp dişler biraz sivri/ince görünüyor; gerçek İsviçre kulüp diş oranında hafifçe genişletilmiş topuk + net eğimli darbe yüzeyi yapılacak ve `escape.wheelPhase` `D_LOCK` anında diş ucunun yakut kilitleme yüzüne yaslanacağı şekilde kalibre edilecek.
  4. **Pinyon görünürlüğü & Z-düzlemi derinliği:** `center` 12-yaprak çelik pinyonunun `barrel` dişleriyle teması `trainBridge` burnu altında biraz saklı; `barrel` ↔ `center` arasında net Z-düzlemi gölge ayrımı ve `center` / `third` / `fourth` pinyonlarının köprü burnundan net okunabilmesi için köprü uçları zarifçe yuvarlanıp gölgeler güçlendirilecek.
  5. **`balanceBridge` ve `escapeCock` üst/alt uç kırpılması:** `720×300` penceresinin en üst/alt kenarına sıfır yaslandıkları için vidaların kenarı çok hafif kesiliyor; ayak uçları `~10 px` içeri çekilerek tüm pahlı köprü uçları ve vidalar safir cam içinde tam gösterilecek.
  6. **Tıklama mandalı (`cliquet`) ve çatal boynuzu netliği:** `cliquet` burnu ratchet diş oyuğuna daha net oturacak, çatal boynuzlarına ise ince ayna-çelik vurgu çizgisi eklenecek.

### Sıradaki Adım
- `v5-implementer` ile 6 kusuru `src/caliber.ts` + `src/movement.ts` içinde gidermek, tüm testleri yeniden yeşile geçirmek ve İterasyon #2 kırpımlarını incelemek.

---

## Kayıt #08 — 2026-12-30 19:39 · Görsel İterasyon #1 Düzeltmesi (`c02eeb9`) ve İterasyon #2 Lup Onayı

- **Commit:** `c02eeb9` (`polish(horology): smooth overcoil, real banking contact, club teeth & inset bridge feet`).
- **Uygulanan 6 düzeltme:**
  1. `hairspring` dış terminali `rMax = 40.92`'den teğetsel kübik Bézier ile `rStud = 47.92`'ye bağlandı (`monoOk = true`, nefes alma aralığında iç sargıları asla kesmiyor).
  2. `bankingPinUpper`/`Lower` `rBank = 22.0` (`x = 224.87`) konumuna taşındı; `±5.5°` uçta çatal gövdesine tam temas ediyor (`kissErr = 4.44e-15`, `pinsClear = true`).
  3. 15 kulüp dişin topuk/uç profili genişletildi (`~3.24°` eğimli darbe düzlüğü) ve `escape.wheelPhase = (PHI_EP_DEG + 6) * DEG2RAD` ile aktif kilitli yakut taş tam diş ucuna yaslandı (`lockToothErr = 0.161°`, `K12 = 5.684e-14`).
  4. `trainBridge` sağ burnu daraltıldı (`center` 12-yaprak çelik pinyonun `barrel` dişleriyle teması açıkta!), Z-düzlemi gölgeleri ve dişli kolu iç pah parıltıları güçlendirildi.
  5. `balanceBridge` ve `escapeCock` ayakları safir cam sınırları içinde tam ve kırpılmadan doğrulandı (`edgeMargin = 3.85 px`).
  6. Tıklama mandalı (`cliquet`) tam saat 12 `48T` diş oyuğuna oturtuldu, mavi yay `barrelBridge` içine alındı ve çatal boynuzlarına içbükey çelik parıltı eklendi.
- **İterasyon #2 lup incelemesi (`crop_escapement_v2_{light,dark}.png`, `crop_train_barrel_v2_{light,dark}.png`):** 6 kusurun tamamı tertemiz kapandı! Pandül pürüzsüz, durdurma pimleri gerçek temas konumunda, kulüp dişler güçlü ve yakut taşlarla öpüşüyor, `center` 12-yaprak çelik pinyonu `barrel` dişleri arasında pırıl pırıl görünüyor, `cliquet` ve mavi yay köprü içinde nizami duruyor.
- **Kalibre testi:** `14/14 GREEN`, `npm run build`: `0` hata (`1.05 s`).

### Sıradaki Adım
- `task-194` tam `22/22` Chromium E2E sonucu, tüm branch için son bağımsız `v5-reviewer` denetimi, karar günlüğü commit, `main`'e birleştirme ve Avenox kasa senkronizasyonu.

---

## Kayıt #09 — 2026-12-30 19:47 · Son Bağımsız İnceleme, Hijyen Kapanışı ve Tam Yeşil Doğrulama

- **Son bağımsız tüm-branch incelemesi (`7c518e16`):** **`SPEC: PASS`**, **`QUALITY: PASS`**, **0 Kritik**, **0 Önemli** bulgu!
- **Uygulanan son küçük hijyen düzeltmeleri:**
  1. `src/caliber.ts`: `applyCrownWind()` içine `Number.isFinite(deltaCrownRad)` koruması eklendi.
  2. `src/reverso.ts`: `endDrag()` scrub-bırakma dalında `aria-expanded`, `aria-hidden` ve `switches-bloom` eşzamanlı güncellendi.
  3. `src/styles.css`: `320px` Enstrüman Kuşağında `.loupe-cadence` `min-height: 24px` ve `.loupe-btn` `height: 18px` seviyesine yükseltildi.
  4. `scripts/test_ui_layout.mjs`: başlık `v5.0.0 — 22-Test` olarak güncellendi ve `T04` yazılım çizimli SwiftShader kare gecikmesine karşı dayanıklı kılındı.
- **Son eksiksiz doğrulama sonuçları (`feat/v5-swiss-caliber`):**
  - `npm test`: **`14/14 GREEN`** kalibre (`maxErr=4.263e-14`, `maxPhaseErr=5.684e-14`, `contErr=8.29e-7°`, `kissErr=4.44e-15`, `lockToothErr=0.161°`, `clearOfBridge=true`), EN **`3.091` (`1.440/1.440`, `0` ihlal)**, TR **`1.450` (`1.440/1.440`, `0` ihlal)**, `tsc --noEmit` **`0` hata**.
  - `npm run build`: `vakitname@5.0.0`, **`0` hata**, `1.06 s`.
  - `node scripts/test_ui_layout.mjs`: **`22/22 GREEN, 0 RED`** (`T04` `frames=5 mid=true opening(27.5°)->180.0°`, `T19` Light & Dark `changedPx=0`, `T20` Light `6.66:1–10.08:1` & Dark `8.14:1–15.33:1` & `bad3d=[]` & `rail320` tek satır `34.2px`, `T21` Vandercook durgunluk temiz, `T22` `0.25×: 0.159`, `1×: 0.419`, `10×: 4.189`).
- **Branch birleştirme:** `feat/v5-swiss-caliber` temiz şekilde `main` dalına alınıyor; tüm arka plan önizleme sunucuları kapatıldı.

---

## Kayıt #10 — 2026-12-30 20:42 · Proje Adı Değişikliği: Vakitname

- Cumhur'un kararıyla uygulamanın adı tamamen **Vakitname** (`vakitname`) olarak güncellendi.
- Proje klasörü `/home/thecsa/Projeler/vakitname` konumuna taşındı; `index.html`, `public/manifest.webmanifest`, `public/sw.js` (`vakitname-v5`), `package.json` / `package-lock.json` (`vakitname`), `src/types.ts` / `src/main.ts` (`window.__vakitname`, `vakitname-settings-v1`), `scripts/*.py` ve `scripts/test_ui_layout.mjs`, `README.md`, tasarım/plan dosya adları ve içerikleri güncellendi.
- Repo taramasında kalan `author clock` / `author-clock` / `authorClock` eşleşmesi sıfırlandı; `npm test`, `npm run build` ve `22/22` E2E testleriyle doğrulandı.

# Tasarım Yönleri

> **Güncel durum (2026-12-25): Ritim.** Ürün sahibinin isteğiyle arayüz baştan yapıldı (ADR-055); günlük çubuk fikri aşağıdaki Metronom yönünden gelir, palet ve yazı yenidir. Bu belge üç eski yönün arşividir.

> **O tarihte: Gelgit (C) seçildi** — 2026-12-04, kullanıcı kararı (ADR-019 kapandı, ADR-025). Bu belge artık karşılaştırma arşividir. Geçerli tasarım sözleşmesi [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), marka kuralları [BRAND_GUIDELINES.md](BRAND_GUIDELINES.md), açık/koyu temalı çalışan önizleme [`design/preview/`](../design/preview/) klasöründedir. Aşağıdaki renkler seçim anındaki ilk paletdir; güncel değerler token dosyasındadır.
> **Tuval:** [Tempo — Tasarım Yönleri](https://claude.ai/artifact/PrfVrv8hkXPtbhrvthDf4n) — özel, yalnızca sahibine açık.
> **Kaynak kopya:** [`design/prototypes/`](../design/prototypes/) (tuval biçimi; aşağıdaki nota bakın).

## 1. Nasıl incelenir

- Tuval üç satırdan oluşur: **A Pusula**, **B Metronom**, **C Gelgit**. Her satırda bir marka panosu ve beş ekran var: Bugün, Ortak harcama, Hedefler, Hızlı ekleme, Finansal takvim.
- Ekranlar 390×844 boyutunda (güncel iPhone mantıksal çözünürlüğü). Etkileşimlidir: alt sekmeler ve geri/kapat bağlantıları ekranlar arasında geçer, takvimlerde bir güne dokununca ayrıntı paneli değişir.
- "Analiz" sekmesi bu prototiplerde bilerek devre dışı bırakıldı; sahte bağlantı yok.
- `design/prototypes/*.dc.html` dosyaları tuvalin kaynak biçimidir. `support.js` tuvalin kendisinden gelir, bu yüzden dosyalar tarayıcıda tek başına açılmaz; sürüm geçmişi için depoda tutulur.

## 2. Ortak sentetik senaryo

Üç yön de **aynı sentetik senaryoyu** gösterir. Böylece karşılaştırma yalnızca tasarım üzerinden yapılır. Ekrandaki her ana rakam finansal motordan gelir ve [`prototype-scenario.test.ts`](../packages/financial-engine/test/prototype-scenario.test.ts) içinde doğrulanır.

| Ekran | Gösterilen | Motor işlevi |
|---|---|---|
| Bugün | Bugün harcanabilir ₺192,63 · yarından itibaren ₺383,33/gün · maaşa 19 gün | `evaluateCycle` → allowance |
| Bugün | Beklenen ₺5.200, harcanan ₺6.100 → %17 hızlı | `evaluateCycle` → pace |
| Bugün | Dönem sonu: planda +₺1.240, bu hızla −₺1.009,94 · ₺2.500'lük belirsiz alacak hariç | `evaluateCycle` → projection |
| Bugün | Yeme-içme ₺905 / ₺1.000, kalan ₺95 (uyarı) | `evaluateCycle` → categories |
| Hızlı ekleme | ₺150 yeme-içme → bugün ₺42,63 · yarından ₺375,00/gün · kategori ₺55 aşılır | `simulatePurchase` |
| Ortak harcama | Sen +₺6.284,16 · Deniz −₺1.925,83 · Ece −₺772,50 · Bora −₺3.585,83 · 6 yerine 3 transfer | `groupBalances`, `simplifyDebts` |
| Ortak harcama | Bütçe ₺18.670 / ₺20.000, kalan ₺1.330 | `groupBudgetStatus` |
| Hedefler | Acil durum fonu ayda ₺2.621,36, planda · Motosiklet ayda ₺2.378,64, 84 gün gecikme, +₺437,11/ay gerekli | `evaluateGoals` |
| Takvim | Gün sonu tahmini nakit: 3 Ara ₺14.240 → 21 Ara ₺1.240,06 · 22 Ara maaş | `buildCalendar` |

Notlar:
- Deniz, Ece ve Bora yalnızca prototipteki örnek üyelerdir; kodda hiçbir isim sabit değildir.
- Gelgit ana ekranındaki "bu hızla" eğrisinin ara günleri bu tuvalde, motorun verdiği iki uç değer arasındaki farkın (₺2.249,94) kalan 18 güne eşit dağıtılmasıyla çizilmişti. **Faz 1 devamında düzeltildi:** yeni önizleme her günü motorun `cycleSeries` çıktısından çizer (gerçek / plan / bu hızla); ara değer uydurulmaz.
- Grafiklerdeki bazı oranlar görseldir (ör. Metronom'un geçmiş gün çizgilerinin yükseklikleri). Pusula'daki 1,17 iğne oranı ve takvimlerdeki nakit seviyeleri motordan gelir.

## 3. Yönler

### A · Pusula — sakin, editoryal, güven veren

- **Fikir:** pusula ve rota. Ekranın sorusu: "Doğru yönde misin?"
- **İmza öğesi:** tempo pusulası. Geride, planda, hızlı ve risk dilimleri var; iğne harcama hızı oranını gösterir (1,17 → "Biraz hızlı").
- **Renk (açık, varsayılan):** kâğıt `#F6F3EC` zemin · mürekkep `#202D25` metin · yosun `#354E40` ana renk · limon `#D7F7AD` (yalnızca koyu bant üstünde vurgu) · aşı `#E5BB78` · kiremit `#D98E79` · ikincil metin `#5B6A60` · uyarı metni `#A4523D`.
- **Renk (koyu):** `#121A15` · `#1B2620` · `#EEF0E6` · `#A3B0A6` · `#D7F7AD` · `#E3A08D`.
- **Yazı:** Schibsted Grotesk (tek aile, 400–900).
- **Biçim:** 10–12 px köşe, ince ayırıcı çizgiler, yuvarlak "+" düğmesi.
- **Güçlü yanları:** en geniş kitleye uyar ve finans için en güven veren yöndür. Açık ve koyu temaya kolay taşınır. Tek font ailesi uygulamayı ve paket boyutunu sade tutar.
- **Zayıf yanları:** üç yönün en "beklenen" görünenidir; rakiplerden ayrışması tipografiye ve pusula bileşenine dayanır. Limon vurgu açık zeminde okunmaz, bu yüzden "yalnızca koyu yüzeyde" kuralı gerekir.
- **Uygulama:** pusula göstergesi `react-native-svg` ile çizilir. Gereken özel bileşen sayısı az.

### B · Metronom — cesur ritim, koyu zemin

- **Fikir:** metronom; ürünün adı olan tempo doğrudan görselleşir.
- **İmza öğesi:** 30 vuruşluk döngü ritmi. Her gün bir çizgidir, bugün sinyal renginde, plan çizgisi kesiklidir. Takvimde 31 günlük nakit ritim şeridi kullanılır.
- **Renk (koyu, varsayılan):** mürekkep `#111210` zemin · yüzey `#1B1C19` · kâğıt `#F3F2EC` metin · kül `#A09F97` ikincil · sinyal `#FF5B3A` (hız, eylem) · buz `#8FB8FF` (planda, olumlu).
- **Renk (açık):** `#F3F2EC` · `#E6E4DC` · `#111210` · `#5E5D57` · `#C93A1B` · `#2F5BD8`.
- **Yazı:** Archivo geniş kesit (wdth 125) rakamlar ve başlıklar için, Reddit Mono etiketler için.
- **Biçim:** 4 px köşe (kareye yakın), iri rakamlar, mono büyük harf etiketler.
- **Güçlü yanları:** en ayırt edici yöndür ve ürün adıyla birebir örtüşür. Rakamlar çok okunaklıdır. Koyu zemin OLED ekranlarda pil dostudur.
- **Zayıf yanları:**
  - Koyu öncelikli tema ve kırmızımsı sinyal rengi, bir finans uygulamasında alarm hissi verebilir.
  - Mono büyük harf etiketler uzun Türkçe kelimelerde (ör. "GERÇEKLEŞEN") yer kaplar.
  - Geniş font, büyük Dynamic Type boyutlarında taşmaya yatkındır.
- **Uygulama:**
  - React Native değişken font eksenlerini (`fontStretch`) desteklemez. Archivo'nun geniş kesitleri statik dosya olarak paketlenmelidir; Faz 2'de doğrulanacak.
  - Takvim şeridindeki gün çubukları dar (≈11 px). Erişilebilirlik için 44 px'lik "önceki gün / sonraki gün" düğmeleri eşdeğer kontrol olarak eklendi.

### C · Gelgit — yumuşak akış, düz renk alanları

- **Fikir:** gelgit ve su seviyesi; para maaşla yükselir, harcamayla çekilir. Slogan: "Ay boyu akışını gör." ("Ay" hem gök cismi hem takvim ayı.)
- **İmza öğeleri:**
  - Ana ekranda dönem sonuna kadarki nakit eğrisi: plan bir alan olarak, "bu hızla" kesikli çizgiyle.
  - Hedeflerde dolan kaplar.
  - Takvimde her günün hücresi, o günün sonundaki tahmini nakit kadar "su" ile dolu.
- **Renk (açık, varsayılan):** kum `#F2E8D8` zemin · köpük `#FBF7F0` yüzey · derin `#0E4F4C` ana alan · lagün `#2E8577` planda · kayısı `#F29B6B` eylem · kil `#A44A24` uyarı metni.
- **Renk (koyu):** `#0B2624` · `#12332F` · `#F3EEE4` · `#A9B8B3` · `#6CC3B5` · `#F5A97F`.
- **Yazı:** Nunito başlık ve rakamlar için (yuvarlak uçlu), Onest metin için.
- **Biçim:** üç köşe ölçüsü (hap, 24, 12), yüzen hap biçimli sekme çubuğu, kayısı renkli "+" düğmesi.
- **Güçlü yanları:** en sıcak ve yaklaşılabilir yöndür. Nakit akışını sezgisel gösterir; en güçlü ekranları takvim ve hedeflerdir. Finansla yeni tanışan kullanıcılara uygundur.
- **Zayıf yanları:**
  - Yumuşak dil, "ciddi finans" algısını zayıflatabilir.
  - Eğri, kap ve su dolgusu için en fazla özel SVG bileşeni bu yönde gerekir.
  - Kayısı yalnızca dolgu olarak kullanılabilir; üstündeki metin `#0B3D3B` olmalıdır (bkz. §6).
  - Yüzen sekme çubuğu içeriğin altını örttüğü için listelerde alt boşluk gerekir.

## 4. Karşılaştırma

| Ölçüt | Pusula | Metronom | Gelgit |
|---|---|---|---|
| Güven / ciddiyet | yüksek | orta | orta |
| Rakiplerden ayrışma | orta | yüksek | yüksek |
| "Tempo" fikriyle bağ | orta (pusula iğnesi) | yüksek (ritim) | orta (akış) |
| Rakam okunabilirliği | yüksek | yüksek | yüksek |
| Erişilebilirlik riski | düşük | orta (dar şerit, mono büyük harf, Dynamic Type) | düşük–orta (kayısı üstü metin kuralı) |
| Uygulama maliyeti | düşük (tek font, az özel grafik) | orta (statik geniş font, ritim bileşenleri) | yüksek (eğri, kap, su dolgusu) |
| Tema | açık ve koyu eşit | koyu öncelikli | açık öncelikli |

**O zamanki önerim:** Pusula (en düşük maliyet, en geniş güven). **Karar:** kullanıcı Gelgit'i seçti. Bu tablodaki Gelgit riskleri Faz 1 devamında şöyle karşılandı: kayısı üstü metin kuralı token denetimine bağlandı; yüzen sekme çubuğu için ortak kaydırma alt boşluğu tanımlandı; eğri, kap ve su dolgusu bileşenleri DESIGN_SYSTEM §9'da sözleşmeye bağlandı. "Ciddi finans" algısı için koyu temada derin yeşil hero ve sakin metin tonu seçildi (BRAND_GUIDELINES).

## 5. Yazı tipi doğrulaması (₺ ve Türkçe karakterler)

Denetlenen karakterler: `₺ ğ ş ı İ ç ö ü Ğ Ş Ç Ö Ü`.

Kullanılan araç, herhangi bir bağımlılık gerektirmez:

```bash
node design/tools/check-font-glyphs.mjs "Schibsted Grotesk" "Archivo" "Reddit Mono" "Nunito" "Onest"
```

Araç, Google Fonts'tan yalnızca bu karakterleri içeren alt kümeyi indirir ve fontun `cmap` tablosunu okur. Alt kümede bulunmayan karakter, ailede yok demektir. Sonuçlar fontTools ile, tüm alt küme dosyaları üzerinde ayrıca çapraz doğrulandı.

| Aile | Sonuç | Kullanıldığı yer |
|---|---|---|
| Schibsted Grotesk | ✅ | Pusula |
| Archivo | ✅ | Metronom |
| Reddit Mono | ✅ | Metronom etiketleri |
| Nunito | ✅ | Gelgit başlık ve rakamları |
| Onest | ✅ | Gelgit metni |
| JetBrains Mono | ❌ ₺ yok | Metronom'dan çıkarıldı → Reddit Mono |
| Sora, Figtree | ❌ ₺ yok | Gelgit için planlanmıştı → Nunito + Onest |

Taranan diğer adaylar, seçim sonrası ihtiyaç olursa kullanılabilir:
- ✅ ₺ ve Türkçe tam: Manrope, Lexend, Mulish, Readex Pro, Commissioner, Albert Sans, Afacad, Host Grotesk, Reddit Sans, Wix Madefor Display/Text, Fragment Mono, Literata, Newsreader, Fraunces.
- ❌ ₺ yok: Outfit, Urbanist, Rubik, Instrument Sans, Hanken Grotesk, Golos Text, Gabarito, Gantari, Funnel Display/Sans, Red Hat Display/Text/Mono, Geist Mono, Martian Mono, Azeret Mono, Spline Sans Mono, Sometype Mono, Young Serif.

Lisans: hepsi Google Fonts üzerinden açık lisansla dağıtılır (ADR-016). Seçilen yönün lisans dosyaları Faz 2'de pakete eklenecek ve lisans türü orada tek tek doğrulanacak.

## 6. Kontrast denetimi (WCAG 2.2)

Eşikler: normal metin 4,5:1, büyük metin ve grafik öğeler 3:1. Oranlar sRGB göreli parlaklık formülüyle hesaplandı.

| Yön | Çift | Renkler | Oran |
|---|---|---|---|
| Pusula | mürekkep / kâğıt | `#202D25` / `#F6F3EC` | 12,95 |
| Pusula | ikincil metin / kâğıt | `#5B6A60` / `#F6F3EC` | 5,16 |
| Pusula | uyarı metni / kâğıt | `#A4523D` / `#F6F3EC` | 4,92 |
| Pusula | limon / koyu bant | `#D7F7AD` / `#202D25` | 12,16 |
| Metronom | kâğıt / mürekkep | `#F3F2EC` / `#111210` | 16,75 |
| Metronom | kül / yüzey | `#A09F97` / `#1B1C19` | 6,44 |
| Metronom | sinyal / mürekkep (iki yönde) | `#FF5B3A` / `#111210` | 6,09 |
| Metronom | buz / mürekkep | `#8FB8FF` / `#111210` | 9,36 |
| Metronom | gelecek döngü çubuk çizgisi (grafik) | `#77766F` / `#111210` | 4,12 |
| Gelgit | metin / kum | `#143533` / `#F2E8D8` | 10,91 |
| Gelgit | ikincil metin / kum | `#56645F` / `#F2E8D8` | 5,12 |
| Gelgit | açık metin / derin alan | `#CFE3DE` / `#0E4F4C` | 7,00 |
| Gelgit | kayısı metin / derin alan | `#F5A97F` / `#0E4F4C` | 4,85 |
| Gelgit | köpük / grup alanı | `#FBF7F0` / `#24705F` | 5,53 |
| Gelgit | kil uyarı / köpük | `#A44A24` / `#FBF7F0` | 5,49 |
| Gelgit | lagün grafik / kum | `#2E8577` / `#F2E8D8` | 3,65 |
| Gelgit | kil grafik / kum | `#C2602F` / `#F2E8D8` | 3,46 |

Bulunan ve düzeltilen sorun: Gelgit'te kayısı düğmelerin üzerindeki `#0E4F4C` metin 4,32:1'de kalıyordu. Metin `#0B3D3B` yapıldı ve oran 5,5:1'e çıktı.

## 7. Sınırlar ve yapılmayanlar

- Bu tuval ekran görüntüsüyle denetlenmedi. Gelgit'in yeni önizlemesi denetlendi: 27 tarayıcı karesi ve iOS Simulator (Safari) kareleri `design/preview/screenshots/` altında.
- Yerel iOS font işleme, Dynamic Type ve VoiceOver testleri hâlâ yapılmadı: Xcode artık kurulu, ancak yerel uygulama Faz 2'de yazılacak. Simulator'da yalnızca tarayıcı önizlemesi denendi.
- Uygulama ikonu yalnızca 1024 SVG olarak var (`design/brand/`); boyut setleri Faz 2'de Expo ile üretilecek. Figma veya Illustrator kaynak dosyası **yoktur**.
- Kullanıcı testi yapılmadı.
- Seçimden sonra yazılması gereken `DESIGN_SYSTEM.md` ve `BRAND_GUIDELINES.md` yazıldı; token'lar `design/tokens/gelgit.tokens.json` dosyasında.

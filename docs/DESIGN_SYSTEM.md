# Tempo Tasarım Sistemi · Gelgit

Durum: **Faz 1 kararı.** 2026-12-04'te Gelgit (C) yönü seçildi (ADR-019 kapandı, bkz. ADR-025). Bu belge Faz 2'de yazılacak React Native bileşenlerinin sözleşmesidir. Rengin, yazının ve ölçülerin tek kaynağı [`design/tokens/gelgit.tokens.json`](../design/tokens/gelgit.tokens.json) dosyasıdır. Bu belgedeki hex değerleri o dosyadan kopyalanmıştır. Çelişki olursa token dosyası geçerlidir.

Denetim komutu (`npm test` içinde de çalışır):

```bash
node design/tools/check-tokens.mjs --table
```

İlgili belgeler: [BRAND_GUIDELINES.md](BRAND_GUIDELINES.md) (ses, slogan, logo kullanımı) · [DESIGN_DIRECTIONS.md](DESIGN_DIRECTIONS.md) (üç yönün karşılaştırması, arşiv) · [SCREEN_INVENTORY.md](SCREEN_INVENTORY.md) (ekran tamlığı).

## 1. İlkeler

1. **Bir ekran, bir soru.** Bugün ekranı "bugün ne kadar harcayabilirim" sorusunu yanıtlar. Bakiye ve aylık döküm bir dokunuşla açılır ama ana rakamla yarışmaz.
2. **Su, paranın kendisidir.** Su seviyesi yalnızca nakit miktarını gösterir: dönem eğrisi, takvim hücresi, hedef kabı. Süs için su çizilmez.
3. **Düz renk alanları.** Gölge, degrade ve cam efekti yok. Katmanlar renk farkı ve 1px kenarla ayrılır.
4. **Rakam motordan gelir.** Ekrandaki her tutar `@tempo/financial-engine` çıktısıdır. Grafikler motorun günlük serisini çizer; ara değer uydurulmaz (interpolasyon yok).
5. **Renk tek başına anlam taşımaz.** Eksi tutarda `−` işareti ve "açık" sözcüğü, aşımda simge ve etiket, takvim işaretlerinde şekil farkı bulunur.
6. **Gerçek ve tahmin ayrı yazılır.** Geçmiş günler "gerçek", gelecek günler "tahmin" olarak etiketlenir; çizgi stili de farklıdır (düz/kesikli).

## 2. Temalar ve görünüm tercihi

| Değer | Davranış |
|---|---|
| `system` (varsayılan) | Cihazın açık/koyu ayarını izler; uygulama açıkken değişirse anında uyar. |
| `light` | Her zaman açık tema. Cihaz değişikliği yok sayılır. |
| `dark` | Her zaman koyu tema. Cihaz değişikliği yok sayılır. |

Faz 2 kabul ölçütleri:

- Tercih cihazda kalıcı saklanır. Oturum açmadan önce de geçerlidir; hesapla eşitlenmesi V2'ye bırakıldı.
- **Yanıp sönme yok.** Tercih ilk çizimden önce okunur. Açılış ekranı (splash) ve kök arka plan temaya göre ayarlanır; ilk kare yanlış temayla çizilmez.
- Tüm yerel yüzeyler temaya uyar: durum çubuğu metni, klavye görünümü, alt sayfa ve diyaloglar, tarih/saat seçici, uyarı pencereleri, gezinme çubuğu, yenileme göstergesi, kaydırma çubuğu ve grafikler.
- Ekranlar ham hex değeri kullanmaz; `useTheme()` ile rol adına (`bg.surface`, `text.danger` gibi) erişir. Bir lint kuralı `#RRGGBB` sabitlerini yakalar. Uygulandı: `mobile/eslint.config.js` hex, `rgb()` ve `hsl()` dizgilerini ve `left`/`right`/`marginLeft` gibi yön bağımlı stilleri yasaklar; renkler `mobile/src/theme/tokens.generated.ts` dosyasından gelir.
- Ayarlar › Görünüm ekranında üç seçenek radyo grubu olarak sunulur ve her biri önizleme taşır.

Durum (2026-12-04, yerel uygulama, iOS Simulator): kalıcılık, üç seçenek, cihaz temasını izleme ve sabit kalma doğrulandı. Durum çubuğu ve gezinme başlığı da doğrulandı. Soğuk açılış ekran kaydına göre uygulama içeriğinin ilk karesi kayıtlı tercihle çizilir. iOS'un yerel açılış görseli uygulama kodundan önce çizildiği için cihaz temasını izler; bu bir platform sınırıdır (ADR-032). Klavye, alt sayfa, tarih seçici ve grafikler henüz yok; geldiklerinde aynı ölçütle denetlenir.

## 3. Renk rolleri

Roller iki temada aynı adı taşır. Bu eşleşmeyi denetim aracı zorlar: bir temada olup diğerinde olmayan anahtar hata verir.

### 3.1 Zemin ve yüzey

| Rol | Açık | Koyu | Kullanım |
|---|---|---|---|
| `bg.canvas` | `#F2E8D8` kum | `#0B2624` gece denizi | Uygulama zemini |
| `bg.surface` | `#FBF7F0` köpük | `#12332F` derin lagün | Liste, form, kart yüzeyi |
| `bg.surfaceMuted` | `#E9DFCF` | `#1C403B` | Gömük alan, segment izi |
| `bg.hero` | `#0E4F4C` derin deniz | `#174B45` | Gelgit kartı, önemli blok |
| `bg.accent` | `#F29B6B` kayısı | `#F5A97F` gün batımı | Birincil eylem, + düğmesi |
| `bg.selected` | `#24705F` | `#6CC3B5` | Seçili segment ve gün |
| `bg.highlight` | `#F9D9C6` | `#4A2A1C` | Öneri kutusu |
| `bg.dangerSoft` / `warningSoft` / `successSoft` | `#F6D5CF` / `#F6E7BF` / `#D3EAE3` | `#4A2419` / `#3D2E12` / `#163F38` | Durum bantları |
| `bg.disabled` | `#E9DFCF` | `#1C403B` | Devre dışı denetim |
| `bg.nav` / `bg.navActive` | `#0E4F4C` / `#2F6663` | `#174B45` / `#36625B` | Yüzen sekme çubuğu ve etkin hap |

Koyu temada hero için `#174B45` değerlendirildi ve **seçildi**. `#12332F` yüzeyle neredeyse aynıydı ve kart zeminden ayrılmıyordu (1,17:1). `#174B45` zeminle 1,62:1 fark verir; metin oranları da korunur (§4).

Koyu temada `bg.surface` ile `bg.canvas` arasındaki fark küçüktür (1,17:1). Bu yüzden koyu temada her yüzey 1px `border.divider` kenar alır. Açık temada kenar isteğe bağlıdır.

### 3.2 Metin

| Rol | Açık | Koyu | Not |
|---|---|---|---|
| `text.primary` | `#143533` | `#F3EEE4` ay ışığı | |
| `text.secondary` | `#56645F` | `#A9B8B3` sis | |
| `text.onHero` / `onHeroMuted` | `#FBF7F0` / `#CFE3DE` | `#F3EEE4` / `#C9DAD5` | |
| `text.onAccent` | `#0B3D3B` | `#0B2624` | Kayısı üstünde **her zaman** bu renk. Beyaz yasak. |
| `text.onSelected` | `#FBF7F0` | `#0B2624` | Koyu temada seçili alan açık, metin koyu. |
| `text.link` | `#0E4F4C` | `#6CC3B5` | Altı çizili ya da simgeli. |
| `text.danger` | `#A44A24` kil | `#FF9B85` | Yalnızca canvas ve surface üstünde. **dangerSoft üstünde kullanılmaz** (açıkta 4,28:1). |
| `text.warning` / `success` | `#7D5D00` / `#1F6B5E` | `#E8C27A` / `#86D6C7` | |
| `text.onDangerSoft` / `onWarningSoft` / `onSuccessSoft` | `#7A2416` / `#5E4600` / `#174F45` | `#F7D3C4` / `#F3DDB4` / `#CDEDE6` | Bant içindeki metin |
| `text.disabled` | `#6B7570` | `#8FA39E` | WCAG muaf, yine de 3:1 tutulur. |

### 3.3 Kenar ve odak

| Rol | Açık | Koyu | Kullanım |
|---|---|---|---|
| `border.divider` | `#E2D6C3` | `#24453F` | Süs ayırıcı. Tek başına sınır göstermez. |
| `border.control` | `#7C8A84` | `#6E8A84` | Giriş alanı kenarı (3:1) |
| `border.focus` | `#0E4F4C` | `#F5A97F` | Klavye ve odak halkası |
| `border.focusOnHero` | `#F5A97F` | `#F5A97F` | Hero kart içindeki odak |

### 3.4 Grafik, takvim ve işaretler

| Rol | Açık | Koyu | Biçim |
|---|---|---|---|
| `chart.flow` | `#6CC3B5` | `#6CC3B5` | Gerçekleşen nakit alanı (hero üstünde) |
| `chart.plan` | `#FBF7F0` | `#F3EEE4` | Plan çizgisi, düz 2px |
| `chart.pace` | `#F5A97F` | `#F5A97F` | "Bu hızla" çizgisi, kesikli 2px (6/4) |
| `chart.negative` | `#FFC7A6` | `#FFB896` | Sıfır altı etiketi |
| `chart.barFill` / `barTrack` | `#C2602F` / `#E9DFCF` | `#E08A5A` / `#24453F` | Kategori çubuğu |
| `chart.goalWater` / `goalVessel` | `#2E8577` / `#0E4F4C` | `#6CC3B5` / `#A9B8B3` | Hedef kabı |
| `calendar.waterCycle` / `waterNext` | `#A9D8CE` / `#CFE6E0` | `#1F5F56` / `#183F3A` | Gün hücresi suyu |
| `calendar.selected` / `today` | `#24705F` / `#0E4F4C` | `#6CC3B5` / `#F5A97F` | Seçili gün dolgusu / bugün halkası |
| `marker.bill` | `#8E3B1A` | `#F5A97F` | **Kare** (6×6, köşe 3) |
| `marker.savings` | `#0E4F4C` | `#F3EEE4` | **Dolu nokta** (6) |
| `marker.payday` | `#1F6B5E` | `#86D6C7` | **Hap** (10×4) |
| `marker.receivable` | `#56645F` | `#A9B8B3` | **İçi boş halka** (6, 1,5px) |

Eski Gelgit prototipindeki iki takvim işareti su hücresinde 3:1'i sağlamıyordu: fatura `#C2602F` 2,68:1, maaş `#2E8577` 2,83:1. Yeni değerler fatura `#8E3B1A` (4,80) ve maaş `#1F6B5E` (4,03) oldu. İşaretler artık şekille de ayrılıyor.

Su dolgusu ile hücrenin boş kısmı arasındaki fark düşüktür (açık 1,47:1). Bu yüzden su seviyesi **yardımcı kodlamadır**. Her hücrenin erişilebilirlik etiketi tahmini nakit tutarını söyler ve gün ayrıntısı tutarı yazıyla gösterir. Nakdin sıfırın altına indiği günler ayrıca `−` işareti ve kil renkli alt çizgi taşır.

### 3.5 Kaplama

`overlay.scrim`: açıkta `rgba(20, 53, 51, 0.40)`, koyuda `rgba(0, 0, 0, 0.55)`. Yalnızca alt sayfa ve diyalog arkasında kullanılır. Saydam renkler rol tablosuna girmez; kontrast denetimi kompozit renkler üzerinden yapılır.

## 4. Kontrast denetimi

Eşikler WCAG 2.2 AA: metin 4,5:1; büyük metin (≥24px, ya da ≥18,66px kalın) ve metin dışı öğeler 3:1. Aşağıdaki tablo `check-tokens.mjs --table` çıktısıdır ve iki temada **100 gerçek çiftin hepsi** geçer. En dar paylar şunlardır:

- açık kategori çubuğu / iz: 3,18 (eşik 3);
- açık `text.danger` / zemin: 4,83;
- "bu hızla" etiketi / hero: açıkta 4,85, koyuda 5,10.

Bu çiftlerde renk değiştirilirken tablo yeniden üretilmelidir.

| Kullanım | Ön plan / arka plan | light | dark | Eşik |
|---|---|---|---|---|
| Gövde metni / zemin | `text.primary` / `bg.canvas` | #143533 / #F2E8D8 **10.91** | #F3EEE4 / #0B2624 **13.79** | 4.5 |
| Gövde metni / yüzey | `text.primary` / `bg.surface` | #143533 / #FBF7F0 **12.39** | #F3EEE4 / #12332F **11.79** | 4.5 |
| İkincil metin / zemin | `text.secondary` / `bg.canvas` | #56645F / #F2E8D8 **5.12** | #A9B8B3 / #0B2624 **7.74** | 4.5 |
| İkincil metin / yüzey | `text.secondary` / `bg.surface` | #56645F / #FBF7F0 **5.81** | #A9B8B3 / #12332F **6.62** | 4.5 |
| Gelgit kartı metni | `text.onHero` / `bg.hero` | #FBF7F0 / #0E4F4C **8.77** | #F3EEE4 / #174B45 **8.53** | 4.5 |
| Gelgit kartı ikincil metni | `text.onHeroMuted` / `bg.hero` | #CFE3DE / #0E4F4C **7.00** | #C9DAD5 / #174B45 **6.80** | 4.5 |
| Birincil düğme etiketi | `text.onAccent` / `bg.accent` | #0B3D3B / #F29B6B **5.55** | #0B2624 / #F5A97F **8.25** | 4.5 |
| Seçili segment | `text.onSelected` / `bg.selected` | #FBF7F0 / #24705F **5.53** | #0B2624 / #6CC3B5 **7.68** | 4.5 |
| Öneri kutusu | `text.onHighlight` / `bg.highlight` | #5E2A12 / #F9D9C6 **8.68** | #F7D3C4 / #4A2A1C **9.19** | 4.5 |
| Bağlantı / zemin | `text.link` / `bg.canvas` | #0E4F4C / #F2E8D8 **7.72** | #6CC3B5 / #0B2624 **7.68** | 4.5 |
| Bağlantı / yüzey | `text.link` / `bg.surface` | #0E4F4C / #FBF7F0 **8.77** | #6CC3B5 / #12332F **6.56** | 4.5 |
| Aşım, eksi / zemin | `text.danger` / `bg.canvas` | #A44A24 / #F2E8D8 **4.83** | #FF9B85 / #0B2624 **7.81** | 4.5 |
| Aşım, eksi / yüzey | `text.danger` / `bg.surface` | #A44A24 / #FBF7F0 **5.49** | #FF9B85 / #12332F **6.67** | 4.5 |
| Uyarı metni | `text.warning` / `bg.surface` | #7D5D00 / #FBF7F0 **5.72** | #E8C27A / #12332F **8.07** | 4.5 |
| Olumlu metin | `text.success` / `bg.surface` | #1F6B5E / #FBF7F0 **5.92** | #86D6C7 / #12332F **8.09** | 4.5 |
| Hata bandı | `text.onDangerSoft` / `bg.dangerSoft` | #7A2416 / #F6D5CF **7.33** | #F7D3C4 / #4A2419 **9.68** | 4.5 |
| Uyarı bandı | `text.onWarningSoft` / `bg.warningSoft` | #5E4600 / #F6E7BF **7.27** | #F3DDB4 / #3D2E12 **9.90** | 4.5 |
| Başarı bandı | `text.onSuccessSoft` / `bg.successSoft` | #174F45 / #D3EAE3 **7.43** | #CDEDE6 / #163F38 **9.35** | 4.5 |
| Devre dışı (WCAG muaf; okunur kalsın) | `text.disabled` / `bg.disabled` | #6B7570 / #E9DFCF **3.62** | #8FA39E / #1C403B **4.28** | 3 |
| Sekme etiketi | `text.onNav` / `bg.nav` | #FBF7F0 / #0E4F4C **8.77** | #F3EEE4 / #174B45 **8.53** | 4.5 |
| Pasif sekme etiketi | `text.onNavMuted` / `bg.nav` | #CFE3DE / #0E4F4C **7.00** | #C9DAD5 / #174B45 **6.80** | 4.5 |
| Etkin sekme etiketi | `text.onNav` / `bg.navActive` | #FBF7F0 / #2F6663 **6.14** | #F3EEE4 / #36625B **5.94** | 4.5 |
| Gün numarası / bu dönem suyu | `text.primary` / `calendar.waterCycle` | #143533 / #A9D8CE **8.45** | #F3EEE4 / #1F5F56 **6.42** | 4.5 |
| Gün numarası / sonraki dönem | `text.primary` / `calendar.waterNext` | #143533 / #CFE6E0 **10.11** | #F3EEE4 / #183F3A **10.03** | 4.5 |
| Seçili gün numarası | `text.onSelected` / `calendar.selected` | #FBF7F0 / #24705F **5.53** | #0B2624 / #6CC3B5 **7.68** | 4.5 |
| Bu hızla çizgisi ve etiketi | `chart.pace` / `bg.hero` | #F5A97F / #0E4F4C **4.85** | #F5A97F / #174B45 **5.10** | 4.5 |
| Eksi değer etiketi | `chart.negative` / `bg.hero` | #FFC7A6 / #0E4F4C **6.23** | #FFB896 / #174B45 **5.89** | 4.5 |
| Plan çizgisi | `chart.plan` / `bg.hero` | #FBF7F0 / #0E4F4C **8.77** | #F3EEE4 / #174B45 **8.53** | 3 |
| Gerçekleşen su alanı | `chart.flow` / `bg.hero` | #6CC3B5 / #0E4F4C **4.51** | #6CC3B5 / #174B45 **4.75** | 3 |
| Kategori çubuğu / iz | `chart.barFill` / `chart.barTrack` | #C2602F / #E9DFCF **3.18** | #E08A5A / #24453F **3.98** | 3 |
| Kategori çubuğu / yüzey | `chart.barFill` / `bg.surface` | #C2602F / #FBF7F0 **3.93** | #E08A5A / #12332F **5.16** | 3 |
| Hedef kabı suyu | `chart.goalWater` / `bg.surface` | #2E8577 / #FBF7F0 **4.15** | #6CC3B5 / #12332F **6.56** | 3 |
| Hedef kabı çizgisi | `chart.goalVessel` / `bg.surface` | #0E4F4C / #FBF7F0 **8.77** | #A9B8B3 / #12332F **6.62** | 3 |
| Giriş alanı kenarı | `border.control` / `bg.surface` | #7C8A84 / #FBF7F0 **3.38** | #6E8A84 / #12332F **3.66** | 3 |
| Odak halkası / zemin | `border.focus` / `bg.canvas` | #0E4F4C / #F2E8D8 **7.72** | #F5A97F / #0B2624 **8.25** | 3 |
| Odak halkası / yüzey | `border.focus` / `bg.surface` | #0E4F4C / #FBF7F0 **8.77** | #F5A97F / #12332F **7.05** | 3 |
| Odak halkası / kart | `border.focusOnHero` / `bg.hero` | #F5A97F / #0E4F4C **4.85** | #F5A97F / #174B45 **5.10** | 3 |
| + düğmesi / sekme çubuğu | `bg.accent` / `bg.nav` | #F29B6B / #0E4F4C **4.32** | #F5A97F / #174B45 **5.10** | 3 |
| Seçili gün / su | `calendar.selected` / `calendar.waterCycle` | #24705F / #A9D8CE **3.77** | #6CC3B5 / #1F5F56 **3.57** | 3 |
| Bugün halkası / su | `calendar.today` / `calendar.waterCycle` | #0E4F4C / #A9D8CE **5.98** | #F5A97F / #1F5F56 **3.84** | 3 |
| Fatura işareti / su | `marker.bill` / `calendar.waterCycle` | #8E3B1A / #A9D8CE **4.80** | #F5A97F / #1F5F56 **3.84** | 3 |
| Birikim işareti / su | `marker.savings` / `calendar.waterCycle` | #0E4F4C / #A9D8CE **5.98** | #F3EEE4 / #1F5F56 **6.42** | 3 |
| Maaş işareti / su | `marker.payday` / `calendar.waterCycle` | #1F6B5E / #A9D8CE **4.03** | #86D6C7 / #1F5F56 **4.40** | 3 |
| Alacak işareti / su | `marker.receivable` / `calendar.waterCycle` | #56645F / #A9D8CE **3.96** | #A9B8B3 / #1F5F56 **3.60** | 3 |
| Fatura işareti / sonraki dönem | `marker.bill` / `calendar.waterNext` | #8E3B1A / #CFE6E0 **5.75** | #F5A97F / #183F3A **6.00** | 3 |
| Birikim işareti / sonraki dönem | `marker.savings` / `calendar.waterNext` | #0E4F4C / #CFE6E0 **7.16** | #F3EEE4 / #183F3A **10.03** | 3 |
| Maaş işareti / sonraki dönem | `marker.payday` / `calendar.waterNext` | #1F6B5E / #CFE6E0 **4.83** | #86D6C7 / #183F3A **6.88** | 3 |
| Alacak işareti / sonraki dönem | `marker.receivable` / `calendar.waterNext` | #56645F / #CFE6E0 **4.74** | #A9B8B3 / #183F3A **5.63** | 3 |
| Fatura işareti / yüzey | `marker.bill` / `bg.surface` | #8E3B1A / #FBF7F0 **7.05** | #F5A97F / #12332F **7.05** | 3 |
| Maaş işareti / yüzey | `marker.payday` / `bg.surface` | #1F6B5E / #FBF7F0 **5.92** | #86D6C7 / #12332F **8.09** | 3 |

Tabloda olmayan bir ön plan/arka plan çifti ekranda kullanılacaksa önce `a11y.pairs` listesine eklenir ve denetimden geçirilir.

## 5. Yazı

| Rol | Aile | Ağırlık | Boyut / satır | Kullanım |
|---|---|---|---|---|
| `display` | Nunito | 800 | 40 / 44 | Yalnızca tek ana rakam (günlük harcama alanı) |
| `title` | Nunito | 800 | 24 / 30 | Ekran başlığı |
| `heading` | Nunito | 700 | 18 / 24 | Bölüm başlığı |
| `amount` | Nunito | 700 | 16 / 22 | Liste tutarları |
| `body` / `bodyStrong` | Onest | 400 / 600 | 16 / 22 | Gövde |
| `label` | Onest | 500 | 14 / 18 | Etiket, düğme |
| `caption` | Onest | 500 | 12 / 16 | Açıklama, eksen |

- Tutarlar sabit genişlikli rakamla yazılır (`tabular-nums`). Eksi işareti U+2212 (`−`) karakteridir, kısa çizgi değildir.
- Yazı boyutu %200'e kadar büyür. Ana rakam satırı kırılabilir ama kesilmez (`…` yok). Uzun tutarlar (₺1.234.567,89) 320pt genişlikte iki satıra iner.
- Büyük harfli başlık kullanılmaz (Türkçe İ/ı dönüşümü ve okunabilirlik için).
- Nunito ve Onest ₺ işaretini ve Türkçe karakterleri içerir (denetim 2026-12-03). Arapça, Devanagari ve Basitleştirilmiş Çince yedek fontları V2 adayıdır (Noto Sans Arabic / Devanagari / SC). Glif ve satır yüksekliği denetimi **yapılmadı** (bkz. ADR-028).

## 6. Ölçüler

- **Boşluk ölçeği:** 0, 2, 4, 8, 12, 16, 20, 24, 32, 40, 48. Ekran yan boşluğu 20.
- **Köşe yarıçapları:** her şey aynı yarıçapı almaz; öğe türüne göre değişir.

| Rol | Değer | Nerede |
|---|---|---|
| `marker` | 3 | Fatura işareti |
| `chip` | 8 | Etiket, kategori çipi |
| `control` | 12 | Giriş alanı, segment |
| `card` | 18 | Liste kartı |
| `hero` | 24 | Gelgit kartı |
| `sheet` | 28 | Alt sayfa üst köşeleri |
| `pill` | 999 | Sekme çubuğu, birincil düğme, maaş işareti |

- **Kenar kalınlıkları:** ince çizgi 1, denetim 1,5, odak 2 (+2 boşluk), seçili 2.
- **Yükselti:** yok. Gölge kullanılmaz.

## 7. Hareket

| Süre | Değer | Kullanım |
|---|---|---|
| `quick` | 120 ms | Basma, seçim |
| `standard` | 220 ms | Sayfa geçişi, alt sayfa |
| `tide` | 480 ms | Su seviyesi değişimi, ekran başına en fazla bir kez |

- **Azaltılmış hareket** açıksa konum ve ölçek animasyonları kapanır; yerlerine en fazla 120 ms opaklık geçişi gelir.
- Su ve dalga animasyonu bu durumda oynatılmaz; son hâl doğrudan çizilir.
- Otomatik yinelenen animasyon yoktur.

## 8. Yerleşim

- Referans tuval 390×844'tür. Gerçek cihazda güvenli alanlar sistemden okunur ve kodda sabit yazılmaz.
- **Yüzen sekme çubuğu:** yükseklik 64, yanlardan 16, alttan 20 + güvenli alan.
  - Ortadaki + düğmesi görselde 52, dokunma alanı 56.
  - Sekmeler: Bugün · Analiz · + · Gruplar · Hedefler (ADR-012). Takvim, ana ekrandaki "Yaklaşan" bölümünden açılır.
- **Kaydırma alt boşluğu:** `64 + 20 + 16 + safeArea.bottom`. Son liste satırı sekme çubuğunun altında kalmaz. Faz 2'de her kaydırılabilir ekran bu değeri ortak bir `ScreenScroll` bileşeninden alır.
- **Dar ekran:** 320pt genişlikte yan boşluk 16'ya iner; hero rakamı `title` boyutuna düşer.
  - Bilinen sınır: 320pt'de 7 sütunlu takvimin hücresi 38pt'ye iner. WCAG 2.5.8 (en az 24px) karşılanır, HIG'in 44pt önerisi karşılanmaz. Faz 2'de 360pt altındaki genişlikte takvim hafta/liste görünümüne geçer.

## 9. Bileşen sözleşmeleri (Faz 2)

| Bileşen | Kural |
|---|---|
| `TideCard` (Bugün) | Günlük harcama alanı `display`. Altında motorun günlük serisi çizilir: plan düz, bu hızla kesikli, geçmiş su alanı. Bugün çizgisi ve "gerçek / tahmin" etiketi bulunur. Sıfır altı değer `chart.negative` ile `−₺…` yazılır. Erişilebilirlik etiketi tek cümledir: "Bugün ₺…; plan dönem sonunu ₺… ile kapatıyor, bu hızla ₺…". |
| `BalanceSheet` | Bugün ekranından bir dokunuşla açılan alt sayfa. Cüzdan bakiyeleri ve bu ayın gelir/gider dökümünü gösterir. Karışık para birimleri toplanmaz; raporlama para birimine çevrilmiş tutarlar "gösterge" etiketi taşır. |
| `WaterCalendar` | Hücre 44×52 (360pt altı: hafta/liste görünümü, §8). Su yüksekliği o günün tahmini nakdine göre çizilir. İşaretler şekil ve renkle ayrılır. Seçili gün dolgu, bugün halka ile gösterilir. Her hücre `button` rolündedir ve tutarı okutur. |
| `GoalVessel` | Kap çizgisi `goalVessel`, su `goalWater`. Yüzde ve kalan tutar yazılıdır. Hedef aşılırsa su taşmaz; "tamamlandı" etiketi çıkar. |
| `AmountField` | Klavye ondalık; ayrıştırma float kullanmaz (motorun `parseMinor` fonksiyonu). Para birimi seçici yalnızca etkin ISO 4217 kodlarını sunar. |
| `PrimaryButton` | Kayısı dolgu, `text.onAccent`, en az 48 yükseklik, `pill`. |
| `SegmentedControl` | İz `surfaceMuted`; seçili segment `bg.selected` + `text.onSelected`. |
| `StatusBanner` | `*Soft` zemin + `onXSoft` metin + simge. Renk yalnız bırakılmaz. |
| `TabBar` | `tablist` rolü. Etkin sekme `navActive` hap + kalın etiket. Etiketler her zaman görünür (yalnız simge yok). |

## 10. Erişilebilirlik kontrol listesi

- [x] Kontrast: 100 çift iki temada denetlendi (§4); `npm test` içinde çalışır.
- [x] Renk tek başına anlam taşımıyor (işaret şekilleri, eksi işareti, durum simgeleri).
- [x] Dokunma hedefleri: iOS 44pt, Android 48dp. Küçük işaretler hücreyle birlikte dokunulur.
- [x] Azaltılmış hareket davranışı tanımlı (§7).
- [x] Grafik metin alternatifi tanımlı (§9 `TideCard`).
- [x] Önizlemede otomatik denetim (§12): 24 kare, yaklaşık 1100 metin öğesi; kontrast hatası 0, adsız denetim 0, taşma 0. Tek istisna 320pt takvim hücresi (§8).
- [ ] Ekran okuyucu (VoiceOver/TalkBack) sırası: önizlemede yalnızca rol ve etiketler denetlendi; gerçek okuyucuyla Faz 2'de doğrulanacak.
- [ ] Yazı boyutu %200: tarayıcı önizlemesinde denendi (taşma yok); yerel uygulamada Faz 2'de doğrulanacak.
- [ ] Sağdan sola (RTL) yerleşim: V2. Faz 2'de yalnızca yön bağımsız stil (`start`/`end`) zorunlu; lint kuralı 2026-12-04'te uygulandı.

## 11. Sağdan sola ve çok yazılı hazırlık

- Kenar boşlukları `marginStart`/`marginEnd` ile yazılır; `left`/`right` yasak (lint).
- Zaman ekseni RTL'de sağdan sola akar. Tutarlar ve para birimi işaretinin yeri `Intl.NumberFormat` çıktısına bırakılır.
- Yön bildiren simgeler (geri oku, ilerleme oku) aynalanır; saat ve grafik gibi yönsüz simgeler aynalanmaz.
- Rakam sistemi yerel ayara göre `Intl` ile seçilir (Arapça-Hint rakamları, Hint gruplaması 12,34,567). Ayrıntı: [ARCHITECTURE.md](ARCHITECTURE.md) §Uluslararasılaştırma.

## 12. Bağımsız önizleme

[`design/preview/`](../design/preview/) klasörü, Gelgit'in açık ve koyu temasını gerçek motor çıktısıyla gösteren bağımsız bir HTML önizlemesidir. Eski tuval dosyalarındaki `support.js` çalışma zamanına bağlı değildir. Eski prototipler (`design/prototypes/*.dc.html`) arşiv olarak yerinde durur.

| Dosya | İçerik |
|---|---|
| `index.html` | Giriş. İlk çizimden önce görünüm tercihini uygulayan satır içi betik (yanıp sönme yok). |
| `tokens.css` | Token JSON'undan **üretilir**; elle düzenlenmez. |
| `preview-data.js` | Motorun sentetik senaryo çıktısı; **üretilir**, elle düzenlenmez. |
| `app.css`, `app.js` | Bileşenler ve 12 ekran. Rakam hesaplamaz; yalnızca `preview-data.js` değerlerini yazar. |
| `screenshots/` | Headless Chrome ile alınmış 27 kare + `simulator/` altında iOS Simulator (Safari) kareleri. |

Komutlar:

```bash
npm run preview:serve
```

Ardından `http://127.0.0.1:4173/` açılır. Diğer komutlar:

```bash
npm run preview:build
```

```bash
npm run preview:screens
```

- `preview:build`, motor ya da token değişince `tokens.css` ve `preview-data.js` dosyalarını yeniden üretir. `npm test` bu dosyaların güncel olduğunu denetler; eskiyse test kırılır.
- `preview:screens`, kendi yerel sunucusunu açar ve `CHROME` ortam değişkenindeki ya da macOS'taki varsayılan Chrome ile kareleri `design/preview/screenshots/` klasörüne yazar. Ağ isteği yalnızca Google Fonts içindir; çevrimdışıyken sistem yazı tipi kullanılır.

URL parametreleri (araç çubuğundan da değiştirilir):

| Parametre | Değerler | Etki |
|---|---|---|
| `screen` | `today`, `balance`, `calendar`, `quickadd`, `month`, `categories`, `group`, `goals`, `wallets`, `debts`, `onboarding`, `settings` | Açılan ekran |
| `theme` | `system`, `light`, `dark` | Görünüm. Verilmezse kayıtlı tercih (`localStorage` anahtarı `tempo.appearance`) ya da sistem kullanılır. |
| `view` | `single`, `gallery`, `wire` | Tek ekran · tüm ekranlar iki temada · 38 ekranlık envanter |
| `lang` | `tr`, `pseudo` | `pseudo`: metinler %40 uzatılır ve aksanlanır (sözde yerelleştirme) |
| `dir` | `ltr`, `rtl` | Sağdan sola yerleşim denemesi |
| `ts` | `1`, `1.3`, `2` | Yazı ölçeği (%100, %130, %200) |
| `w` | `320` | Dar ekran çerçevesi |
| `stress` | `1` | Tutarlar ×100.000 (uzun tutar dayanıklılığı) |
| `bare` | `1` | Telefon çerçevesi olmadan, `env(safe-area-inset-*)` ile (Simulator ve gerçek tarayıcı için) |
| `motion` | `reduce` | Azaltılmış hareket |
| `shot` | `1` | Yalnızca telefon çerçevesi (ekran görüntüsü için araç çubuğu gizlenir) |

Önizlemede **çalışan** etkileşimler: tema seçimi (kalıcı), alt sayfaların açılıp kapanması (Escape ile de), takvimde gün seçimi, borç sekmeleri, onboarding'de hafta sonu kaydırma seçeneği, grafiğin tablo görünümü. Kaydetme, ödeme kaydı ve davet gibi veri değiştiren kontroller **devre dışıdır** ve "Faz N" ya da "V2" etiketi taşır.

`window.tempoAudit()` (araç çubuğunda "Denetle") görünen ekranı tarar: yarı saydam katmanları birleştirerek metin kontrastını hesaplar, 44pt altındaki dokunma hedeflerini ve adsız denetimleri listeler.

Doğrulama ortamları ayrı raporlanır:

- **Tarayıcı (Chrome, masaüstü):** 12 ekran × 2 tema + varsayılan, 320pt, %200 yazı, sözde yerelleştirme, RTL ve hepsinin birleşimi. Sonuç §10'da.
- **iOS Simulator (iPhone 17, iOS 26.1, Safari):** `bare=1` ile Bugün, Takvim, Hedefler, Grup ve Ayarlar. Sistem görünümü açık↔koyu değiştirilince sayfa yeniden yüklenmeden uydu. Ayarlar'da "Açık" seçilip sayfa yeniden açıldığında cihaz koyu olduğu hâlde açık tema korundu. Bu bir **tarayıcı** denemesidir.
- **iOS Simulator, yerel uygulama (2026-12-04):** Expo Release derlemesi; ana ekran ve Ayarlar › Görünüm. Kareler ve soğuk açılış dizileri `mobile/screenshots/ios/` altında. Yalnızca bu iki ekran yerel olarak var; diğer ekranlar henüz önizlemede.

# Tempo Tasarım Sistemi · Ritim

Durum: **geçerli tasarım** (2026-12-25, [ADR-055](../DECISIONS.md)). Önceki yön Gelgit arşivdedir: token'ları `design/tokens/gelgit.tokens.json`, tarayıcı önizlemesi `design/preview/`. Rengin, yazının ve ölçülerin tek kaynağı [`design/tokens/ritim.tokens.json`](../design/tokens/ritim.tokens.json) dosyasıdır; uygulamadaki `mobile/src/theme/tokens.generated.ts` bundan üretilir (`npm run theme -w @tempo/mobile`). Bu belgedeki değerler o dosyadan kopyalanmıştır; çelişki olursa token dosyası geçerlidir.

```bash
node design/tools/check-tokens.mjs --table
```

İlgili belgeler: [BRAND_GUIDELINES.md](BRAND_GUIDELINES.md) · [DESIGN_DIRECTIONS.md](DESIGN_DIRECTIONS.md) (arşiv) · [SCREEN_INVENTORY.md](SCREEN_INVENTORY.md).

## 1. Fikir ve ilkeler

**Her gün bir vuruş.** Dönem, yan yana duran günlük çubuklardan oluşan bir ritimdir. Çubuğun boyu o gün harcanan tutar, üstündeki işaret o günün payıdır. Kullanıcı hızlandığını ya da yavaşladığını okumadan görür.

1. **Tek cesur öğe.** Renk yalnızca Bugün ekranının üst alanında yüksektir. Alan, tempoya göre gök, safran ya da nar olur; geri kalan ekranlar beyaz yüzey ve patlıcan mürekkeple sakin kalır.
2. **Renk yalnız konuşmaz.** Tempo alanı her zaman bir durum cümlesi taşır ("Planından hızlısın" gibi). Eksi tutarda `−` ve sözcük, takvim işaretlerinde şekil farkı bulunur.
3. **Rakam motordan gelir.** Ekrandaki her tutar ve her çubuk `@tempo/financial-engine` çıktısıdır; ara değer uydurulmaz.
4. **Gerçek ve tahmin ayrıdır.** Geçmiş dolu, gelecek içi boş ya da kesikli çizilir ve yazıyla etiketlenir.
5. **Kart, gruplamak içindir.** Listeler kartsızdır ve ince çizgiyle ayrılır. Kart yalnızca bir grafiği ya da özeti çevreler; kart içinde kart olmaz.
6. **Düz yüzey.** Gölge, degrade ve cam efekti yok.

## 2. Temalar ve görünüm tercihi

`system` (varsayılan), `light` ve `dark` (ADR-026). Yalnızca `system` cihaz değişikliğini izler. Tercih cihazda saklanır ve ilk çizimden önce okunur; yanlış temayla kare çizilmez. Durum çubuğu, klavye, alt sayfa, uyarı, gezinme ve grafikler temaya uyar.

Tempo alanı (`pace.*`) iki temada da **aynı açık renklerdir**. Bu yüzden Bugün ve karşılama ekranları koyu temada da koyu durum çubuğu yazısı kullanır (`mobile/src/theme/statusBar.ts`).

Ekranlar ham renk yazmaz; `useTheme()` ile role erişir. `mobile/eslint.config.js` hex, `rgb()`, `hsl()` dizgilerini ve `left`/`right` gibi yöne bağlı stilleri yasaklar.

## 3. Renk rolleri

### 3.1 Tempo alanı

| Rol | Açık | Koyu | Kullanım |
|---|---|---|---|
| `pace.calm` | `#A9DAF3` | `#A9DAF3` | Gök. Planda ya da planın altında. |
| `pace.fast` | `#FFCF5C` | `#FFCF5C` | Safran. Plandan hızlı. |
| `pace.over` | `#FF9484` | `#FF9484` | Nar. Bütçe yetmiyor ya da aşıldı. |
| `pace.ink` | `#2A1733` | `#2A1733` | Üç alanın üstündeki metin ve çubuklar; iki temada da aynı. |
| `pace.inkMuted` | `#4A3355` | `#4A3355` | Alan üstündeki ikincil metin. |
| `pace.fill` | `#FFFFFF` | `#FFFFFF` | Bugün çubuğunun boş kısmı. |

Eşleşme: `below` ve `on_pace` → `calm`; `above` → `fast`; `at_risk` ve `exceeded` → `over`.

### 3.2 Zemin ve yüzey

| Rol | Açık | Koyu | Kullanım |
|---|---|---|---|
| `bg.canvas` | `#F4F2F6` | `#1A0F20` | Uygulama zemini. |
| `bg.surface` | `#FFFFFF` | `#271930` | Liste, kart ve form yüzeyi. |
| `bg.surfaceMuted` | `#E9E4EC` | `#38274A` | Gömük alan, simge karosu, ilerleme izi. |
| `bg.hero` | `#2A1733` | `#3B2449` | Patlıcan. Temposu olmayan özet bloğu (grup, dönem, hedef). |
| `bg.accent` | `#2A1733` | `#F5F0F7` | Birincil eylem ve + tuşu. |
| `bg.selected` | `#2A1733` | `#F5F0F7` | Seçili gün, seçili segment, seçili çip. |
| `bg.highlight` | `#DCEFF9` | `#21384A` | Bilgi ve öneri kutusu. |
| `bg.dangerSoft` | `#FFE2DC` | `#4F211F` |  |
| `bg.warningSoft` | `#FFEFC6` | `#45350F` |  |
| `bg.successSoft` | `#D9F0E3` | `#17402F` |  |
| `bg.disabled` | `#E9E4EC` | `#38274A` |  |
| `bg.nav` | `#FFFFFF` | `#271930` | Alta oturan sekme çubuğu. |
| `bg.navActive` | `#E9E4EC` | `#38274A` | Basılı sekme. |

### 3.3 Metin

| Rol | Açık | Koyu | Kullanım |
|---|---|---|---|
| `text.primary` | `#2A1733` | `#F5F0F7` |  |
| `text.secondary` | `#665870` | `#B9ABC1` |  |
| `text.onHero` | `#FBF8FC` | `#F5F0F7` |  |
| `text.onHeroMuted` | `#CDBBD6` | `#CDBBD6` |  |
| `text.onAccent` | `#FFFFFF` | `#2A1733` |  |
| `text.onSelected` | `#FFFFFF` | `#2A1733` |  |
| `text.onHighlight` | `#173B4E` | `#CFE9F7` |  |
| `text.link` | `#6B2C86` | `#D5A9EA` |  |
| `text.danger` | `#B3301F` | `#FF9C8D` | Aşım, eksi bakiye. Her zaman simge veya sözcükle birlikte. |
| `text.warning` | `#7A5600` | `#FFCF5C` |  |
| `text.success` | `#14684A` | `#7FD6AC` |  |
| `text.onDangerSoft` | `#7C1F12` | `#FFD5CD` |  |
| `text.onWarningSoft` | `#5C4200` | `#FFE4A6` |  |
| `text.onSuccessSoft` | `#0F4A34` | `#C3ECD6` |  |
| `text.disabled` | `#74687C` | `#A090AA` |  |
| `text.onNav` | `#2A1733` | `#F5F0F7` |  |
| `text.onNavMuted` | `#665870` | `#B9ABC1` |  |

### 3.4 Kenar ve odak

| Rol | Açık | Koyu | Kullanım |
|---|---|---|---|
| `border.divider` | `#E3DDE7` | `#3A2945` | Süs çizgisi; tek başına sınır göstermez. |
| `border.control` | `#857790` | `#8C7A98` | Giriş alanı kenarı (3:1). |
| `border.focus` | `#6B2C86` | `#FFCF5C` |  |
| `border.focusOnHero` | `#FFCF5C` | `#FFCF5C` |  |

### 3.5 Grafik, takvim ve işaretler

| Rol | Açık | Koyu | Kullanım |
|---|---|---|---|
| `chart.actual` | `#2A1733` | `#F5F0F7` | Gerçekleşen değer: çizgi ve yıkama. |
| `chart.plan` | `#1F8FC2` | `#5FB4E0` | Plan çizgisi, düz. |
| `chart.pace` | `#7A3E93` | `#A86FC4` | Bu hızla çizgisi, kesikli. Uyarı rengi değildir: plandan yavaş gidişi de çizer. |
| `chart.grid` | `#E3DDE7` | `#3A2945` | Taban ve kılavuz çizgileri. |
| `chart.barFill` | `#7A3E93` | `#A86FC4` | Tek seri sıralı çubuk (kategori, bütçe). |
| `chart.barTrack` | `#E9E4EC` | `#3E2D4A` | Çubuğun boş kısmı. |
| `chart.fixed` | `#7A3E93` | `#A86FC4` | Sabit giderler. |
| `chart.variable` | `#C98500` | `#C48A1C` | Değişken giderler. |
| `chart.discretionary` | `#1F8FC2` | `#3E9BCB` | İsteğe bağlı giderler. |
| `chart.goal` | `#1F8FC2` | `#5FB4E0` | Birikim basamakları. |
| `chart.owed` | `#1F8FC2` | `#5FB4E0` | Grupta alacaklı üye. |
| `chart.owes` | `#D9503F` | `#F0806F` | Grupta borçlu üye. |

| Rol | Açık | Koyu | Kullanım |
|---|---|---|---|
| `calendar.cash` | `#A9DAF3` | `#2F5268` | Bu dönemdeki günün tahmini nakdi (gün hücresinin altındaki çubuk). |
| `calendar.cashNext` | `#D5CCDB` | `#4A3857` | Sonraki dönem. |
| `calendar.selected` | `#2A1733` | `#F5F0F7` |  |
| `calendar.today` | `#6B2C86` | `#FFCF5C` | Bugün halkası. |

| Rol | Açık | Koyu | Kullanım |
|---|---|---|---|
| `marker.bill` | `#B3301F` | `#FF9C8D` | Fatura · kare. |
| `marker.savings` | `#1B6E96` | `#5FB4E0` | Birikim · yatay çizgi. |
| `marker.payday` | `#14684A` | `#7FD6AC` | Maaş günü · dolu nokta. |
| `marker.receivable` | `#665870` | `#B9ABC1` | Alacak · içi boş halka. |

Üç gider sınıfının renkleri (sabit, değişken, isteğe bağlı) renk körlüğü ayrımı için doğrulandı; ayrıca yanlarında ad ve tutar yazar. Takvimdeki nakit çubuğu **yardımcı kodlamadır**: hücrenin erişilebilirlik etiketi ve gün ayrıntısı tutarı yazıyla verir.

## 4. Kontrast denetimi

Eşikler WCAG 2.2 AA: metin 4,5:1; büyük metin ve metin dışı öğeler 3:1. İki temadaki 112 çiftin hepsi geçer; denetim `npm test` içinde çalışır.

| Kullanım | Ön plan / arka plan | light | dark | Eşik |
|---|---|---|---|---|
| Gövde metni / zemin | `text.primary` / `bg.canvas` | #2A1733 / #F4F2F6 **14.88** | #F5F0F7 / #1A0F20 **16.49** | 4.5 |
| Gövde metni / yüzey | `text.primary` / `bg.surface` | #2A1733 / #FFFFFF **16.55** | #F5F0F7 / #271930 **14.74** | 4.5 |
| Metin / gömük alan | `text.primary` / `bg.surfaceMuted` | #2A1733 / #E9E4EC **13.22** | #F5F0F7 / #38274A **12.00** | 4.5 |
| İkincil metin / zemin | `text.secondary` / `bg.canvas` | #665870 / #F4F2F6 **5.91** | #B9ABC1 / #1A0F20 **8.52** | 4.5 |
| İkincil metin / yüzey | `text.secondary` / `bg.surface` | #665870 / #FFFFFF **6.57** | #B9ABC1 / #271930 **7.62** | 4.5 |
| İkincil metin / gömük alan | `text.secondary` / `bg.surfaceMuted` | #665870 / #E9E4EC **5.25** | #B9ABC1 / #38274A **6.20** | 4.5 |
| Özet bloğu metni | `text.onHero` / `bg.hero` | #FBF8FC / #2A1733 **15.71** | #F5F0F7 / #3B2449 **12.18** | 4.5 |
| Özet bloğu ikincil metni | `text.onHeroMuted` / `bg.hero` | #CDBBD6 / #2A1733 **9.20** | #CDBBD6 / #3B2449 **7.61** | 4.5 |
| Birincil düğme etiketi | `text.onAccent` / `bg.accent` | #FFFFFF / #2A1733 **16.55** | #2A1733 / #F5F0F7 **14.73** | 4.5 |
| Seçili segment | `text.onSelected` / `bg.selected` | #FFFFFF / #2A1733 **16.55** | #2A1733 / #F5F0F7 **14.73** | 4.5 |
| Öneri kutusu | `text.onHighlight` / `bg.highlight` | #173B4E / #DCEFF9 **10.02** | #CFE9F7 / #21384A **9.63** | 4.5 |
| Bağlantı / zemin | `text.link` / `bg.canvas` | #6B2C86 / #F4F2F6 **8.10** | #D5A9EA / #1A0F20 **9.44** | 4.5 |
| Bağlantı / yüzey | `text.link` / `bg.surface` | #6B2C86 / #FFFFFF **9.01** | #D5A9EA / #271930 **8.43** | 4.5 |
| Aşım, eksi / zemin | `text.danger` / `bg.canvas` | #B3301F / #F4F2F6 **5.62** | #FF9C8D / #1A0F20 **9.17** | 4.5 |
| Aşım, eksi / yüzey | `text.danger` / `bg.surface` | #B3301F / #FFFFFF **6.25** | #FF9C8D / #271930 **8.20** | 4.5 |
| Uyarı metni | `text.warning` / `bg.surface` | #7A5600 / #FFFFFF **6.65** | #FFCF5C / #271930 **11.30** | 4.5 |
| Olumlu metin | `text.success` / `bg.surface` | #14684A / #FFFFFF **6.76** | #7FD6AC / #271930 **9.56** | 4.5 |
| Olumlu metin / zemin | `text.success` / `bg.canvas` | #14684A / #F4F2F6 **6.07** | #7FD6AC / #1A0F20 **10.69** | 4.5 |
| Hata bandı | `text.onDangerSoft` / `bg.dangerSoft` | #7C1F12 / #FFE2DC **8.32** | #FFD5CD / #4F211F **9.97** | 4.5 |
| Uyarı bandı | `text.onWarningSoft` / `bg.warningSoft` | #5C4200 / #FFEFC6 **8.24** | #FFE4A6 / #45350F **9.55** | 4.5 |
| Başarı bandı | `text.onSuccessSoft` / `bg.successSoft` | #0F4A34 / #D9F0E3 **8.55** | #C3ECD6 / #17402F **9.00** | 4.5 |
| Devre dışı (WCAG muaf; okunur kalsın) | `text.disabled` / `bg.disabled` | #74687C / #E9E4EC **4.18** | #A090AA / #38274A **4.54** | 3 |
| Etkin sekme etiketi | `text.onNav` / `bg.nav` | #2A1733 / #FFFFFF **16.55** | #F5F0F7 / #271930 **14.74** | 4.5 |
| Pasif sekme etiketi | `text.onNavMuted` / `bg.nav` | #665870 / #FFFFFF **6.57** | #B9ABC1 / #271930 **7.62** | 4.5 |
| Basılı sekme etiketi | `text.onNav` / `bg.navActive` | #2A1733 / #E9E4EC **13.22** | #F5F0F7 / #38274A **12.00** | 4.5 |
| Tempo alanı metni / gök | `pace.ink` / `pace.calm` | #2A1733 / #A9DAF3 **11.04** | #2A1733 / #A9DAF3 **11.04** | 4.5 |
| Tempo alanı metni / safran | `pace.ink` / `pace.fast` | #2A1733 / #FFCF5C **11.30** | #2A1733 / #FFCF5C **11.30** | 4.5 |
| Tempo alanı metni / nar | `pace.ink` / `pace.over` | #2A1733 / #FF9484 **7.74** | #2A1733 / #FF9484 **7.74** | 4.5 |
| Tempo alanı ikincil metni / gök | `pace.inkMuted` / `pace.calm` | #4A3355 / #A9DAF3 **7.39** | #4A3355 / #A9DAF3 **7.39** | 4.5 |
| Tempo alanı ikincil metni / safran | `pace.inkMuted` / `pace.fast` | #4A3355 / #FFCF5C **7.56** | #4A3355 / #FFCF5C **7.56** | 4.5 |
| Tempo alanı ikincil metni / nar | `pace.inkMuted` / `pace.over` | #4A3355 / #FF9484 **5.18** | #4A3355 / #FF9484 **5.18** | 4.5 |
| Bugün çubuğu: dolu / boş | `pace.ink` / `pace.fill` | #2A1733 / #FFFFFF **16.55** | #2A1733 / #FFFFFF **16.55** | 3 |
| Gerçekleşen çizgi | `chart.actual` / `bg.surface` | #2A1733 / #FFFFFF **16.55** | #F5F0F7 / #271930 **14.74** | 3 |
| Plan çizgisi | `chart.plan` / `bg.surface` | #1F8FC2 / #FFFFFF **3.64** | #5FB4E0 / #271930 **7.17** | 3 |
| Bu hızla çizgisi | `chart.pace` / `bg.surface` | #7A3E93 / #FFFFFF **7.15** | #A86FC4 / #271930 **4.52** | 3 |
| Sıralı çubuk / iz | `chart.barFill` / `chart.barTrack` | #7A3E93 / #E9E4EC **5.71** | #A86FC4 / #3E2D4A **3.42** | 3 |
| Sıralı çubuk / yüzey | `chart.barFill` / `bg.surface` | #7A3E93 / #FFFFFF **7.15** | #A86FC4 / #271930 **4.52** | 3 |
| Sabit gider dilimi | `chart.fixed` / `bg.surface` | #7A3E93 / #FFFFFF **7.15** | #A86FC4 / #271930 **4.52** | 3 |
| Değişken gider dilimi | `chart.variable` / `bg.surface` | #C98500 / #FFFFFF **3.07** | #C48A1C / #271930 **5.52** | 3 |
| İsteğe bağlı gider dilimi | `chart.discretionary` / `bg.surface` | #1F8FC2 / #FFFFFF **3.64** | #3E9BCB / #271930 **5.33** | 3 |
| Birikim basamağı | `chart.goal` / `bg.surface` | #1F8FC2 / #FFFFFF **3.64** | #5FB4E0 / #271930 **7.17** | 3 |
| Alacaklı çubuğu | `chart.owed` / `bg.surface` | #1F8FC2 / #FFFFFF **3.64** | #5FB4E0 / #271930 **7.17** | 3 |
| Borçlu çubuğu | `chart.owes` / `bg.surface` | #D9503F / #FFFFFF **4.06** | #F0806F / #271930 **6.33** | 3 |
| Giriş alanı kenarı | `border.control` / `bg.surface` | #857790 / #FFFFFF **4.17** | #8C7A98 / #271930 **4.22** | 3 |
| Odak halkası / zemin | `border.focus` / `bg.canvas` | #6B2C86 / #F4F2F6 **8.10** | #FFCF5C / #1A0F20 **12.65** | 3 |
| Odak halkası / yüzey | `border.focus` / `bg.surface` | #6B2C86 / #FFFFFF **9.01** | #FFCF5C / #271930 **11.30** | 3 |
| Odak halkası / özet bloğu | `border.focusOnHero` / `bg.hero` | #FFCF5C / #2A1733 **11.30** | #FFCF5C / #3B2449 **9.34** | 3 |
| + tuşu / sekme çubuğu | `bg.accent` / `bg.nav` | #2A1733 / #FFFFFF **16.55** | #F5F0F7 / #271930 **14.74** | 3 |
| Gün numarası / nakit çubuğu | `text.primary` / `calendar.cash` | #2A1733 / #A9DAF3 **11.04** | #F5F0F7 / #2F5268 **7.39** | 4.5 |
| Gün numarası / sonraki dönem çubuğu | `text.primary` / `calendar.cashNext` | #2A1733 / #D5CCDB **10.63** | #F5F0F7 / #4A3857 **9.37** | 4.5 |
| Bugün halkası / zemin | `calendar.today` / `bg.canvas` | #6B2C86 / #F4F2F6 **8.10** | #FFCF5C / #1A0F20 **12.65** | 3 |
| Seçili gün / zemin | `calendar.selected` / `bg.canvas` | #2A1733 / #F4F2F6 **14.88** | #F5F0F7 / #1A0F20 **16.49** | 3 |
| Fatura işareti | `marker.bill` / `bg.canvas` | #B3301F / #F4F2F6 **5.62** | #FF9C8D / #1A0F20 **9.17** | 3 |
| Birikim işareti | `marker.savings` / `bg.canvas` | #1B6E96 / #F4F2F6 **5.08** | #5FB4E0 / #1A0F20 **8.02** | 3 |
| Maaş işareti | `marker.payday` / `bg.canvas` | #14684A / #F4F2F6 **6.07** | #7FD6AC / #1A0F20 **10.69** | 3 |
| Alacak işareti | `marker.receivable` / `bg.canvas` | #665870 / #F4F2F6 **5.91** | #B9ABC1 / #1A0F20 **8.52** | 3 |

Tabloda olmayan bir çift kullanılacaksa önce token dosyasındaki `a11y.pairs` listesine eklenir.

## 5. Yazı

| Rol | Aile | Ağırlık | Boyut / satır | Kullanım |
|---|---|---|---|---|
| `wordmark` | Barlow Condensed | 700 | 116 / 120 | Yalnızca karşılama ekranındaki marka adı. Yazı boyutu ayarıyla büyümez. |
| `hero` | Barlow Condensed | 700 | 88 / 88 | Bugün ekranının ana rakamı. Sistem yazı boyutuyla en fazla 1,3 kat büyür. |
| `display` | Barlow Condensed | 700 | 52 / 56 | Diğer ekranların özet tutarı |
| `title` | Barlow Condensed | 700 | 30 / 34 | Ekran başlığı |
| `state` | Barlow Condensed | 600 | 24 / 28 | Durum cümlesi |
| `heading` | Barlow Condensed | 600 | 22 / 26 | Bölüm başlığı |
| `amount` | Barlow Condensed | 600 | 20 / 24 | Liste tutarları |
| `body` | Barlow | 400 | 16 / 22 | Gövde |
| `bodyStrong` | Barlow | 600 | 16 / 22 | Vurgulu gövde |
| `label` | Barlow | 500 | 15 / 20 | Etiket, düğme |
| `caption` | Barlow | 500 | 13 / 17 | Açıklama, eksen |

- **Barlow Condensed** dar olduğu için büyük rakam küçük ekrana sığar; sayaç ve tabela yazısını andırır. **Barlow** gövde metnidir. İkisi de SIL Open Font License altındadır ve ₺ ile Türkçe glif denetiminden geçti.
- Tek duran rakam orantılı, alt alta okunan tablo sütunları `tabular-nums` yazılır. Eksi işareti U+2212'dir.
- Yazı %200'e kadar büyür. Ana rakam sığmazsa küçülür, kesilmez. Büyük harfli başlık ve orta noktayla birleştirilmiş açıklama kullanılmaz.

## 6. Ölçüler

- **Boşluk:** 0, 2, 4, 8, 12, 16, 20, 24, 32, 40, 48. Ekran yan boşluğu 20.
- **Kenar:** ince çizgi 1, denetim 1,5, odak ve seçili 2.
- **Yükselti:** yok.

| Rol | Değer | Nerede |
|---|---|---|
| `marker` | 3 | Grafik çubuğunun veri ucu; taban düz kalır. |
| `chip` | 8 | Çip ve rozet. |
| `control` | 12 | Giriş alanı, segment, simge karosu. |
| `key` | 14 | Tuş takımı ve + tuşu. |
| `card` | 20 | Kart |
| `hero` | 28 | Tempo alanının alt köşeleri. |
| `sheet` | 28 | Alt sayfanın üst köşeleri. |
| `pill` | 999 | Yalnızca anahtar ve seçim noktası. |

## 7. Hareket

Basma ve seçim 120 ms, geçişler 220 ms. Bugün'ün çubukları ekran açılırken bir kez yükselir (420 ms). Azaltılmış hareket açıksa grafik son hâliyle çizilir. Kendiliğinden yinelenen animasyon yoktur.

## 8. Yerleşim

- Sekme çubuğu alta oturur, tam genişliktedir ve içeriğin üstünü örtmez: Bugün, Analiz, +, Gruplar, Hedefler (ADR-012). Yükseklik 60 + alt güvenli alan; + tuşu 60×48.
- Bugün alanı ekranın üst kenarına ve durum çubuğunun altına uzanır; alt köşeleri 28 yuvarlaktır.
- 320pt genişlikte takvim hücresi 38pt'ye iner: WCAG 2.5.8 karşılanır, 44pt önerisi karşılanmaz.

## 9. Grafikler (`mobile/src/components/charts/`)

| Bileşen | Soru | Kural |
|---|---|---|
| `BeatStrip` | Hangi gün hızlandım? | Gün başına bir çubuk; veri `dailyRhythm`. Geçmiş dolu, bugün iki parçalı (harcanan ve kalan), gelecek günlerde yalnızca pay çizgisi. Dokunarak ya da sürükleyerek gün okunur. |
| `BalanceChart` | Param dönem sonunda nereye iner? | Gerçek dolgu + çizgi, plan düz, "bu hızla" kesikli. Dönem sonu değerleri çizginin ucunda yazar; sıfırın altı ayrı çizgiyle gösterilir. Tablo görünümü vardır. |
| `SplitBar` | Gelirim nereye gitti? | Tek yatay çubuk: sabit, değişken, isteğe bağlı, kalan. Her parçanın adı ve tutarı altında yazar. |
| `RankBar` / `CategoryRow` | En çok neye harcadım? | Tek renk, büyükten küçüğe. |
| `ProgressBar` | Plana göre neredeyim? | İşaret çizgisi dönemin bugünüdür. |
| `WeekdayBars` | Hangi gün daha çok harcıyorum? | En az 14 kayıtlı gün varsa görünür. |
| `GoalSteps` | Hedefe ne kadar kaldı? | On basamak; her biri %10. Yüzde yanında yazar. |
| `BalanceBar` | Grupta kim alacaklı? | Ortadan iki yana: alacak sona, borç başa doğru. |

Ortak kurallar: tek eksen; veri ucu 3pt yuvarlak, taban düz; metin grafik rengini giymez; her grafiğin tek cümlelik erişilebilirlik özeti vardır; `BeatStrip` ve `BalanceChart` ekran okuyucuda artır/azalt ile gün gün gezilir.

## 10. Diğer bileşenler

| Bileşen | Kural |
|---|---|
| `Screen` | Güvenli alan ve kaydırma. `field` verilirse üstte tempo alanı çizer. |
| `Section` | `heading` başlık + içerik. Etiket ya da numara eklemez. |
| `Card` | Beyaz yüzey, 20 köşe. Yalnızca grafik ve özet. |
| `RowList` / `Row` | Kartsız liste; üstte, altta ve satır arasında ince çizgi. En az 60 yükseklik. Özel satırlar `useRowStyle()` kullanır. |
| `Button` | Hap biçimi, en az 56 yükseklik (metin düğmesi 44). Birincil mürekkep dolgu, ikincil çerçeveli. Renkli alanda `onField`: ikincil beyaz dolgu olur. Silmede `danger` (metin düğmesi). |
| `Chip` | 8 köşe; seçilince dolu. Kategori çiplerinde simge bulunur. |
| `IconTile` | 40pt gömük kare içinde simge. Büyük yazıda gizlenir. |
| `Banner` / `Badge` | `*Soft` zemin + `on*Soft` metin + sözcük. |

## 11. Erişilebilirlik

- [x] Kontrast 112 çift (§4).
- [x] Renk tek başına anlam taşımaz.
- [x] Dokunma hedefi iOS 44pt, Android 48dp.
- [x] Grafiklerin metin özeti ve gün gün okuması var.
- [ ] VoiceOver ve TalkBack sırası gerçek cihazda doğrulanmadı (Simulator'da VoiceOver yok).
- [ ] Sağdan sola yerleşim: yalnızca yönden bağımsız stil zorunlu (lint); ekranlar RTL'de denenmedi.

## 12. Arşiv önizlemesi

[`design/preview/`](../design/preview/) klasörü eski Gelgit yönünün tarayıcı önizlemesidir ve **uygulamanın bugünkü görünümünü göstermez**. Verisi motordan üretildiği için testleri çalışmaya devam eder (`npm run preview:serve`, `preview:build`, `preview:screens`). Uygulamanın güncel kareleri `mobile/screenshots/ios/` altındadır.

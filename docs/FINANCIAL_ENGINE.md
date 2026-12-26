# Finansal Hesaplama Motoru

> Paket: `packages/financial-engine` (`@tempo/financial-engine`). Saf TypeScript, sıfır çalışma zamanı bağımlılığı, deterministik.
> Çalıştırma: `npm run test:engine` (Vitest). Son durum (2026-12-04): 13 test dosyası, 150 test, tümü geçiyor.

## 1. Tasarım ilkeleri

- **Para = tam sayı küçük birim** (`Minor`). Her aritmetik adımda güvenli tamsayı denetimi; ara çarpımlar `BigInt`.
- **Tarih = yerel takvim günü** (`'YYYY-MM-DD'`); saat dilimi yok, epoch-gün aritmetiği. Hafta pazartesi başlar.
- **Saf fonksiyonlar:** girdi kopyalanmaz/değiştirilmez; `today` her zaman parametredir. Aynı girdi → aynı çıktı (cihazlar arası tutarlılık).
- **Hatalar tipli:** `EngineError` + `code` (ör. `UNBALANCED_TRANSACTION`, `OVERPAYMENT`).
- **Metin yok:** içgörüler kod + parametre döner; Türkçe metinler `i18n/tr.ts` içinde. Türkçe ek kuralı: sayıdan hemen sonra ek getirilmez ("₺90'ı" yerine "Kalan: ₺90").

## 2. Modüller

| Modül | Sorumluluk |
|---|---|
| `currency` | ISO 4217 kaydı (ADR-024): 155 aktif, 10 tarihî kod; `assertCurrency`, `assertSelectableCurrency`, `minorDigits` (asla varsayılan yok) |
| `money` | `allocate` (en büyük kalan), `mulDiv`, yuvarlama kipleri, `convert`, `parseMajor` ("1.234,56"), `formatMinor` ("₺1.234,56") |
| `fx` | Kur kaydı, iki yönlü dönüşüm, eskime, karışık para birimi değerlemesi, donmuş kaydedilmiş dönüşüm (ADR-029) |
| `date`, `recurrence` | Takvim aritmetiği, gün kırpma (31 → şubat sonu), iş günü kaydırma, tekrar kuralları |
| `cycle` | Maaş günü veya sabit uzunluklu dönemler; dönemin günü, kalan gün |
| `ledger` | Çift taraflı defter, işlem kurucuları, bakiyeler, dönem özeti, bütçe kayıtlarına dönüşüm, taksit yükümlülükleri |
| `budget` | Dönem planı, harcama sınıflandırma, harcanabilir tutarlar, kategori bütçeleri |
| `pace` | Harcama temposu |
| `projection` | Dönem sonu nakit tahmini |
| `insights` + `i18n/tr` | Öncelikli içgörüler ve Türkçe metin |
| `evaluate` | Hepsini tek çağrıda birleştirir (`evaluateCycle`) |
| `goals` | Hedef gereksinimleri, öncelik şelalesi, öneriler, ayrılmış para denetimi |
| `groups` | Bölüşüm, çoklu ödeyen, çoklu para birimi, bakiyeler, sadeleştirme |
| `debts` | Borç özeti, taksit planı, gecikme |
| `simulator` | Satın alma simülasyonu |
| `calendar` | Gün gün gerçek ve tahmini nakit |
| `series` | Dönem grafiği için günlük seri: gerçek, plan ve bu hızla (`cycleSeries`) |

## 3. Dönem planı

```
plannedIncome      = alınan gelir + beklenen kesin gelir (+ tahmini gelir, yalnızca açıksa)
commitmentsEff.    = Σ yükümlülük: ödendiyse max(plan, gerçek ödenen) · atlandıysa 0 · bekliyorsa plan
savingsReserved    = Σ max(planlanan birikim, yapılan katkı)
discretionaryPool  = plannedIncome − commitmentsEff. − savingsReserved      (negatifse "açık" planı)
```

Şartname örneği: 30.000 − 12.000 − 5.000 = **13.000 ₺** havuz; 30 günlük dönemde ilk gün **433,33 ₺** (`43_333` kuruş, aşağı yuvarlama).

## 4. Harcanabilir tutarlar

```
remainingPlan       = havuz − (bugünden önceki serbest harcama) − (bağlantısız zorunlu harcama)
remainingDays       = dönem sonuna kadar kalan gün (bugün dahil)
dailyAllowance      = ⌊ remainingPlan / remainingDays ⌋
leftToday           = dailyAllowance − bugünkü harcama
dailyFromTomorrow   = ⌊ (remainingPlan − bugünkü harcama) / (remainingDays − 1) ⌋
weeklyAllowance     = dailyAllowance × min(7, remainingDays)
funMoney            = isteğe bağlı (discretionary) sınıfa düşen pay
```

**Nakit sınırı:** plan, gerçek nakdi aşamaz.
`cashCapacityAfterToday = harcanabilir nakit + beklenen gelir − kalan nakit yükümlülükleri − kalan birikim − kart/kredi ödemeleri`.
Plan kapasiteyi aşarsa günlük tutar nakitten hesaplanır ve `limitedBy = 'cash'` olur (içgörü: `plan.cash_limited`). Negatif bakiyede günlük tutar 0'dır, negatif değer üretilmez.

Fazla harcama sonrası yeniden hesap (şartname): 11. günde 6.000 ₺ harcanmışsa → (13.000 − 6.000) / 20 = **350 ₺/gün**.

## 5. Harcama temposu

```
effectivePool  = havuz − tempo dışı (zorunlu) harcama
expectedByNow  = effectivePool × geçen gün / toplam gün     (veya gün ağırlıklı eğri)
ratio          = gerçek / beklenen
```

| Durum | Koşul (varsayılan eşikler) |
|---|---|
| `exceeded` (aşıldı) | gerçek > effectivePool |
| `below` (geride) | ratio < 0,85 |
| `on_pace` (planda) | 0,85 ≤ ratio ≤ 1,10 veya sapma ≤ 1 günlük tutar (gürültü bandı) |
| `above` (hızlı) | 1,10 < ratio ≤ 1,30 |
| `at_risk` (risk altında) | ratio > 1,30 **veya** toparlanma günlüğü < orijinal günlüğün %50'si |

Yumuşatma: ilk 3 gün `at_risk` gösterilmez (`above`'a iner). Tüm eşikler `PaceThresholds` ile yapılandırılabilir.
Çıktılar: toparlanma günlüğü (`recoveryDaily`), mevcut hızla dönem sonu, tahmini aşım, esneklik (`flex`).
Şartname örneği: 10 günde 4.000 yerine 6.000 → `at_risk`; kalan 20 günde **300 ₺/gün** ile toparlanır.

## 6. Dönem sonu tahmini

```
base           = nakit + beklenen gelir − kalan nakit yükümlülükleri − kalan birikim − kart/kredi ödemeleri
atPlan         = base − kalan planlı harcama
atCurrentPace  = base − ortalama günlük harcama × kalan gün
ifReceivablesCollected = atCurrentPace + beklenen alacaklar      (ayrı satır, ana rakama eklenmez)
```

### 6.1 Günlük dönem serisi (`cycleSeries`)

Bugün ekranındaki bakiye grafiği (`BalanceChart`) bu seriyi çizer; ara değer uydurulmaz. Her dönem günü için:

```
freeToday   = allowance.cashCapacityAfterToday                       (bugün sonu serbest nakit)
opening     = freeToday + bugüne kadar tempoya sayılan harcama + tempo dışı harcama
actual[d]   = opening − d gününe kadarki bağlantısız harcama           (yalnızca geçmiş ve bugün)
plan[d]     = opening − d'ye kadar tempo dışı − mulDiv(max(0, effectivePool), ağırlık[≤d], toplam ağırlık)
pace[d]     = freeToday − ortalama günlük harcama × (d − bugün)          (yalnızca bugün ve sonrası)
```

- `plan`, `pace.expectedByNow` ile aynı eğriyi kullanır; gün ağırlıkları (`dayWeights`) varsa onlara uyar.
- Her nokta `phase` taşır: `past`, `today` veya `future`. Arayüz geçmişi "gerçek", geleceği "tahmin" diye etiketler.
- Negatif değerler kesilmez: grafik sıfır çizgisini ayrıca gösterir ve tutarı `−₺…` diye yazar.
- `spendableCash` yoksa `null` döner.
- Test: `series.test.ts` (7 test). Örnek senaryoda 21 Aralık planı +₺1.240,00, bu hızla −₺1.009,94'tür. Bu değerler `projection` çıktısıyla aynıdır.

### 6.2 Günlük vuruş (`dailyRhythm`) ve hafta günü ortalaması (`weekdayAverages`)

Bugün ve Analiz ekranlarındaki çubuklar bu işlevlerden gelir. Yeni kural getirmezler: `evaluateCycle` toplamlarını günlere bölerler ve nakit bilgisi gerektirmezler.

- `days[]`: her dönem günü için `phase` (`past`, `today`, `future`), `judged` (tempoya sayılan harcama), `exempt` (tempo dışı) ve `plan` (birikimli plan eğrisinin o günkü adımı; yuvarlama farkı birikmez).
- `todayLimit − bugünkü harcama = allowance.leftToday`; `fromTomorrow = allowance.dailyFromTomorrow`; `max` grafik ölçeğidir.
- `weekdayAverages`: kaydedilen günlerin hafta gününe göre ortalaması. Harcamasız gün sıfır sayılır; hiç kaydedilmemiş hafta günü `null` döner.
- Test: `rhythm.test.ts` (9 test).

### 6.2 Kur ve karışık para birimi (`fx`)

- `convertWithSnapshot`: Aynı kur kaydı iki yönde de kullanılır. Ters yönde yuvarlanmış ters kur üretilmez; dönüşüm tek bölme ve tek half-even yuvarlamayla yapılır.
- `pickRate`: Değerleme anından önceki en yeni kaydı seçer. Sonraki kayıtları yok saydığı için geçmiş değerleme tekrarlanabilir.
- `classifyRate`: Kur eşikten eskiyse `stale` döner. Gelecekteki bir kur değerlemede kullanılırsa hata verir.
- `valueHoldings`: Para birimi başına kesin ara toplam alır, sonra her birini bir kez çevirir. Kur eksikse `total = null` olur ve `missing` listesi döner. Çapraz kur uydurulmaz.
- `bookConversion`: Donmuş kayıt üretir. Sonraki kurlar bu kaydı değiştirmez.
- `sumSameCurrency`: Farklı para birimi gelirse `CURRENCY_MISMATCH` hatası verir.

## 7. İçgörü öncelikleri

`plan.deficit` (100) > `pace.exceeded` (90) > `pace.at_risk` (80) > `plan.cash_limited` (70) > `pace.above` (60) > `category.exceeded` (55) > `spending.unplanned_essential` (50) > `category.warning` (45) > `pace.below` (40) > `pace.on_pace` (30).
Ana ekranda yalnızca en yüksek öncelikli içgörü öne çıkar; bildirimler ayrıca tekilleştirilir.
`category.warning` yüzdesi `mulDiv(harcanan, 100, limit, 'half_up')` ile hesaplanır (2026-12-04; önceden `Math.round` float kullanıyordu). Türkçe metinlerde "Tempon/temponu" yazımı düzeltildi.

## 8. Hedefler

- Gereksinim yukarı yuvarlanır (hedef hiçbir zaman kuruş eksik kalmaz). Aylık = kalan × 30,436875 / kalan gün (365,2425/12).
- Kapasite şelalesi: son tarihli hedefler önceliğe göre, sonra açık uçlu hedefler artan kapasiteyle.
- Durum: `complete`, `on_track`, `at_risk`, `off_track`, `unscheduled`; gecikme günü, olasılık sezgisi, öneri (ek aylık tutar, ulaşılabilir tarih, ulaşılabilir hedef).
- Ayrılmış para: aynı cüzdana ayrılan toplam, cüzdan bakiyesini aşarsa uyarı; harcanabilir = bakiye − ayrılmış.

## 9. Simülatör

Girdinin kopyası üzerinde çalışır (test: girdi değişmez). Nakit alım → harcanabilir nakit azalır; kartla alım → ödeme tarihi dönem içindeyse kart yükümlülüğü eklenir; taksitler gelecek aylara yayılır. Karar: `comfortable` / `tight` / `not_recommended`.

## 10. Test kapsamı (özet)

| Dosya | Kapsam |
|---|---|
| `money.test.ts` | Bölüşüm, yuvarlama, güvenli tamsayı, TR/EN ayrıştırma, biçimlendirme, kur |
| `calendar-math.test.ts` | Artık yıl, şubat, yıl geçişi, maaş günü 31, hafta sonu kaydırma, sabit dönem |
| `ledger.test.ts` | Tüm işlem türleri, kart + ekstre, döviz transferi, idempotens, ters kayıt, taksit |
| `budget.test.ts` | Şartname örneği, yeniden hesap, çift düşmeme, nakit sınırı, negatif bakiye, düzensiz gelir, şubat |
| `pace.test.ts` | 5 durum, gürültü bandı, yumuşatma, toparlanma eşiği, özel eşik, ağırlıklı eğri |
| `goals.test.ts` | Gereksinimler, şelale, açık, öneriler, ayrılmış para |
| `groups.test.ts` | Şartname örneği, tüm bölüşüm yöntemleri, çoklu ödeyen, sadeleştirme, çoklu para birimi, bütçe |
| `debts-sim-calendar.test.ts` | Borç yaşam döngüsü, fazla ödeme, taksit FIFO, simülatör, takvim |
| `invariants.test.ts` | 500'er rastgele vaka: bölüşüm toplamı, grup bakiyesi = 0, sadeleştirme herkesi sıfırlar |
| `audit-phase1.test.ts` | AUDIT_2026-12 bulguları A1, A5, A6: ISO 4217 kaydı, uzun tatil penceresi, takvim ve taşma |
| `series.test.ts` | Günlük dönem serisi: uç değerler projeksiyonla aynı, gün ağırlıkları, tempo dışı harcama, ilk gün |
| `fx.test.ts` | TRY/USD/EUR/MKD, JPY/KRW, KWD/BHD, ters yön, half-even, eskime, eksik kur, tarihî değişmezlik, çok para birimli gezi |
| `prototype-scenario.test.ts` | Tasarım önizlemesindeki ana rakamlar |

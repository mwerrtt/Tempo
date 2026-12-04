# Tempo — Ürün Gereksinimleri

> Kaynak: ana şartname (§5–§23). Bu belge şartnameyi uygulanabilir, test edilebilir gereksinimlere çevirir.
> Kimlik biçimi: `FR-<modül>-<no>` (işlevsel), `NFR-<no>` (işlevsel olmayan). Faz numaraları [ROADMAP.md](ROADMAP.md) ile aynıdır.
> Durum ve önceliklendirme için [FEATURE_MATRIX.md](FEATURE_MATRIX.md), akışlar için [USER_FLOWS.md](USER_FLOWS.md).

## 1. Kapsam ilkeleri

- Tempo para tutmaz, para transferi yapmaz; bir **planlama ve kayıt aracıdır**.
- Banka bağlantısı olmadan tüm çekirdek işlevler çalışır. Doğrulanmamış banka entegrasyonu, banka şifresi toplama yoktur.
- İlk sürüm Türkçedir; tüm metinler i18n anahtarlarıyla yazılır. Uzun vadeli hedef altı dil (`tr`, `en`, `zh-Hans`, `hi`, `es`, `ar`) ve ayrı bir uluslararası sürümdür (ADR-028).
- Kullanıcının kendi finansal kayıtlarına erişim hiçbir zaman ücretli olmaz.
- Örnek kişi adları (şartnamedeki Ahmet, Oğuz vb.) yalnızca senaryodur; kodda sabit değer olarak yer almaz.

## 2. Kayıt ve onboarding (§5)

| ID | Gereksinim | Kabul ölçütü |
|---|---|---|
| FR-ONB-1 | İlerlemeli, adım adım onboarding; hiçbir adım uzun form değildir. | Her ekranda en fazla 1–2 soru; "Atla" her adımda var. |
| FR-ONB-2 | Sorulabilecek bilgiler: hitap adı, para birimi, düzenli gelir ve türü, maaş günü, ek gelirler, mevcut para, düzenli ödemeler (kira, aidat, faturalar), mevcut borçlar, birikim hedefleri, finansal öncelikler. | Yalnızca hitap ve para birimi zorunlu; diğerleri sonradan tamamlanabilir. |
| FR-ONB-3 | Öğrenci, maaşlı, serbest çalışan, düzensiz gelirli ve henüz geliri olmayan kullanıcı desteklenir. | Gelir türü seçimi dönem tipini (maaş günü / sabit uzunluk) ve tahmini gelir davranışını belirler. |
| FR-ONB-4 | Gelirin her ay aynı olduğu varsayılmaz. | Gelir kaynağında "kesin / tahmini" ayrımı; tahmini gelir varsayılan olarak bütçeye girmez. |
| FR-AUTH-1 | E-posta ile kayıt/giriş, şifre sıfırlama. | Supabase Auth; e-posta doğrulama akışı. |
| FR-AUTH-2 | Sign in with Apple ve Google. | Dış servis yapılandırması tamamlanmadan buton gösterilmez (feature flag). Google sunulursa Apple zorunludur (App Store 4.8). |
| FR-AUTH-3 | Biyometrik uygulama kilidi ve güvenli oturum. | Face ID / Touch ID / cihaz kodu; arka plandan dönüşte yapılandırılabilir zaman aşımı. |

## 3. Ana ekran (§6)

| ID | Gereksinim | Kabul ölçütü |
|---|---|---|
| FR-HOME-1 | İlk bakışta: bugün harcanabilir tutar, tempo durumu, gerçek nakit. | Bu üç bilgi ilk ekranda, kaydırmadan görünür. |
| FR-HOME-2 | Dönem geliri, harcaması, birikime ayrılan, nereye gittiği (kategori). | Dokununca ilgili işlemlere gider. |
| FR-HOME-3 | Yaklaşan ödemeler, dönem sonu tahmini, alacaklar/borçlar özeti. | Tahmin "gerçek" ve "tahmini" olarak ayrı etiketlenir. |
| FR-HOME-4 | Kişiselleştirilmiş, suçlamayan öneriler (motor içgörüleri). | En fazla 1 öne çıkan öneri; kalanı ayrıntıda. |
| FR-HOME-5 | Net görsel hiyerarşi; tüm bilgi aynı anda yığılmaz. | Tasarım incelemesinde kart yığını yok, tek odak var. |

## 4. Gelir ve gider (§7)

| ID | Gereksinim | Kabul ölçütü |
|---|---|---|
| FR-TX-1 | Hızlı ekleme: tutar → kategori → kaydet. | Varsayılanlarla en fazla 3 dokunuş; çevrimdışı çalışır. |
| FR-TX-2 | Alanlar: tutar, tür, kategori/alt kategori, tarih, saat, açıklama, cüzdan, ödeme yöntemi (cüzdan), tekrar, etiketler, fiş fotoğrafı, isteğe bağlı konum. | Fotoğraf ve konum isteğe bağlı; konum yalnızca açık izinle. |
| FR-TX-3 | Varsayılan kategoriler şartname §7 listesi; kullanıcı oluşturur, düzenler, arşivler. | Varsayılanlar `system_key` ile yerelleştirilir; arşivlenen kategori geçmişte kalır. |
| FR-TX-4 | Gelir, gider, transfer, borç verme, borç alma, geri ödeme, iade muhasebede ayrıdır. | [ACCOUNTING_RULES.md](ACCOUNTING_RULES.md) kuralları ve testleri. |
| FR-TX-5 | Tekrarlayan işlemler otomatik oluşturulur ve kullanıcı onayına sunulur. | Onaylanmamış taslak gerçek bakiyeyi değiştirmez; idempotent anahtarla çift oluşmaz. |
| FR-TX-6 | Düzenleme ve silme. | Arka planda ters kayıt + yeni kayıt; geçmiş değiştirilmez. |

## 5. Cüzdanlar (§8)

| ID | Gereksinim | Kabul ölçütü |
|---|---|---|
| FR-WAL-1 | Nakit, banka, kredi kartı, birikim, dijital cüzdan, döviz hesabı, özel hesap. | Döviz hesabı = varsayılan para biriminden farklı para birimli cüzdan. |
| FR-WAL-2 | Hesaplar arası transfer gelir/gider sayılmaz. | Test: transfer sonrası dönem gelir/gider değişmez. |
| FR-WAL-3 | Kart harcaması + ekstre ödemesi iki kez gider sayılmaz. | Harcama gider; ekstre ödemesi transfer. |
| FR-WAL-4 | Kredi kartı: limit, kullanılan limit, ekstre kesim günü, son ödeme günü, taksit, ekstre bakiyesi, gelecek yükümlülükler. | Taksitler sonraki dönemlerin yükümlülüğüne dönüşür ("spread" politikası). |

## 6. Finansal hesaplama motoru (§9) ve harcama temposu (§10)

Ayrıntılar: [FINANCIAL_ENGINE.md](FINANCIAL_ENGINE.md).

| ID | Gereksinim | Kabul ölçütü |
|---|---|---|
| FR-ENG-1 | Bağımsız, deterministik, test edilebilir motor (`packages/financial-engine`). | Sıfır çalışma zamanı bağımlılığı; `today` dışarıdan verilir. |
| FR-ENG-2 | Para tam sayı küçük birimde (kuruş). | Float yasak; güvenli tamsayı denetimi. |
| FR-ENG-3 | Hesaplananlar: gerçek nakit, serbest bütçe, günlük/haftalık harcanabilir, kategori bütçeleri, eğlence parası, dönem sonu tahmini, tempo, hedef olasılığı, nakit akışı. | Şartname örneği (30.000 / 12.000 / 5.000 → 433,33) testte. |
| FR-ENG-4 | Fazla harcamada kalan günlere yeniden dağıtım; zorunlu giderler, birikim ve önceden sayılan giderler iki kez düşülmez. | İlgili testler `budget.test.ts`. |
| FR-ENG-5 | Maaş dönemleri, farklı ay uzunlukları, düzensiz gelir, gelecek ödemeler, çoklu hedef. | Şubat, artık yıl, yıl geçişi, hafta sonu kaydırma testleri. |
| FR-ENG-6 | Gerçek ve tahmini durum açıkça ayrılır. | Alacaklar ana rakama eklenmez; ayrı satır. |
| FR-PACE-1 | Durumlar: geride, planda, hızlı, risk altında, aşıldı. | Eşikler yapılandırılabilir; varsayılanlar belgeli. |
| FR-PACE-2 | Uyarı somut düzeltme planı içerir ("yarından itibaren günlük ₺X"). | İçgörü şablonları Türkçe, suçlamayan dil. |
| FR-PACE-3 | Sağlık, kira, acil giderler eğlenceyle aynı muamele görmez. | `paceExempt` ve bağlı yükümlülükler tempoyu etkilemez. |

## 7. Borç ve alacak (§11)

| ID | Gereksinim | Kabul ölçütü |
|---|---|---|
| FR-DEBT-1 | Kayıt: kişi, tür, tutar, para birimi, oluşturma ve vade tarihi, açıklama, kalan, durum. | `debts` tablosu + motor `summarizeDebt`. |
| FR-DEBT-2 | İşlemler: verme, alma, tam/kısmi ödeme, vade uzatma, taksit, hatırlatma, gecikme, geçmiş, kapatma. | Fazla ödeme reddedilir (motor + DB tetikleyicisi). |
| FR-DEBT-3 | Verilen borç nakitten düşer ama tüketim harcaması değildir; alacak gerçekleşene kadar kullanılabilir bakiyeye eklenmez; geri ödeme gelir değildir. | Defter testleri. |
| FR-DEBT-4 | Karşı tarafın isteğe bağlı onayı. | V2: hesaplar arası bağlantı gizlilik incelemesinden sonra. |

## 8. Ortak harcamalar ve gruplar (§12)

Ayrıntılar: [GROUP_EXPENSES.md](GROUP_EXPENSES.md).

| ID | Gereksinim | Kabul ölçütü |
|---|---|---|
| FR-GRP-1 | Grup türleri: tatil, ev arkadaşları, çift, aile, restoran, ortak alışveriş, etkinlik, iş seyahati. | `groups.kind`. |
| FR-GRP-2 | Grup alanları: ad, açıklama, kapak görseli, başlangıç/bitiş, tahmini bütçe, para birimi, üyeler. | Şemada mevcut. |
| FR-GRP-3 | Davet bağlantısı: tahmin edilemez, iptal edilebilir, süreli, kullanım sınırlı. | Yalnızca sha256 özeti saklanır; testli. |
| FR-GRP-4 | Uygulaması olmayan kişi için kurulum sonrası gruba katılma (ertelenmiş derin bağlantı). | Universal Link → mağaza → ilk açılışta token panodan değil, kullanıcı onayıyla girilir/okunur ([USER_FLOWS.md](USER_FLOWS.md) Akış 4). |
| FR-GRP-5 | Gider ekleme/düzenleme/silme, ödeyen seçimi, çoklu ödeyen, eşit/yüzde/tutar/pay bölüşümü, seçili üyeler, çoklu para birimi, grup ve kişi bütçesi. | Motor + `save_group_expense` RPC + testler. |
| FR-GRP-6 | Kim kime ne kadar borçlu; borç sadeleştirme; ödeme işaretleme ve onayı; etkinlik geçmişi. | Mutabakat alıcı onayından sonra bakiyeyi değiştirir. |
| FR-GRP-7 | Kişisel bütçeye doğru yansıma: ödenen, kendi payı ve alacak ayrı hesaplanır; aynı gider iki kez kaydedilmez. | `groupShareTx`: pay gider, fark grup alacağı/borcu. |
| FR-GRP-8 | Üyeler birbirinin kişisel gelir, bakiye, özel gider ve hedeflerini asla göremez. | RLS testleri. |

## 9. Birikim hedefleri (§13)

| ID | Gereksinim | Kabul ölçütü |
|---|---|---|
| FR-GOAL-1 | Çoklu hedef; alanlar: ad, hedef tutar, birikmiş, başlangıç, son tarih, öncelik, otomatik plan, para birimi, görsel kimlik. | `goals` + `goal_contributions`. |
| FR-GOAL-2 | Günlük/haftalık/aylık gereksinim; toplam gereksinim; kapasite aşımında açık uyarı ve öneriler (tarih, öncelik, tutar). | `evaluateGoals` testleri. |
| FR-GOAL-3 | Bir hedefe ayrılan para başka hedef için de kullanılabilir sayılmaz; ayrılmış (earmark) ile gerçekten aktarılmış para ayrı modellenir. | `checkEarmarks`, `availableToSpend`. |

## 10. Takvim (§14), simülatör (§15), analiz (§16)

| ID | Gereksinim | Kabul ölçütü |
|---|---|---|
| FR-CAL-1 | Maaş, fatura, kira, aidat, kart ödemesi, abonelik, alacak/borç vadesi, tatil, planlı gider, birikim günleri. | `buildCalendar` işaretleri. |
| FR-CAL-2 | Günlük/haftalık/aylık görünüm; gelecek güne dokununca tahmini giriş, çıkış, nakit. | Geçmiş günler yalnızca gerçek veri; belirsiz alacak tahmine girmez. |
| FR-SIM-1 | "Bugün ₺X harcarsam?" → günlük bütçe, dönem sonu, hedeflere etkisi, gecikme süresi, zorunlu giderler, risk değişimi. | `simulatePurchase`; gerçek kayıt değişmez (test). |
| FR-SIM-2 | Sonuçtan planlı gider oluşturma. | Kullanıcı onayıyla `commitments`/planlı kalem. |
| FR-ANL-1 | Günlük/haftalık/aylık/yıllık harcama, kategori, aydan aya değişim, gelir-gider, birikim oranı, zorunlu gider oranı, eğlence oranı, en çok harcanan, tekrarlayan, nakit akışı, dönem sonu tahmini, ortak harcama geçmişi. | Her grafik dokunulduğunda ilgili işlemleri açar. |
| FR-ANL-2 | CSV dışa aktarma; sonra Excel ve PDF. | Faz 3: CSV; Faz 7: XLSX/PDF. |

## 11. Bildirimler (§18)

| ID | Gereksinim | Kabul ölçütü |
|---|---|---|
| FR-NOT-1 | Türler: borç/alacak vadesi, gecikme, fatura, tempo, kategori bütçesi, hedef başarısı, grup gideri/daveti/borcu, maaş günü, haftalık özet. | Kullanıcı tür bazında açar/kapatır. |
| FR-NOT-2 | Aynı olay için tekrar bildirim yok; sessiz saatlere uyulur; dil kısa, doğal, yapıcı. | Olay anahtarıyla tekilleştirme; sessiz saat testi. |

## 12. Çevrimdışı ve senkronizasyon (§22)

| ID | Gereksinim | Kabul ölçütü |
|---|---|---|
| FR-OFF-1 | Çevrimdışı: gider/gelir kaydı, geçmiş, bütçe, hedef görüntüleme. | Yerel SQLite + giden kutusu (outbox). |
| FR-OFF-2 | Bağlantı dönünce güvenli senkron; çift kayıt yok. | İstemci UUID + idempotency anahtarı; DB testleri. |
| FR-OFF-3 | Çakışma politikası tanımlı; grup verisinde tutarlılık. | Grup giderinde sürüm (`version`) ile iyimser kilit → PT409; kullanıcıya çözüm ekranı. |
| FR-OFF-4 | Senkron durumu gerektiğinde gösterilir. | Bekleyen kayıt sayısı ve son senkron zamanı. |

## 13. Gelir modeli (§23)

- Ücretsiz: gelir/gider, temel tempo, borç/alacak, ortak harcama, temel hedefler, temel analiz.
- Olası premium: gelişmiş rapor, sınırsız OCR, gelişmiş senaryolar, temalar, gelişmiş widget, uzun geçmiş analizi, aile yönetimi.
- Mimari: yetkilendirme `entitlements` katmanı ile ileride eklenir; ilk fazda etkin değildir.

## 14. İşlevsel olmayan gereksinimler

| ID | Gereksinim | Ölçüt |
|---|---|---|
| NFR-1 | Doğruluk | Her hesaplama kuralı için otomatik test; rastgele değişmez (invariant) testleri. |
| NFR-2 | Performans | Soğuk açılış < 2 sn (orta seviye cihaz), hızlı ekleme sayfası < 300 ms, 60 fps liste kaydırma. |
| NFR-3 | Erişilebilirlik | WCAG 2.2 AA kontrast (açık ve koyu temada, token denetimiyle), Dynamic Type, VoiceOver/TalkBack etiketleri, 44×44 pt / 48 dp dokunma alanı, hareket azaltma, grafiklerde metin alternatifi; renk tek başına anlam taşımaz. |
| NFR-4 | Güvenlik | [SECURITY.md](SECURITY.md); RLS her tabloda; service role anahtarı istemcide yok. |
| NFR-5 | Gizlilik | [PRIVACY.md](PRIVACY.md); finansal veri üçüncü taraf yapay zekâya gönderilmez (açık rıza olmadan). |
| NFR-6 | Yerelleştirme | İlk sürüm tr-TR: `₺1.234,56`, `03.12.2026`, hafta pazartesi başlar. Mimari BCP 47 ve RTL'ye hazırdır; ayrıntı §15. |
| NFR-7 | Platform | iOS öncelikli; Android uyumlu (Expo SDK 58, yeni mimari). |
| NFR-8 | Sürdürülebilirlik | TypeScript strict; motor ve DB testleri CI'da; sürümlü migration'lar. |
| NFR-9 | Görünüm | Açık, koyu ve sistem tercihi; varsayılan sistem, kalıcı, ilk karede doğru tema (ADR-026). |

## 15. Uluslararasılaştırma ve çok para birimi (devam brifi 02)

| ID | Gereksinim | Kabul ölçütü | Faz |
|---|---|---|---|
| FR-I18N-1 | Kullanıcı metinleri anahtarlı katalogdan gelir; ilk katalog Türkçedir. | Bileşenlerde sabit Türkçe metin yok (lint); motor içgörü ve hataları kod + parametre döndürür. | 2 |
| FR-I18N-2 | Dil, bölge, saat dilimi ve raporlama para birimi ayrı ayarlardır. | Dil değişince para birimi değişmez; `profiles.locale` BCP 47 alt kümesini kabul eder (`zh-Hans`, `es-419`). | 2 |
| FR-I18N-3 | Tutar, tarih, sayı, çoğul ve rakam sistemi yerel ayara göre biçimlenir; ayrıştırma float kullanmaz. | Arapça-Hint rakamı, Hint gruplaması ve virgül/nokta ondalık testleri. | 2 (altyapı), 7 (matris) |
| FR-I18N-4 | Yerleşim RTL'ye hazırdır. | Mantıksal `start`/`end` stiller; yön simgeleri aynalanır; Arapça RTL ekran görüntüsü incelemesi. | 2 (altyapı), V2-i18n |
| FR-I18N-5 | Altı hedef dil: `tr`, `en`, `zh-Hans`, `hi`, `es`, `ar`. | Çeviri kapsamı %100, anadili konuşan kişinin incelemesi, glif denetimi. | V2-i18n |
| FR-CUR-1 | Yalnızca ISO 4217 aktif itibari paralar seçilebilir; hassasiyet kayıttan gelir. | Bilinmeyen kod reddedilir; 0/2/3 haneli paralar doğru; SQL ve motor kaydı aynı (test). | ✅ motor/DB |
| FR-CUR-2 | Her dönüşüm kur kaydı taşır: yön, kur, zaman, kaynak; kaydedilmiş değer sonradan değişmez. | Tarihî değişmezlik testi; kur değişince eski kayıt aynı. | 🧪 motor · 3 (şema) |
| FR-CUR-3 | Farklı para birimleri ham toplanmaz; konsolide değer "gösterge" etiketli, değerleme zamanlı; eksik kur toplamı boş bırakır. | `valueHoldings` testleri; arayüzde eksik/eski kur etiketi. | 🧪 motor · 6 (ekran) |
| FR-CUR-4 | Raporlama para birimi cüzdan, gider, grup, borç, hedef ve dil ayarlarından bağımsız seçilir; varsayılan TRY. | Değiştirmek hiçbir kaydı yeniden yazmaz. | 3 |
| FR-CUR-5 | Grup kendi para biriminde hesaplaşır; giderler farklı para birimlerinde olabilir. | TRY + EUR + MKD gezi senaryosu: bakiyeler kesin, toplam 0 (test). | 🧪 motor · 5 (ekran) |
| FR-CUR-6 | Kur sağlayıcısı yalnızca değerlendirme ve onaydan sonra eklenir; planlama kuru ile işlem kotasyonu ayrıdır. | Karşılaştırma belgesi (kapsam, MKD, sıklık, lisans, atıf, yedek). | 6–7 |

# Yol Haritası

> Her faz, **tamamlanma ölçütleri** doğrulanmadan kapanmaz (şartname §26). Durum: ✅ tamam · 🔄 sürüyor · ⏳ bekliyor · ⛔ engelli.
> Engeller ve günlük durum: [PROJECT_STATUS.md](../PROJECT_STATUS.md).

## Faz 0 — Araştırma ve hazırlık ✅

- [x] Geliştirme ortamı ve MCP bağlantıları analizi ([MCP_SETUP.md](MCP_SETUP.md))
- [x] Rakip ve tasarım araştırması ([MARKET_RESEARCH.md](MARKET_RESEARCH.md))
- [x] Ürün vizyonu, gereksinimler, özellik matrisi, akışlar, ekran envanteri
- [x] Finansal iş kuralları ([ACCOUNTING_RULES.md](ACCOUNTING_RULES.md), [FINANCIAL_ENGINE.md](FINANCIAL_ENGINE.md))
- [x] Teknik mimari ve şema taslağı
- [x] Finansal motor (Faz 4'ün hesap çekirdeği öne alındı) ve DB/RLS testleri
- [x] Xcode 27.2 ve iOS 26.1 simülatörleri kullanılabilir (2026-12-04). Simulator'da yalnızca tarayıcı önizlemesi denendi; yerel uygulama Faz 2'de.

**Tamamlanma ölçütleri:** tüm Faz 0 belgeleri var · motor ve DB testleri yeşil · engeller kayıtlı.

## Faz 1 — Marka, kullanıcı deneyimi ve bütünlük ✅ (ölçütler karşılandı; açık kalanlar aşağıda)

- [x] Üç özgün tasarım yönü, renk paletleri, tipografi, logo kavramları ([DESIGN_DIRECTIONS.md](DESIGN_DIRECTIONS.md))
- [x] Beş çekirdek ekranın görsel prototipi — 3 yön × 5 ekran, rakamlar motor testiyle doğrulanmış
- [x] Fontlarda ₺ ve Türkçe karakter doğrulaması
- [x] **Yön seçimi: Gelgit** (2026-12-04, ürün sahibi; ADR-019 kapandı, ADR-025). Pusula ve Metronom arşivde. **2026-12-25'te arayüz baştan yapıldı: Ritim (ADR-055); Gelgit de arşivde.**
- [x] Gelgit tasarım sistemi ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)), marka kuralları ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)), açık/koyu anlamsal token'lar (`design/tokens/gelgit.tokens.json`)
- [x] Kontrast denetimi: 100 çift (iki tema × 50; Ritim ile 112), WCAG AA, `npm test` içinde
- [x] Bağımsız önizleme (`design/preview/`): 5 çekirdek ekran + aylık özet, kategori analizi, cüzdanlar, borçlar, onboarding, ayarlar (tema seçici), bakiye alt sayfası; açık ve koyu; motorun günlük serisiyle grafik
- [x] Gerçek ekran görüntüleri: 27 tarayıcı karesi + iOS Simulator (Safari) kareleri
- [x] 38 ekranın düşük doğruluklu envanteri (önizlemenin "Envanter" görünümü, [SCREEN_INVENTORY.md](SCREEN_INVENTORY.md))
- [x] Uluslararasılaştırma ve kur kararları (ADR-028, ADR-029); ISO 4217 kaydı ve kur temelleri motorda (ADR-024, `fx.ts`)
- [x] Finansal bütünlük denetimi ve düzeltmeler ([AUDIT_2026-12.md](AUDIT_2026-12.md) A1–A6)
- [x] Gerçek Postgres'te RLS, yetki kataloğu ve eşzamanlılık doğrulaması: `npm run test:db:pg`, Postgres 16.14, 56 test (ADR-031)
- [x] Supabase HTTP katmanı yerel yığında doğrulandı (2026-12-04): GoTrue, PostgREST, Kong; 68 test, HTTP 12 (`npm run test:db:http`, AUDIT A7). Önceki `supabase start` takılmasının teşhisi AUDIT A7'de. Barındırılan projede tekrarı Faz 2 tamamlanma ölçütüdür.
- [ ] Durum ekranları (yükleniyor, hata, boş) — Faz 2'de bileşenlerle birlikte tasarlanır
- [x] Uygulama ikonu ve açılış görselleri — Faz 2 başında `design/tools/render-app-icons.mjs` ile marka SVG'lerinden üretildi (`mobile/assets/`, 5 PNG); diğer boyutları Expo derlemede üretir. Figma/Illustrator kaynak dosyası **yok** (gerekli de değil). Mağaza incelemesi Faz 7.
- [ ] Tıklanabilir prototip (akış 1, 2, 5) — önizlemede kısmi: onboarding, hızlı ekleme sayfası, tema seçimi. Kaydetme gibi veri değiştiren adımlar Faz 2–3'te gerçek uygulamada.

**Tamamlanma ölçütleri:** seçilen yön belgelenmiş ✓ · token'lar (renk, tip, boşluk, köşe, hareket; gölge bilerek yok) JSON ✓ · kontrast denetimi (AA) ✓ · 38 ekranın düşük doğruluklu envanteri ✓ · i18n/kur kararları kayıtlı ✓ · yüksek öncelikli bütünlük hataları düzeltilmiş ve testli ✓.

## Faz 2 — Uygulama temeli 🔄 (Faz 2.1 kullanıcı tarafından kabul edildi; Android, barındırılan Supabase, CI ve biyometri açık)

Giriş kapısı: Faz 1 ölçütleri ✓. Ayrıntı: [CHANGELOG.md](../CHANGELOG.md) "Faz 2.1".

**İnceleme noktası:** İlk inceleme (2026-12-04) Faz 2'nin henüz tamamlanmadığını belirledi; Faz 2.1 kalan ölçütleri ve inceleme bulgularını ele aldı. Kullanıcı Faz 2.1'i kabul edip Faz 3'ü başlattı; aşağıdaki açık maddeler Faz 2'nin "tamamlandı" işaretini bekletir.

- [x] `mobile/` Expo SDK 58 + Expo Router + TypeScript strict (ADR-032). Sürümler `npx expo install` ile seçildi, `expo-doctor` 20/20. iOS Simulator'da yerel Release derlemesi açıldı.
- [x] Token'ların koda aktarımı (`mobile/tools/generate-theme.mjs` → `tokens.generated.ts`, güncellik testi `npm test` içinde), `useTheme()`, ham renk ve yön bağımlı stil lint kuralları
- [x] Görünüm tercihi `system | light | dark`: kalıcı, ilk karede doğru tema, yerel yüzeyler uyumlu (ADR-026). Simülatörde kareler ve ekran kaydıyla doğrulandı. iOS açılış görseli cihaz temasını yaklaşık 50 ms izler (platform sınırı).
- [x] Gezinme mimarisi: `(auth)`, `(onboarding)`, `(app)` rota grupları ve `Stack.Protected` korumaları; Bugün sekmesi ve yüzen sekme çubuğu (yapılmamış sekmeler devre dışı); Ayarlar yığını (ADR-037)
- [x] Kayıt, giriş, çıkış ve 6 haneli e-posta koduyla parola sıfırlama; yerel Supabase yığınına bağlı (ADR-036, ADR-037). Apple/Google girişi yapılandırma sonrası (ADR-021)
- [x] Güvenli oturum: Keychain/Keystore'da parçalı depo, öndeyken belirteç yenileme, secret anahtar reddi
- [x] Yükleniyor, boş, başarı ve hata durumları: açılış ekranı oturum ve profil hazır olana dek, profil hatasında yeniden dene/çıkış, form doğrulama ve Türkçe sunucu hataları, sahte rakam yerine dürüst boş durum
- [ ] Türkçe anahtarlı çeviri kataloğu; motor içgörü/hataları kod + parametre ile arayüzde çevrilir (ADR-028) — kısmi: tüm arayüz metinleri `mobile/src/i18n/tr.ts` kataloğunda; kütüphane seçimi ve motor hata kodlarının çevirisi açık
- [x] Dil/bölge/saat dilimi/para birimi ayrı ayarlar: `profiles.locale/region/timezone/default_currency`, onboarding'de cihazdan önerilir, Ayarlar'dan değiştirilir (ADR-035). Arayüz dili V2'ye kadar yalnızca Türkçe; diğer diller devre dışı "V2" rozetiyle
- [ ] Mantıksal `start`/`end` stiller, RTL'ye hazır simge ve gezinme; kodda sabit para biçimi yok (motor + `Intl`) — kısmi: `left`/`right`/`marginLeft`… lint ile yasak, geri oku RTL'de aynalanır; para biçimi henüz ekranda yok
- [x] Para birimi seçiciler yalnızca ISO 4217 `active` kodları sunar (ADR-024): liste sunucudaki `currencies` tablosundan, sunucu ayrıca doğrular
- [x] Onboarding: iki adım (dil ve bölge → maaş günü ve hafta sonu kuralı), dönem önizlemesi motordan, tek RPC ile kayıt (ADR-035)
- [ ] Supabase projesi (AB bölgesi, ücretsiz katman — **onay gerekli**), migration'ların uygulanması; AUDIT A7 kapısının kapanması
- [ ] Biyometrik kilit (güvenli oturum tamam; biyometri ayrı karar)
- [ ] jest-expo bileşen testleri, Maestro ile ilk E2E — kısmi: 117 mobil test (Faz 3 sonunda), akışlar `expo-router/testing-library` ile; Maestro JDK 17 bekliyor
- [x] Faz 2 inceleme bulguları: kur zaman damgası doğrulaması, tema kaydı hatası, Node sürüm tutarsızlığı, motor ↔ SQL farkları (`voided`, ters kayıt kuralları, eşleşme testleri) — ADR-038

**Tamamlanma ölçütleri:** iOS Simulator'da kayıt → onboarding → ana ekran akışı çalışır ve ekran görüntüleriyle incelenmiştir ✓ (2026-12-04, yerel Supabase, `mobile/screenshots/ios/`) · açık/koyu/sistem tercihi yanıp sönmeden çalışır ✓ · Android emülatörde açılır ✗ (Android Studio ve JDK 17 yok) · RLS testleri gerçek Supabase'e karşı da geçer: yerel yığında ✓, barındırılan projede ✗ (ADR-008 onayı) · CI yeşil ✗ (CI yok).

## Faz 3 — Kişisel finans 🔄 (uygulandı 2026-12-05, kapanış kalite turu 2026-12-08; kabul incelemesi bekliyor)

Durum, kanıtlar ve açıklar: [PROJECT_STATUS.md](../PROJECT_STATUS.md).

- [x] Ön denetim: kalıcı ve kapalı hatalı parola kurtarma durumu, kesintiye dayanıklı parçalı güvenli depo, defterde türe göre anlamsal doğrulama (ADR-039, ADR-040)
- [x] Tipli veri katmanı, metin ↔ `BigInt` para sınırı, idempotent yazma, kullanıcıya özel önbellek (ADR-041, ADR-042)
- [x] Cüzdanlar (oluştur, yeniden adlandır, arşivle, geri al), açılış bakiyesi, kredi kartı ayrıntıları (borç, limit, kesim ve son ödeme günü)
- [x] Atlanabilir kurulum: gelir planı, sabit giderler, ilk cüzdan; plan oluşumlarının açılışla uzlaştırılması (ADR-043)
- [x] Gelir, gider, transfer, iade, kart borcu ödemesi; düzenleme = ters kayıt + yeni kayıt (tek işlem), silme = ters kayıt (ADR-040, ADR-044)
- [x] Kategoriler (oluştur/düzenle/arşivle/geri al); üst-alt ilişkisi arayüzde yok
- [ ] İşlem geçmişi, arama, filtre — kısmi: arama, tür süzgeci, sayfalama ve düzeltme izleri var; cüzdan/kategori/dönem süzgeçleri yalnızca cüzdan ayrıntısından ve Analiz'den gelir, ekranda serbest tarih ya da kategori seçici yok
- [ ] Fiş eki (Storage) — ertelendi; arayüzde düğme yok
- [x] Ana ekran (motorla canlı): günlük tutar, gerçek seriden grafik, tahminler, dönem özeti, döküm
- [x] Temel analizler + CSV dışa aktarma (ADR-045)
- [x] Para birimine özgü tutar girişi (üs kayıttan), döviz transferinde kur kaydı (yön, zaman, kaynak), elle kur girişi, SQL ters yön dönüşümü (ADR-041). Yabancı para gider/gelir için raporlama kuru sorulmaz; "kur eksik" gösterilir
- [x] Raporlama para birimi ayarı (varsayılan TRY); değiştirmek kayıtları yeniden yazmaz (HTTP testli)
- [x] Kart alışverişini taksitlendirme (ADR-049)
- [x] Kapanış kalite turu: iPhone SE'de küçük ekran (açık/koyu), %200 yazı, dokunma hedefleri, iOS'ta elle parola sıfırlama, oturum kalıcılığı, hesaplar arası yalıtım; bulunan sorunlar regresyon testiyle düzeltildi (ADR-048)
- [ ] VoiceOver ile okuma sırası ve odak — simülatörde yok, gerçek cihaz gerekir

**Tamamlanma ölçütleri:** şartname §25 senaryolarından gelir/gider ekleme, düzenleme, silme, transfer, kart ödemesi testleri geçer ✓ (`phase3-ledger.test.ts` üç arka uçta, `phase3-http.test.ts` yerel Supabase'te; Maestro E2E yok, JDK 17) · yerel ve sunucu bakiyeleri motorla aynı ✓ (`phase3-http.test.ts`, `cycleInput.test.ts`) · iPhone 17 Simulator'da yerel akışlar iki temada, kareler ve kısa kayıt ✓ · klavye ve büyük yazı (%200 dahil) ✓ · küçük ekran ✓ (iPhone SE, ADR-048) · parola sıfırlamanın iOS'ta elle denenmesi ✓ · VoiceOver ✗ (gerçek cihaz gerekir) · Android ✗ (Android SDK, emülatör ve JDK 17 yok).

> **2026-12-24:** Faz 4–8'in ilk sürüm kapsamı uygulandı. İşaretsiz maddeler ilk sürümde yok; gerekçe ve kalan işler [RELEASE_PLAN.md](RELEASE_PLAN.md) içinde.

## Faz 4 — Finansal hesaplama motoru (arayüz) 🟡

- [x] Motor çekirdeği (dönem, havuz, günlük/haftalık, tempo, tahmin, kategori bütçesi, nakit akışı)
- [x] Harcama planı ekranı ve uyarı eşiği (içgörü kartları yok)
- [ ] Tekrarlayan işlem onay akışı

**Tamamlanma ölçütleri:** ana ekran ve plan ekranındaki her rakam motor testleriyle eşleşen senaryolarla E2E'de doğrulanır · ay, yıl, şubat ve artık yıl geçişleri cihaz saatini değiştirerek test edilir.

## Faz 5 — Borçlar ve sosyal finans 🟡

- [x] Borç/alacak ekranları
- [x] Gruplar ve davet bağlantıları (uygulama yoksa kod elle yapıştırılır; ertelenmiş derin bağlantı yok)
- [x] Ortak giderler, sadeleştirme, ödeme onayı, etkinlik geçmişi
- [x] Veritabanında hız sınırlama
- [ ] Realtime güncellemeler (ekran açılınca ve elle yenilenir)
- [x] Çok para birimli grup giderleri: kaydedilmiş kur, sunucuda türetilen paylar, grup para biriminde hesaplaşma; çift sayım olmadığının testi

**Tamamlanma ölçütleri:** iki simülatörle (iki kullanıcı) davet → katılma → gider → hesaplaşma uçtan uca · yetkisiz erişim testleri gerçek Supabase'te geçer.

## Faz 6 — Hedefler ve gelişmiş özellikler 🟡

- [x] Birikim hedefleri, takvim (satın alma etkisi hızlı eklemede)
- [x] Yerel hatırlatıcılar
- [ ] Push bildirimleri
- [ ] Çevrimdışı kullanım (SQLite + outbox) ve senkron
- [ ] Abonelik takibi
- [ ] Çok para birimli raporlama, hedef ve tahmin ekranları: değerleme zamanı, eksik/eski kur etiketi (`valueHoldings`)
- [ ] İsteğe bağlı kur sağlayıcısı: lisanslı kaynakların karşılaştırılması (MKD kapsamı, sıklık, sınırlar, önbellek, atıf, yedek) → **onay gerekli**; çevrimdışıyken son kayıt + "eski" etiketi

**Tamamlanma ölçütleri:** uçak modunda gider ekle → bağlantı gelince tek kayıt oluşur (E2E) · aynı olay için ikinci bildirim gelmez.

## Faz 7 — Ürün kalitesi 🟡

- [ ] Görsel iyileştirme turu (simülatör ekran görüntüleriyle), performans profili
- [ ] Erişilebilirlik denetimi (VoiceOver, TalkBack, Dynamic Type)
- [ ] Güvenlik denetimi, Supabase danışman çıktıları sıfır
- [x] Veri indirme ve hesap silme (Edge Function yerine RPC, ADR-050)
- [ ] Fiziksel cihaz testleri
- [ ] Uluslararası arayüz test matrisi: sözde yerelleştirme, Arapça RTL, Çince/Devanagari glifleri, Arapça-Hint rakamları, Hint gruplaması, karışık yönlü tutar

**Tamamlanma ölçütleri:** kritik/yüksek hata yok · soğuk açılış ve kaydırma hedefleri tutturulmuş · a11y kontrol listesi tam.

## Faz 8 — Yayın hazırlığı 🟡

- [ ] TestFlight ve Play iç test kanalı (**onay gerekli**: Apple Developer, Google Play hesapları ücretlidir)
- [ ] Mağaza görselleri, tanıtım videosu
- [x] Aydınlatma metni ve kullanım koşulları yazıldı (**hukukçu incelemesi bekliyor**)
- [x] RELEASE_PLAN.md, STORE_LISTING.md, yayın denetimi, CI

**Tamamlanma ölçütleri:** PRIVACY.md'deki KVKK/GDPR maddeleri uzmanla doğrulanmış · mağaza incelemesine hazır yapı.

## V2-i18n — Uluslararası sürüm ⏳

Türkçe ilk sürümü geciktirmeyen ayrı bir sürüm (ADR-028).

- [ ] Altı hedef dil: `tr`, `en`, `zh-Hans`, `hi`, `es`, `ar` (sıralama Ethnologue'a göre yayından önce yeniden doğrulanır)
- [ ] Profesyonel çeviri ve anadili konuşan kişilerin incelemesi; çeviriye gerçek kullanıcı verisi gönderilmez
- [ ] RTL ve yazıya özgü font doğrulaması, bölgesel biçimler, mağaza yerelleştirmesi
- [ ] Hedef pazarlar için hukuk, gizlilik ve mağaza gereklilikleri yeniden değerlendirilir. Doğrulanmadan uyumluluk iddia edilmez.

## Sonraki sürümler (V2+)

Ayrıntılı gelecek fikirleri: [PRODUCT_BACKLOG.md](PRODUCT_BACKLOG.md) (merkezî kur API'si, tarihsel kurlar, altı dil, seyahat bütçeleri, fiş OCR, Tax Free tahmini, tanıtım videoları). Fiş OCR (cihaz üstü), doğal dil/sesli giriş, widget, Kısayollar, karşı taraf borç onayı, aile yönetimi (premium), gelişmiş raporlar.

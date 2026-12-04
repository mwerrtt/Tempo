# Test Planı

> İlke: uygulamanın açılması başarı ölçütü değildir. Her tamamlanan özellik gerçek testlerle doğrulanır; testler çalıştırılmadan başarı iddia edilmez.
> Komutlar: `npm test` (tasarım + motor + mobil + DB/PGlite) · `npm run test:db:pg` (DB testleri gerçek Postgres 16'da, Docker gerekir) · `npm run test:db:http` (DB ve HTTP testleri yerel Supabase yığınında, Docker gerekir) · `npm run typecheck` · `npm run lint` · `npm run preview:screens` (ekran görüntüleri).

## 1. Mevcut durum (2026-12-04)

| Paket | Araç | Test | Sonuç |
|---|---|---|---|
| `design/tools/check-tokens.mjs` | Node | 100 kontrast çifti (iki tema × 50) + anahtar eşleşmesi | ✅ geçti |
| `design/tools/*.test.ts` | Vitest 5 | 3 (önizleme verisi, token CSS'i ve mobil tema modülü güncel mi) | ✅ geçti |
| `packages/financial-engine` | Vitest 5 | 150 (13 dosya) | ✅ geçti |
| `supabase/tests` (varsayılan) | Vitest 5 + PGlite 0.6 (Postgres 17 WASM) | 53 geçti, 15 atlandı (6 dosya) | ✅ geçti; atlananlar gerçek sunucu ister |
| `supabase/tests` (`npm run test:db:pg`) | Vitest 5 + `pg` + Docker `postgres:16-alpine` (16.14) | 56 geçti, 12 atlandı (HTTP) | ✅ geçti; 8 ardışık eşzamanlılık koşusu kararlı |
| `supabase/tests` (`npm run test:db:http`) | Yerel Supabase yığını: Postgres 17.12, GoTrue 2.199, PostgREST 16.6, Kong 2.8.1 | 68 (HTTP 12 dahil) | ✅ geçti (AUDIT A7) |
| `mobile` | jest-expo 58 + RNTL 14 | 14 (5 dosya): tema, katalog, görünüm tercihi, ana ekran, gezinme | ✅ geçti |
| Lint | ESLint 9 + eslint-config-expo (`npm run lint`) | mobil; ham renk ve yön bağımlı stil yasağı | ✅ 0 sorun |
| Tip denetimi | TypeScript 6.0 strict | motor + DB + tasarım araçları + mobil | ✅ |
| iOS Simulator, yerel uygulama | Expo Release derlemesi, iPhone 17 (iOS 26.1) | ana ekran ve Görünüm; üç tercih × cihaz açık/koyu; iki soğuk açılış ekran kaydı; 61,5 sn altyazılı demo videosu (kapat-aç kalıcılığı dahil) | ✅ `mobile/screenshots/ios/` (8 kare + özet), `review/tempo-demo-ios.mp4` |

Faz 2 başında eklenen: mobil 14 test, tema modülü güncellik testi (1). Faz 1 tabanı: motor 113, DB 27. Artış: denetim regresyon testleri (AUDIT_2026-12), `series.test.ts` (7), `fx.test.ts` (14), `privileges.test.ts` (6), `concurrency.test.ts` (3, yalnızca gerçek sunucu), `http.test.ts` (12, yalnızca Supabase yığını).

## 2. Test seviyeleri

| Seviye | Kapsam | Araç | Faz |
|---|---|---|---|
| Birim | Motor fonksiyonları | Vitest | ✅ |
| Değişmez (property) | Bölüşüm toplamı, bakiye = 0, sadeleştirme | Vitest + deterministik PRNG | ✅ |
| Veritabanı | Kısıtlar, tetikleyiciler, RPC'ler | PGlite | ✅ |
| RLS güvenliği | Kişisel izolasyon, grup üyeliği, anon | PGlite ve Postgres 16 (rol + JWT taklidi) | ✅ |
| Yetki kataloğu | Her tabloda RLS, anon/authenticated yetkileri, RPC izin listesi, `search_path`; Supabase varsayılan yetkileri taklit edilir | `privileges.test.ts` (iki arka uç) | ✅ |
| Eşzamanlılık | İki bağlantıdan aynı anda idempotent istek | Postgres 16 (`concurrency.test.ts`) | ✅ |
| Entegrasyon | Motor ↔ DB (aynı senaryo iki tarafta) | PGlite | ✅ (bakiyeler, grup bakiyeleri) |
| Gerçek Supabase HTTP | GoTrue kaydı ve girişi, bozuk JWT, PostgREST rol geçişi, grup içi kişisel veri yalıtımı, davetler, hata eşlemesi (PT409 → 409) | Supabase CLI yığını (`http.test.ts`, `npm run test:db:http`) | ✅ yerel yığında; barındırılan proje onay bekliyor |
| Bileşen | Ekran ve bileşenler, durumlar | jest-expo + RNTL | ✅ temel (14 test); yükleniyor/hata/boş durumları bileşenlerle birlikte Faz 2'de |
| E2E | Kullanıcı akışları | Maestro | Faz 2 (Xcode 27.2 hazır; Maestro Java 17+ ister) |
| iOS Simulator | Görsel inceleme, ekran görüntüsü, soğuk açılış kaydı | Xcode 27.2 Simulator (iOS 26.1) | ✅ yerel uygulama (Release); simülatörde 2 hata bulundu ve testle kapatıldı (PROJECT_STATUS) |
| Tarayıcı önizlemesi | Tema, kontrast, dokunma hedefi, taşma, adsız denetim | Chrome + `window.tempoAudit()` + headless ekran görüntüsü | ✅ 24 kare + 3 dayanıklılık karesi |
| Android | Uyumluluk | Android Emulator | Faz 2 (Android Studio yok) |
| Performans | Açılış, kaydırma, motor süresi | Flashlight, profil | Faz 7 |
| Çevrimdışı / senkron | Outbox, idempotens, çakışma | Maestro (uçak modu) + birim | Faz 6 |
| Erişilebilirlik | Etiketler, kontrast, Dynamic Type | RNTL + manuel | Kontrast ✅ (token); önizlemede rol/etiket ✅; gerçek okuyucu Faz 2+ |
| Uluslararası arayüz | Sözde yerelleştirme, RTL, Çince/Devanagari, Arapça-Hint rakamı, Hint gruplaması, karışık yönlü tutar | Önizleme (sözde yerelleştirme + RTL ✅), RNTL + Maestro | Faz 7, V2-i18n |
| Kur ve para birimi | Kayıt, üsler, ters yön, eskime, eksik kur, tarihî değişmezlik | Vitest (`audit-phase1`, `fx`) | ✅ motor |
| Finansal doğruluk | Tüm hesaplama kuralları | Vitest | ✅ |

## 3. Şartname §25 senaryo izlenebilirliği

| Senaryo | Motor testi | DB testi | E2E (plan) |
|---|---|---|---|
| Gelir ekleme | ledger | personal: bakiye eşleşmesi | Faz 3 |
| Gider ekleme | ledger, budget | personal | Faz 3 |
| Gider düzenleme | ledger: ters kayıt | personal: değiştirilemezlik + ters kayıt | Faz 3 |
| Gider silme | ledger: ters kayıt | personal + audit-phase1: `voided_at` yazılamaz, ters kayıt zorunlu | Faz 3 |
| Hesaplar arası transfer | ledger | — | Faz 3 |
| Kart ekstre ödemesi | ledger: tek sayım | — | Faz 3 |
| Kısmi borç ödemesi | debts | personal: anapara sınırı | Faz 5 |
| Gecikmiş borç | debts | — | Faz 5 |
| Grupta eşit bölüşüm | groups | groups: motor = SQL | Faz 5 |
| Grupta eşit olmayan bölüşüm | groups (yüzde/tutar/pay) | groups: tutarsız yük reddi | Faz 5 |
| Çoklu ödeyen | groups | groups | Faz 5 |
| Grup hesaplaşması | groups: sadeleştirme | groups: onay akışı | Faz 5 |
| Çoklu birikim hedefi | goals | personal: çekme sınırı | Faz 6 |
| Bütçe aşımı | pace: exceeded, budget: kategori | — | Faz 4 |
| Negatif bakiye | budget: nakit sınırı | — | Faz 4 |
| Düzensiz gelir | budget: tahmini gelir | — | Faz 4 |
| Ay geçişi | calendar-math | — | Faz 4 |
| Yıl geçişi | calendar-math | — | Faz 4 |
| Şubat | calendar-math, budget | — | Faz 4 |
| Artık yıl | calendar-math | — | Faz 4 |
| Kur dönüşümü | money, groups, fx (TRY/EUR/MKD gezisi) | groups: kur ve pay türetme | Faz 5 |
| Tekrarlanan istek | ledger: idempotens | personal: id ve anahtar | Faz 6 |
| Başka kullanıcının verisine yetkisiz erişim | — | personal: RLS | Faz 5 |
| Grup verisine yetkisiz erişim | — | groups: dışarıdan/eski üye | Faz 5 |
| İnternet kaybı | — | — (idempotens hazır) | Faz 6 |

## 4. Test verisi politikası

- Yalnızca sentetik veri: `synthetic-N@example.test`, "Kullanıcı A" gibi nötr adlar.
- Gerçek kullanıcı verisi geliştirme ve testte kullanılmaz.
- Senaryo tutarları şartnamedeki örneklerden ve `test/fixtures.ts` ana ekran senaryosundan gelir. Üç tasarım yönündeki prototip rakamları aynı senaryodan hesaplanır ve `test/prototype-scenario.test.ts` ile doğrulanır; motor değişip bir rakam kayarsa bu test kırılır.
- Prototiplerdeki üye adları (Deniz, Ece, Bora) yalnızca tasarım tuvalindeki örnek içeriktir; kod ve testler nötr kimlikler (`me`, `m2`…) kullanır.

## 5. CI (Faz 2'de kurulacak)

GitHub Actions: `npm ci` → `npm run typecheck` → `npm run lint` → `npm test`; PR'larda zorunlu. Ayrı bir iş `npm run test:db:pg` çalıştırır; GitHub Linux koşucularında Docker hazır gelir. Üçüncü iş Supabase CLI ile `npm run test:db:http` çalıştırır.

## 6. Açık test borçları

- Motordaki `LedgerTransaction.voided` alanının sunucuda karşılığı yok (AUDIT A2c). Faz 2'de ya kaldırılacak ya da yalnızca taslaklarla sınırlanacak.
- HTTP testlerinin barındırılan projede de çalıştırılması (AUDIT A7, ADR-008 onayı). Yerel yığında geçti.
- Ters yön kur dönüşümünün SQL karşılığı ve motor ↔ SQL eşleşme testi (Faz 3, kur kaydı migration'ıyla).
- 320 pt takvim hücresi 38 pt (WCAG 2.5.8 geçer, HIG 44 pt geçmez). Faz 2'de hafta/liste görünümü ve testi.
- Yerel uygulamada VoiceOver sırası ve %200 yazı boyutu denenmedi (Faz 2, ekranlar çoğaldıkça).
- Android'de çalıştırılmadı: Android Studio ve JDK 17 yok.
- Maestro E2E akışı yok (JDK 17 gerekli).

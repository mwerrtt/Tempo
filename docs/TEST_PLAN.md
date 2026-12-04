# Test Planı

> İlke: uygulamanın açılması başarı ölçütü değildir. Her tamamlanan özellik gerçek testlerle doğrulanır; testler çalıştırılmadan başarı iddia edilmez.
> Komutlar: `npm test` (tasarım + motor + mobil + DB/PGlite) · `npm run test:db:pg` (DB testleri gerçek Postgres 16'da, Docker gerekir) · `npm run test:db:http` (DB ve HTTP testleri yerel Supabase yığınında, Docker gerekir) · `npm run typecheck` · `npm run lint` · `npm run preview:screens` (ekran görüntüleri).

## 1. Mevcut durum (2026-12-04)

| Paket | Araç | Test | Sonuç |
|---|---|---|---|
| `design/tools/check-tokens.mjs` | Node | 100 kontrast çifti (iki tema × 50) + anahtar eşleşmesi | ✅ geçti |
| `design/tools/*.test.ts` | Vitest 5 | 10 (önizleme verisi, token CSS'i, mobil tema modülü güncelliği; belge tutarlılığı 7: Node sürüm aralığı) | ✅ geçti |
| `packages/financial-engine` | Vitest 5 | 163 (13 dosya) | ✅ geçti |
| `supabase/tests` (varsayılan) | Vitest 5 + PGlite 0.6 (Postgres 17 WASM) | 64 geçti, 18 atlandı (8 dosya) | ✅ geçti; atlananlar gerçek sunucu ister |
| `supabase/tests` (`npm run test:db:pg`) | Vitest 5 + `pg` + Docker `postgres:16-alpine` (16.14) | 67 geçti, 15 atlandı (HTTP) | ✅ geçti |
| `supabase/tests` (`npm run test:db:http`) | Yerel Supabase yığını: Postgres 17.12, GoTrue 2.199, PostgREST 16.6, Kong 2.8.1, Mailpit 1.31 | 82 (HTTP 15 dahil: OTP ile parola sıfırlama, onboarding RPC, zayıf parola) | ✅ geçti (AUDIT A7) |
| `mobile` | jest-expo 58 + RNTL 14 + `expo-router/testing-library` | 49 (11 dosya): tema, katalog, görünüm tercihi (kayıt hatası dahil), gezinme teması, metin alanı (parola göster/gizle gerilemesi), ekran gövdesi (üst güvenli alan gerilemesi), tercih seçenekleri (Türkçe saat dilimi adları, para birimi sırası, Türkçe duyarlı arama), yapılandırma (secret anahtar reddi), güvenli oturum deposu, kimlik mantığı ve rota korumaları, uçtan uca akışlar (kayıt → onboarding → Bugün, giriş, çıkış, parola sıfırlama, profil hatası, ayarlar) sahte Supabase istemcisiyle | ✅ geçti |
| Lint | ESLint 9 + eslint-config-expo (`npm run lint`) | mobil; ham renk ve yön bağımlı stil yasağı | ✅ 0 sorun |
| Tip denetimi | TypeScript 6.0 strict | motor + DB + tasarım araçları + mobil | ✅ |
| iOS Simulator, yerel uygulama | Expo Release derlemesi, iPhone 17 (iOS 26.1), yerel Supabase yığını | kayıt (doğrulama dahil) → onboarding → Bugün; Ayarlar (tercih kaydı, görünüm, maaş günü, saat dilimi ve para birimi seçicileri ve araması); çıkış; giriş ve parola göster/gizle; yeniden açılışta oturumun geri gelmesi; onboarding yönlendirmesi; açık ve koyu kareler. Parola sıfırlama simülatörde denenmedi | ✅ `mobile/screenshots/ios/` (26 kare + özet); 2 hata ve 2 küçük arayüz kusuru bulundu, regresyon testiyle kapatıldı |

Faz 2.1'de eklenen: motor 13 (kur zaman damgası 9, ters kayıt kuralları 4), DB 11 (`onboarding.test.ts`, `engine-sql-parity.test.ts`), HTTP 3, mobil 35 (simülatörde bulunan hataların 11 regresyon testi dahil), belge tutarlılığı 7. Faz 2 başında eklenen: mobil 14 test, tema modülü güncellik testi (1). Faz 1 tabanı: motor 113, DB 27. Artış: denetim regresyon testleri (AUDIT_2026-12), `series.test.ts` (7), `fx.test.ts` (14), `privileges.test.ts` (6), `concurrency.test.ts` (3, yalnızca gerçek sunucu), `http.test.ts` (12, yalnızca Supabase yığını).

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
| Bileşen | Ekran ve bileşenler, durumlar, akışlar | jest-expo + RNTL + `expo-router/testing-library` | ✅ 49 test; yükleniyor, hata, boş ve başarı durumları dahil |
| E2E | Kullanıcı akışları | Maestro | Yok: Maestro Java 17+ ister, makinede Java 11 var. Akışlar jest ile ve simülatörde elle doğrulandı |
| iOS Simulator | Görsel inceleme, ekran görüntüsü, akış doğrulaması | Xcode 27.2 Simulator (iOS 26.1) | ✅ yerel uygulama (Release); Faz 2 başında 2 (Link stili, durum çubuğu), Faz 2.1'de 2 hata (parola göster/gizle, üst güvenli alan) bulundu ve regresyon testiyle kapatıldı |
| Tarayıcı önizlemesi | Tema, kontrast, dokunma hedefi, taşma, adsız denetim | Chrome + `window.tempoAudit()` + headless ekran görüntüsü | ✅ 24 kare + 3 dayanıklılık karesi |
| Android | Uyumluluk | Android Emulator | Çalıştırılmadı (Android Studio ve JDK 17 yok) |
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

- HTTP testlerinin barındırılan projede de çalıştırılması (AUDIT A7, ADR-008 onayı). Yerel yığında geçti.
- Ters yön kur dönüşümünün SQL karşılığı ve eşleşme testi (Faz 3, kur kaydı migration'ıyla). İleri yön `convert_minor`, `div_round_half_even` ve `allocate_minor` artık motorla tohumlu karşılaştırmalı testte (ADR-038).
- 320 pt takvim hücresi 38 pt (WCAG 2.5.8 geçer, HIG 44 pt geçmez). Faz 2'de hafta/liste görünümü ve testi.
- Yerel uygulamada VoiceOver sırası ve %200 yazı boyutu denenmedi (Faz 2, ekranlar çoğaldıkça).
- Android'de çalıştırılmadı: Android Studio ve JDK 17 yok.
- Maestro E2E akışı yok (JDK 17 gerekli). Akışlar şimdilik jest + `expo-router/testing-library` ile sahte istemciye karşı ve simülatörde elle doğrulanıyor.
- Mobil akış testleri gerçek GoTrue'ya değil sahte istemciye karşı; gerçek sunucu davranışı HTTP testleriyle ayrıca doğrulanıyor. Barındırılan Supabase'de hiçbiri denenmedi.

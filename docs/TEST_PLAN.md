# Test Planı

> İlke: uygulamanın açılması başarı ölçütü değildir. Her tamamlanan özellik gerçek testlerle doğrulanır; testler çalıştırılmadan başarı iddia edilmez.
> Komutlar: `npm test` (tasarım + motor + mobil + DB/PGlite) · `npm run test:db:pg` (DB testleri gerçek Postgres 16'da, Docker gerekir) · `npm run test:db:http` (DB ve HTTP testleri yerel Supabase yığınında, Docker gerekir) · `npm run typecheck` · `npm run lint` · `npm run preview:screens` (ekran görüntüleri).

## 0. Güncel sonuçlar (2026-12-27)

Tasarım 112 çift + 10 · motor 173 · mobil 191 (29 dosya) · DB: PGlite 111 (28 atlandı), Postgres 16 114 (25 atlandı), yerel Supabase 139. Hepsi geçti. Faz 3 sonrası özellikleri koruyan testler:

| Konu | Mobil | Veritabanı |
|---|---|---|
| Borç, hedef, harcama planı, grup, taksit, geçmiş süzgeçleri | `plannerFlows.test.tsx`, `plannerRules.test.ts` | `release.test.ts`, `groups.test.ts` |
| Finansal takvim | `calendarView.test.ts` | — |
| Uygulama kilidi, hatırlatıcı planı | `lockGate.test.tsx`, `plannerRules.test.ts` | — |
| Kayıtta koşul onayı, yasal sürüm | `flows.test.tsx`, `release.test.ts` | `release-http.test.ts` |
| Veri indirme, hesap silme | `plannerFlows.test.tsx` | `release.test.ts`, `release-http.test.ts` (gerçek GoTrue) |
| Mağaza derlemesi denetimi | `release.test.ts` | — |

Yok: Android, gerçek cihaz, Maestro, barındırılan sunucu, performans ölçümü, çevrimdışı eşitleme (ilk sürümde özellik yok). Aşağıdaki bölümler Faz 3 kaydıdır.

## 1. Faz 3 kaydı (2026-12-08, kapanış kalite turu)

| Paket | Araç | Test | Sonuç |
|---|---|---|---|
| `design/tools/check-tokens.mjs` | Node | 112 kontrast çifti (iki tema × 56) + anahtar eşleşmesi | ✅ geçti |
| `design/tools/*.test.ts` | Vitest 5 | 10 (önizleme verisi, token CSS'i, mobil tema modülü güncelliği; belge tutarlılığı 7: Node sürüm aralığı) | ✅ geçti |
| `packages/financial-engine` | Vitest 5 | 173 (14 dosya) | ✅ geçti |
| `supabase/tests` (varsayılan) | Vitest 5 + PGlite 0.6 (Postgres 17 WASM) | 90 geçti, 23 atlandı (10 dosya) | ✅ geçti; atlananlar gerçek sunucu ister (3 eşzamanlılık, 20 HTTP) |
| `supabase/tests` (`npm run test:db:pg`) | Vitest 5 + `pg` + Docker `postgres:16-alpine` (16.14) | 93 geçti, 20 atlandı (HTTP) | ✅ geçti |
| `supabase/tests` (`npm run test:db:http`) | Yerel Supabase yığını: Postgres 17.12, GoTrue 2.199, PostgREST 16.6, Kong 2.8.1, Mailpit 1.31 | 113 (HTTP 20 dahil: OTP ile parola sıfırlama ve kurtarma e-postası, onboarding RPC, zayıf parola, mobil veri katmanıyla Faz 3 akışı) | ✅ geçti |
| `mobile` | jest-expo 58 + RNTL 14 + `expo-router/testing-library` | 131 (21 dosya): Faz 2.1 kapsamına ek olarak para ayrıştırma ve metin ↔ `BigInt` sınırı (`data`), kullanıcıya anahtarlı önbellek ve bayat yanıt (`store`), defterden motor girdisi ve 30.000/12.000/3.000 kabul senaryosu (`cycleInput`), tutar girişi (`amountInput`), kurulum, atlama, tekrar deneme ve kredi kartı (`financeFlows`), hızlı ekleme, etki önizlemesi, düzenleme, silme, geçmiş, transfer, elle kur, kategoriler, Analiz ve CSV (`ledgerFlows`), dönem analizi ve CSV güvenliği (`analysis`), büyük yazı boyutu (`textScale`), parçalı güvenli depo (`secureStorage`), kurtarma akışı senaryoları (`flows`); kalite turunda gün seçici ızgarası (`dayPicker`), iOS yerelleştirme ayarı (`appConfig`), adım değişince başa kaydırma (`screen`), bölünmez boşluk (`i18n`), sayı klavyesinde "Bitti" (`textField`), küçük ekran ve büyük yazı düzenleri ile düzenleme sonrası uyarı (`ledgerFlows`) | ✅ geçti |
| Lint | ESLint 9 + eslint-config-expo (`npm run lint`) | mobil; ham renk ve yön bağımlı stil yasağı | ✅ 0 sorun |
| Tip denetimi | TypeScript 6.0 strict | motor + DB + tasarım araçları + mobil | ✅ |
| Expo Doctor | `npx expo-doctor` (`mobile/`) | 20 denetim | ✅ 20/20 |
| iOS Simulator, yerel uygulama | Expo Release derlemesi, iPhone 17 (iOS 26.1), yerel Supabase yığını | Faz 3: kurulum ve uzlaştırma → Bugün → hızlı ekleme ve etki önizlemesi → düzenleme → silme (veritabanında aynı tarihli ters kayıt) → Geçmiş → transfer → Analiz → CSV paylaşımı; açık ve koyu; klavye; büyük yazı boyutu; 82,8 sn demo kaydı | ✅ `mobile/screenshots/ios/phase3-*` (25 kare); 5 sorun bulundu ve regresyon testiyle kapatıldı (ADR-047) |
| iOS Simulator, küçük ekran | Expo Release derlemesi, iPhone SE 3. nesil (375×667 pt, iOS 26.1, tr-TR), yerel Supabase yığını | Kalite turu: tüm uygulanmış ekranlar açık ve koyu temada; kayıt, giriş, onboarding, kurulum, cüzdan, gelir/gider/transfer/iade, düzenleme, silme, kategori, klavye, alt sayfa, uzun adlar, büyük tutarlar; %200 yazı (`accessibility-extra-extra-extra-large`, uygulama sınırı 2,0); dokunma hedefleri; parola sıfırlama elle (kod yerel Mailpit'ten; eski parola 400, yeni 200); oturum kalıcılığı ve çıkış; A → B → C hesap geçişinde ve HTTP'de yalıtım; 46,8 sn demo kaydı. VoiceOver simülatörde yok | ✅ `mobile/screenshots/ios/phase3-se-*` (34 kare, düzeltme öncesi 6 dahil); 17 arayüz sorunu (normal boyutta 10, %200'de 6, düzenleme sonrası uyarı) ve 1 betik yarışı bulundu ve regresyon testiyle kapatıldı (ADR-048) |
| iOS Simulator, yeni arayüz (Ritim) | Expo Release derlemesi, iPhone 17 Pro Max ve iPhone SE 3. nesil (iOS 26.1), yerel Supabase yığını | Karşılama, giriş, Bugün, Analiz (iki sekme), Gruplar ve grup ayrıntısı, Hedefler ve hedef ayrıntısı, takvim, bütçeler, borçlar, cüzdanlar, planlar, kategoriler, geçmiş ve süzgeçleri, kayıt ayrıntısı, taksitli hızlı ekleme, formlar, ayarlar; Pro Max'te açık ve koyu tema ile büyük yazı (`accessibility-extra-large`), SE'de açık tema | ✅ `mobile/screenshots/ios/ritim-*` |

Kalite turunda eklenen: mobil 14 (2 yeni dosya). Faz 3'te eklenen: DB/HTTP 31 (`phase3-ledger.test.ts` 26, `phase3-http.test.ts` 3, kurtarma e-postası 2; Faz 1 ters kayıt testleri aynı tarih kuralına güncellendi), mobil 68 (8 yeni dosya; `secureStorage` yeniden yazıldı). Faz 2.1'de eklenen: motor 13 (kur zaman damgası 9, ters kayıt kuralları 4), DB 11 (`onboarding.test.ts`, `engine-sql-parity.test.ts`), HTTP 3, mobil 35, belge tutarlılığı 7. Faz 2 başında eklenen: mobil 14 test, tema modülü güncellik testi (1). Faz 1 tabanı: motor 113, DB 27.

## 2. Test seviyeleri

| Seviye | Kapsam | Araç | Faz |
|---|---|---|---|
| Birim | Motor fonksiyonları | Vitest | ✅ |
| Değişmez (property) | Bölüşüm toplamı, bakiye = 0, sadeleştirme | Vitest + deterministik PRNG | ✅ |
| Veritabanı | Kısıtlar, tetikleyiciler, RPC'ler | PGlite | ✅ |
| RLS güvenliği | Kişisel izolasyon, grup üyeliği, anon | PGlite ve Postgres 16 (rol + JWT taklidi) | ✅ |
| Yetki kataloğu | Her tabloda RLS, anon/authenticated yetkileri, RPC izin listesi, `search_path`; Supabase varsayılan yetkileri taklit edilir | `privileges.test.ts` (iki arka uç) | ✅ |
| Eşzamanlılık | İki bağlantıdan aynı anda idempotent istek | Postgres 16 (`concurrency.test.ts`) | ✅ |
| Entegrasyon | Motor ↔ DB (aynı senaryo iki tarafta) | PGlite | ✅ (bakiyeler, grup bakiyeleri, iki yönlü kur dönüşümü) |
| Mobil veri katmanı ↔ gerçek sunucu | Ekranın kullandığı `mobile/src/data` işlevleri gerçek GoTrue/PostgREST'e karşı; sonuç `evaluateCycle` ve defterle karşılaştırılır (ADR-046) | Vitest + yerel Supabase (`phase3-http.test.ts`) | ✅ yerel yığında |
| Gerçek Supabase HTTP | GoTrue kaydı ve girişi, bozuk JWT, PostgREST rol geçişi, grup içi kişisel veri yalıtımı, davetler, hata eşlemesi (PT409 → 409) | Supabase CLI yığını (`http.test.ts`, `npm run test:db:http`) | ✅ yerel yığında; barındırılan proje onay bekliyor |
| Bileşen | Ekran ve bileşenler, durumlar, akışlar | jest-expo + RNTL + `expo-router/testing-library` | ✅ 131 test; yükleniyor, hata, boş, yeniden dene ve başarı durumları dahil |
| E2E | Kullanıcı akışları | Maestro | Yok: Maestro Java 17+ ister, makinede Java 11 var. Akışlar jest ile ve simülatörde elle doğrulandı |
| iOS Simulator | Görsel inceleme, ekran görüntüsü, akış doğrulaması | Xcode 27.2 Simulator (iOS 26.1) | ✅ yerel uygulama (Release); Faz 2 başında 2 (Link stili, durum çubuğu), Faz 2.1'de 2 hata (parola göster/gizle, üst güvenli alan), Faz 3'te 5 sorun (tuş takımı kayması, klavye boşluğu, eksisiz klavye, büyük yazı, döküm eşitliği), kalite turunda iPhone SE ve %200 yazıda 17 sorun (ADR-048) bulundu ve regresyon testiyle kapatıldı |
| Tarayıcı önizlemesi | Tema, kontrast, dokunma hedefi, taşma, adsız denetim | Chrome + `window.tempoAudit()` + headless ekran görüntüsü | ✅ 24 kare + 3 dayanıklılık karesi |
| Android | Uyumluluk | Android Emulator | Çalıştırılmadı: Android SDK (`adb`, `sdkmanager`, `emulator`), Android Studio ve Gradle yok; JDK 11 ve 8 var, RN 0.88 / Expo SDK 58 JDK 17 ister |
| Performans | Açılış, kaydırma, motor süresi | Flashlight, profil | Faz 7 |
| Çevrimdışı / senkron | Outbox, idempotens, çakışma | Maestro (uçak modu) + birim | Faz 6 |
| Erişilebilirlik | Etiketler, kontrast, Dynamic Type, dokunma hedefi | RNTL + manuel | Kontrast ✅ (token); rol/etiket RNTL'de ✅; Dynamic Type %200'e kadar (iPhone 17 ve SE) simülatörde ✅; dokunma hedefleri ≥ 44 pt ✅ (gün seçici düzeltildi); VoiceOver ile okuma sırası denenmedi (simülatörde yok) |
| Uluslararası arayüz | Sözde yerelleştirme, RTL, Çince/Devanagari, Arapça-Hint rakamı, Hint gruplaması, karışık yönlü tutar | Önizleme (sözde yerelleştirme + RTL ✅), RNTL + Maestro | Faz 7, V2-i18n |
| Kur ve para birimi | Kayıt, üsler, ters yön, eskime, eksik kur, tarihî değişmezlik | Vitest (`audit-phase1`, `fx`, `engine-sql-parity`, `phase3-ledger`, `phase3-http`) | ✅ motor ve SQL (elle kur, JPY/KWD, tercih değişince sabit) |
| Finansal doğruluk | Tüm hesaplama kuralları | Vitest | ✅ |

## 3. Şartname §25 senaryo izlenebilirliği

| Senaryo | Motor testi | DB testi | Uçtan uca (HTTP, jest akışı, simülatör) ya da plan |
|---|---|---|---|
| Gelir ekleme | ledger | personal, phase3-ledger | ✅ phase3-http, ledgerFlows, simülatör (iPhone 17, SE) |
| Gider ekleme | ledger, budget | personal, phase3-ledger | ✅ phase3-http, ledgerFlows, simülatör |
| Gider düzenleme | ledger: ters kayıt | personal, phase3-ledger: `correct_transaction` tek işlem, idempotent, PT409 | ✅ phase3-http, ledgerFlows, simülatör |
| Gider silme | ledger: ters kayıt | personal + audit-phase1 + phase3-ledger: `voided_at` yazılamaz, aynı tarihli ters kayıt | ✅ ledgerFlows, simülatör (veritabanında doğrulandı) |
| Hesaplar arası transfer | ledger | phase3-ledger: aynı cüzdana transfer reddi, farklı para biriminde elle kur | ✅ phase3-http, ledgerFlows, simülatör |
| Kart ekstre ödemesi | ledger: tek sayım | phase3-ledger | ✅ phase3-http (gider değil), cycleInput |
| Kısmi borç ödemesi | debts | personal: anapara sınırı | Faz 5 |
| Gecikmiş borç | debts | — | Faz 5 |
| Grupta eşit bölüşüm | groups | groups: motor = SQL | Faz 5 |
| Grupta eşit olmayan bölüşüm | groups (yüzde/tutar/pay) | groups: tutarsız yük reddi | Faz 5 |
| Çoklu ödeyen | groups | groups | Faz 5 |
| Grup hesaplaşması | groups: sadeleştirme | groups: onay akışı | Faz 5 |
| Çoklu birikim hedefi | goals | personal: çekme sınırı | Faz 6 |
| Bütçe aşımı | pace: exceeded, budget: kategori | — | Faz 4 |
| Negatif bakiye | budget: nakit sınırı | phase3-ledger: bakiyeyi aşan harcama | ✅ simülatör (eksili klavye, negatif günlük tutar) |
| Düzensiz gelir | budget: tahmini gelir | — | 🟡 kurulumda gelir adımı atlanabilir (financeFlows); tahmini gelir arayüzü Faz 4 |
| Ay geçişi | calendar-math | — | Faz 4 |
| Yıl geçişi | calendar-math | — | Faz 4 |
| Şubat | calendar-math, budget | — | Faz 4 |
| Artık yıl | calendar-math | — | Faz 4 |
| Kur dönüşümü | money, groups, fx (TRY/EUR/MKD gezisi) | groups: kur ve pay türetme | Faz 5 |
| Tekrarlanan istek | ledger: idempotens | personal, phase3-ledger: id ve anahtar | ✅ phase3-http (çift kayıt yok), financeFlows (aynı kimlikle tekrar deneme) |
| Başka kullanıcının verisine yetkisiz erişim | — | personal: RLS | ✅ phase3-http (okuyamaz, yazamaz, düzeltemez), store (önbellek), SE'de hesap geçişi ve elle HTTP denemesi |
| Grup verisine yetkisiz erişim | — | groups: dışarıdan/eski üye | Faz 5 |
| İnternet kaybı | — | — (idempotens hazır) | Faz 6 |

## 4. Test verisi politikası

- Yalnızca sentetik veri: `synthetic-N@example.test`, "Kullanıcı A" gibi nötr adlar.
- Gerçek kullanıcı verisi geliştirme ve testte kullanılmaz.
- Senaryo tutarları şartnamedeki örneklerden ve `test/fixtures.ts` ana ekran senaryosundan gelir. Üç tasarım yönündeki prototip rakamları aynı senaryodan hesaplanır ve `test/prototype-scenario.test.ts` ile doğrulanır; motor değişip bir rakam kayarsa bu test kırılır.
- Prototiplerdeki üye adları (Deniz, Ece, Bora) yalnızca tasarım tuvalindeki örnek içeriktir; kod ve testler nötr kimlikler (`me`, `m2`…) kullanır.

## 5. CI (henüz kurulmadı)

GitHub Actions: `npm ci` → `npm run typecheck` → `npm run lint` → `npm test`; PR'larda zorunlu. Ayrı bir iş `npm run test:db:pg` çalıştırır; GitHub Linux koşucularında Docker hazır gelir. Üçüncü iş Supabase CLI ile `npm run test:db:http` çalıştırır.

## 6. Açık test borçları

- HTTP testlerinin barındırılan projede de çalıştırılması (AUDIT A7, ADR-008 onayı). Yerel yığında geçti.
- VoiceOver ile okuma sırası ve odak yönetimi denenmedi: iOS Simulator'da VoiceOver yok, gerçek cihaz (imzalı derleme) gerekir. Etiketler ve roller yalnızca RNTL'de.
- Gün/ay/yıl ve saat dilimi sınırları cihaz saati değiştirilerek simülatörde denenmedi (motor testleri ve "bugün kullanıcının saat diliminde" testi var).
- 320 pt takvim hücresi 38 pt (WCAG 2.5.8 geçer, HIG 44 pt geçmez). Takvim ekranıyla.
- Android'de çalıştırılmadı: Android SDK, emülatör, Android Studio ve JDK 17 yok.
- Maestro E2E akışı yok (JDK 17 gerekli). Akışlar jest + `expo-router/testing-library` ile sahte istemciye karşı, veri katmanı gerçek sunucuya karşı (`phase3-http`) ve simülatörde elle doğrulanıyor.
- CI yok.

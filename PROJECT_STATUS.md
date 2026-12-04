# Proje Durumu

> Son güncelleme: 2026-12-04 · Dal: `phase1/gelgit-integrity` · Aşama: **Faz 2.1 tamamlandı; Faz 2 kabul incelemesi bekliyor.** Faz 3 başlamadı ve kullanıcı onayı olmadan başlamaz.
>
> Tüm doğrulamalar bu makinede ve **yerel** Supabase yığınında yapıldı. Barındırılan Supabase projesi yok (ADR-008 onay bekliyor). Android çalıştırılmadı.

## Faz 2.1 özeti

Faz 2 incelemesi uygulamanın çalışan bir yerel temel olduğunu, ama Faz 2'nin tamamlanmadığını belirlemişti. Faz 2.1'de:

- gerçek gezinme mimarisi, kayıt, giriş, çıkış ve parola sıfırlama, güvenli oturum, korumalı rotalar, iki adımlı onboarding, Bugün ve Ayarlar ekranları yapıldı;
- uygulama yerel Supabase yığınına bağlandı; tercihler ve maaş günü veritabanına yazılıyor;
- dil, bölge, saat dilimi ve para birimi tercihlerinin temeli kuruldu (arayüz dili V2'ye kadar Türkçe);
- yeniden kullanılabilir Gelgit bileşenleri başladı;
- inceleme bulguları (kur zaman damgası, tema kaydı hatası, Node sürümü, motor ↔ SQL farkları) regresyon testleriyle kapatıldı;
- iPhone 17 Simulator'da uçtan uca elle doğrulandı; doğrulamada bulunan iki arayüz hatası düzeltildi ve testle korunuyor.

Uygulamada **harcanabilir tutar, bakiye ya da başka finansal rakam yoktur**. Gelir, cüzdan ve sabit gider Faz 3'te gelir; Bugün ekranı bunu açıkça söyler. Yapılmamış sekmeler (Analiz, Hızlı ekle, Gruplar, Hedefler) görünür ama devre dışıdır.

## Kesin test sonuçları

Hepsi 2026-12-04'te bu makinede çalıştırıldı (Apple M4 Pro, macOS 26.6.2, Node 24.23.0, npm 11.21.3).

| Komut | Sonuç |
|---|---|
| `npm test` | çıkış 0 |
| ↳ tasarım | 100 kontrast çifti (iki tema × 50) ve anahtar eşleşmesi · Vitest 10/10 (önizleme verisi, token CSS'i, tema modülü güncelliği, belge tutarlılığı 7) |
| ↳ finans motoru | 163/163 (13 dosya) |
| ↳ mobil (jest-expo + RNTL + `expo-router/testing-library`) | 49/49 (11 dosya) |
| ↳ veritabanı (PGlite) | 64 geçti, 18 atlandı. Atlananlar gerçek sunucu ister ve aşağıdaki iki komutta çalışır. |
| `npm run test:db:pg` (Docker, Postgres 16.14) | 67 geçti, 15 atlandı (HTTP testleri) |
| `npm run test:db:http` (yerel Supabase: Postgres 17.12, GoTrue 2.199, PostgREST 16.6, Kong 2.8.1, Mailpit 1.31) | 82/82, 15 HTTP testi dahil |
| `npm run typecheck` | çıkış 0 (motor, DB testleri, tasarım araçları, mobil) |
| `npm run lint` | çıkış 0 |

Toplam (tam yığında): motor 163 + DB 82 + mobil 49 + tasarım 10 = **304 test**, ayrıca 100 kontrast çifti.

Faz 2.1'de eklenen testler: motor 13, DB 11, HTTP 3, mobil 35, belge tutarlılığı 7.

## Uygulamada çalışan özellikler

iPhone 17 Simulator (iOS 26.1), Release derlemesi, yerel Supabase yığını. Kareler `mobile/screenshots/ios/` altında; durum çubuğu saati 09:41'e sabitlendi. Tüm hesaplar sentetiktir.

| Özellik | Simülatör kanıtı |
|---|---|
| Karşılama ekranı: Hesap oluştur, Giriş yap | `welcome-light.png`, `welcome-dark.png` |
| Kayıt: ad, e-posta, en az 8 karakterli parola; alan altı Türkçe doğrulama hataları | `signup-validation-light.png`, `signup-filled-light.png`, `signup-filled-dark.png` |
| Giriş; parola göster/gizle | `signin-password-visible-light.png` |
| Onboarding 1: dil (Türkçe; diğerleri "V2" rozetiyle devre dışı), bölge, saat dilimi, para birimi; cihazdan önerilir | `onboarding-1-light.png`, `onboarding-1-dark.png` |
| Onboarding 2: maaş günü ızgarası, hafta sonu kuralı, motordan dönem önizlemesi. Maaş günü 31 ve 4 Aralık için önizleme 30 Kasım–30 Aralık, 31 gün; maaş günü 15 için 13 Kasım–14 Aralık, 32 gün (ay sonu ve hafta sonu kaydırması motorla) | `onboarding-2-light.png`, `onboarding-2-dark.png`, `onboarding-2-scrolled-dark.png` |
| Bugün: tarih, selamlama, maaşa kalan gün, dönem aralığı ve günü; harcanabilir tutar yerine nedenini anlatan boş durum; devre dışı sekmeler | `today-light.png`, `today-dark.png` |
| Ayarlar: profil, Görünüm, Dil ve bölge, Maaş günü, erişilebilirlik, çıkış, sürüm ve sunucu | `settings-light.png`, `settings-dark.png` |
| Tercih kaydı: para birimi EUR seçildi, başarı bildirimi göründü; değer veritabanında doğrulandı | `preferences-saved-light.png` |
| Saat dilimi ve para birimi seçicileri: Türkçe adlar (İstanbul, Londra…), İstanbul ve Türk lirası başta, diğerleri Türk alfabesine göre; aramada I/İ ve ı/i farkı takılmaz ("ısv" → İsveç kronu, İsviçre frangı) | `language-region-light.png`, `timezone-picker-light.png`, `timezone-picker-dark.png`, `currency-picker-light.png`, `currency-search-light.png` |
| Maaş günü ayarı | `cycle-dark.png` |
| Görünüm: Sistem / Açık / Koyu; kalıcı, cihazdan bağımsız | `appearance-*.png` |
| Onaylı çıkış (uyarı penceresi), sonra yeniden giriş | elle doğrulandı |
| Uygulama kapatılıp açılınca oturum geri gelir (Keychain) | elle doğrulandı |
| `onboarded_at` boş bir hesapla girişte onboarding'e yönlendirme | elle doğrulandı |

`overview.png` bu karelerin özetidir (1280×1344).

### Simülatörde bulunup düzeltilen iki hata

İkisi de jest'te görünmüyordu; şimdi regresyon testiyle korunuyor.

1. **Parola göster/gizle çalışmıyordu.** Ekranlar `secureToggle` ile birlikte `secureTextEntry` veriyordu; prop yayılımı hesaplanan değerin üzerine yazdığı için parola hiç görünmüyordu. Çözüm: `TextField` içinde yayılım en başa alındı. Test: `textField.test.tsx` (3). Yeniden derlemeden sonra giriş ve kayıt ekranlarında doğrulandı.
2. **Onboarding'de kaydırılan içerik durum çubuğunun altına giriyordu.** Başlıksız ekranlarda üst güvenli alan kaydırma alanının içindeydi. Çözüm: `Screen` üst boşluğu kaydırma alanının dışına aldı. Test: `screen.test.tsx` (2; eski kodla başarısız olduğu doğrulandı). Yeniden derlemeden sonra doğrulandı (`onboarding-2-scrolled-dark.png`).

### Sonradan düzeltilen küçük arayüz kusurları

İlk raporda açık bırakılan iki kusur kullanıcı onayıyla aynı gün düzeltildi; testler önce eski kodla başarısız oldu, düzeltmeden sonra geçti. Release derlemesiyle simülatörde açık ve koyu modda doğrulandı.

1. **Saat dilimi "Istanbul" yazıyordu** (IANA kimliğinden türetiliyordu). Sık kullanılan şehirler katalogda Türkçe adıyla (`tz.*`); Ayarlar özeti de "İstanbul · TRY" gösteriyor. Test: `preferences.test.ts`, `flows.test.tsx`.
2. **Para birimleri ISO kodu sırasıyla geliyordu.** Artık Türk lirası başta, adı olanlar Türk alfabesine göre, adı olmayanlar koda göre sonda. Seçici araması Türkçe I/İ ve ı/i farkını yok sayıyor (`lib/search.ts`). Test: `preferences.test.ts` (6).

### Simülatörde denenmeyenler

- **Parola sıfırlama:** kod e-postası ve yeni parola akışı HTTP testinde (Mailpit üzerinden gerçek GoTrue) ve jest akış testinde doğrulandı; simülatörde elle yürütülmedi.
- VoiceOver sırası, %200 yazı boyutu, fiziksel iPhone.
- **Android:** Android Studio yok, JDK 11 kurulu.
- **Maestro E2E:** Maestro 2.13 kurulu ama JDK 17+ istiyor.

## Mimari (Faz 2.1)

- **Gezinme** (ADR-037): `(auth)` (karşılama, kayıt, giriş, parola sıfırlama), `(onboarding)`, `(app)` (sekmeler ve Ayarlar yığını) rota grupları. Kök düzen, saf `routeGroup()` işlevine bağlı `Stack.Protected` korumalarıyla oturum ve onboarding durumuna göre tek grubu açar. Oturum ve profil hazır olana dek açılış ekranı kalır; profil yüklenemezse yeniden dene / çıkış seçenekli hata ekranı.
- **Kimlik doğrulama** (ADR-036, ADR-037): `@supabase/supabase-js`; oturum `expo-secure-store` ile Keychain/Keystore'da parçalı saklanır (yalnızca bu cihaz). Uygulama öndeyken belirteç yenilenir. Parola sıfırlama 6 haneli e-posta koduyla, derin bağlantısız. GoTrue ve PostgREST hataları Türkçe katalog anahtarlarına çevrilir.
- **Yapılandırma:** `mobile/.env.local` (git dışında) yalnızca yerel API adresi ve **publishable** anahtarı taşır; `npm run env:local -w @tempo/mobile` yazar. Yapılandırmada secret ya da service role anahtarı görülürse istemci kurulmaz (testli).
- **Profil ve onboarding** (ADR-035): `profiles.locale/region/timezone/default_currency/onboarded_at`; `complete_onboarding` RPC tercihleri ve bütçe ayarını tek işlemde yazar. Saat dilimi sunucuda tetikleyiciyle doğrulanır. Para birimi listesi sunucudaki `currencies` tablosundan (ADR-024).
- **Bileşenler:** `Button`, `TextField`, `Banner`, `RowList`/`Row`, `Screen`, `LoadingView`/`EmptyState`/`ErrorView`, `ProgressBar`, `IconButton`, `PhaseBadge`, `RadioRow`, `DayPicker`, `PickerSheet`, `Icon`, `TabBar`, `CycleHero`. Görsel kaynak Gelgit HTML önizlemesi; tüm renk ve ölçüler token'lardan.
- **Motor bağlantısı:** dönem önizlemesi ve Bugün kartı `@tempo/financial-engine` ile hesaplanır.

## İnceleme bulgularının durumu (ADR-038)

| Bulgu | Durum | Regresyon testi |
|---|---|---|
| Kur zaman damgası: saniye ve kesir, geçersiz ofset, takvimde olmayan gün, kronolojik sıra, kayıt anından sonra gözlenmiş kur | ✅ düzeltildi | `fx.test.ts` (9 yeni) |
| Görünüm tercihi cihaza yazılamazsa çökme | ✅ tema bu oturumda uygulanır, kullanıcı uyarılır | `appearance.test.tsx` (2 yeni) |
| Node en düşük sürüm tutarsızlığı | ✅ her yerde `^22.13.0 \|\| ^24.3.0 \|\| >=26.0.0` (Node 22.13+, 24.3+ ya da 26+); `.nvmrc` | `docs-consistency.test.ts` (7) |
| Motor ↔ SQL: `voided` alanı | ✅ motordan kaldırıldı (sunucuda karşılığı yoktu) | `ledger.test.ts` |
| Motor ↔ SQL: ters kayıt kuralları | ✅ sunucuyla aynı | `ledger.test.ts` (4 yeni) |
| Motor ↔ SQL: yuvarlama, bölüşüm, ileri yön kur dönüşümü | ✅ tohumlu karşılaştırmalı test | `engine-sql-parity.test.ts` |
| Motor ↔ SQL: ters yön kur dönüşümü | ⏳ SQL karşılığı yok; Faz 3, kur kaydı migration'ıyla | — |

Güvenlik politikaları ve finansal değişmezler değişmedi: RLS gevşetilmedi, yeni tabloda RLS açık, yeni RPC yetki kataloğu testinde izin listesinde, para tam sayı kuruş.

## Bilinen sınırlamalar ve küçük sorunlar

- **Barındırılan Supabase yok.** HTTP testleri yalnızca yerel yığında geçti; "Supabase entegrasyonu tamam" denemez (ADR-008).
- **Biyometrik kilit yok** (güvenli oturum var; biyometri ayrı karar).
- **i18n:** Türkçe katalog kütüphanesiz (`t()`); motor hata kodlarının çevirisi ve kütüphane seçimi açık (ADR-028).
- **Saat dilimi adları:** yalnızca sık kullanılan 37 şehir katalogda Türkçe adlı; diğer saat dilimleri IANA kimliğinden okunur (ör. "Buenos Aires"). Adı katalogda olmayan para birimleri yalnızca ISO koduyla görünür.
- **iOS parola önerisi:** Otomatik Doldurma açıkken iOS yeni parola alanlarında güçlü parola katmanı gösteriyor. Simülatörde bir kez bu katman ad alanında asılı kaldı; gerçek cihazda denenmeli.
- **Açılış görseli:** iOS yerel açılış görselini cihaz temasıyla çizer; tercih farklıysa yaklaşık 50 ms öbür tema görünür (platform sınırı).
- **`npm audit`:** 20 orta düzey uyarı (`minimatch`/`glob`; Expo CLI ve Jest araç zincirinde, uygulama paketine girmiyor). `--force` Expo'yu 52'ye indireceği için uygulanmadı.
- **Derleme:** yalnızca simülatör için, imzasız (Apple Developer hesabı yok). Paket kimliği yerel: `dev.local.tempo`.
- **CI yok.** Plan TEST_PLAN §5'te.
- 320 pt takvim hücresi 38 pt (HIG 44 pt'nin altında; WCAG 2.5.8 geçer). Takvim ekranı yapılırken.

## Faz 2 durumu

| # | Madde | Durum |
|---|---|---|
| 1 | `mobile/` iskeleti, tema modülü, lint | ✅ |
| 2 | Görünüm tercihi (Sistem/Açık/Koyu) | ✅ kalıcı; yazma hatasında çökmez |
| 3 | Gezinme mimarisi ve korumalı rotalar | ✅ ADR-037 |
| 4 | Kayıt, giriş, çıkış, parola sıfırlama | ✅ yerel yığında; sıfırlama simülatörde elle denenmedi |
| 5 | Güvenli oturum ve kimlik durumu | ✅ Keychain, yeniden açılışta geri gelir |
| 6 | Yükleniyor, boş, başarı, hata durumları | ✅ |
| 7 | Onboarding | ✅ iki adım, motor önizlemesi, tek RPC |
| 8 | Dil/bölge/saat dilimi/para birimi temeli | ✅ arayüz dili Türkçe; diğerleri V2 |
| 9 | Gelgit bileşenleri | 🟡 başladı (yukarıdaki liste); Faz 3 ekranlarıyla genişler |
| 10 | Türkçe katalog | 🟡 anahtarlı `tr`; kütüphane ve motor hata çevirisi açık |
| 11 | iOS Simulator akışı ve kareler | ✅ |
| 12 | Barındırılan Supabase | ⛔ onay (ADR-008) |
| 13 | Android | ⛔ Android Studio ve JDK 17 |
| 14 | Maestro E2E | ⛔ JDK 17 |
| 15 | Biyometrik kilit | ⏳ |
| 16 | CI | ⏳ |

ROADMAP'teki Faz 2 tamamlanma ölçütlerinden iOS akışı ve görünüm tercihi karşılandı; Android, barındırılan Supabase'de RLS ve CI karşılanmadı. Bu yüzden Faz 2 "tamamlandı" olarak işaretlenmedi; kabul kararı kullanıcınındır.

## Kullanıcıdan beklenenler

1. **Faz 2 kabul incelemesi.** Hangi açık maddelerin (Android, barındırılan Supabase, CI, biyometri) Faz 3'ten önce gerektiğine karar.
2. **Onay gerektirenler:**
   - Supabase projesinin açılması (AB bölgesi, ücretsiz katman; ADR-008). HTTP testlerinin orada tekrarı buna bağlı.
   - Apple Developer ve Google Play hesapları (ücretli; simülatör için gerekmez).
3. **Java 17** (Maestro ve Android derlemesi için; şu an OpenJDK 11):

   ```bash
   brew install --cask zulu@17
   ```

4. **Android Studio** (Android emülatör testi; Faz 2 tamamlanma ölçütü).

## Mobil demoyu yerelde çalıştırma

Doğrulanmış komutlar [README](README.md#running-the-mobile-demo-locally) içinde: yerel Supabase yığınını başlatma, `mobile/.env.local` yazma, Release derlemesi ve denenecek adımlar. Gereken: macOS, Xcode ve iOS Simulator, Docker Desktop, Node 22.13+, 24.3+ ya da 26+.

## Gizli bilgi

- Mobil uygulamada yalnızca publishable anahtar kullanılır; o da git dışındaki `mobile/.env.local` dosyasında. Service role ya da secret anahtar uygulamaya girmez; yapılandırma bunu reddeder (testli).
- `supabase/config.jsonc` içindeki gizli değerler `env(...)` başvurusu; yerel yığının anahtarları ekrana ya da depoya yazılmaz.
- Commit öncesi tarama (2026-12-04, commit edilen 100 dosya): adlarda `.env`, `.pem`, `.p8`, `.p12`, `.key`, keystore, mobileprovision, `GoogleService`, `settings.local`, `.npmrc` yok. İçerikte JWT, `sb_secret_`/`sb_publishable_` değeri, özel anahtar başlığı, AWS/GitHub/Stripe/Slack/Google/GitLab/SendGrid/npm anahtar kalıbı yok. Tek eşleşmeler testteki sahte `sb_secret_abc123` (reddedildiğini sınayan test) ve sentetik test parolaları.

## Depo

- Uzak depo: `origin` → GitHub. Gönderimi kullanıcı yapar; bu oturumda gönderim ve `main`'e birleştirme **yapılmadı**.
- Faz 2.1 değişiklikleri `phase1/gelgit-integrity` dalında 7 yerel commit'tedir (`origin`'in 7 önünde):
  1. `fix(engine)`: kur zaman damgası ve ters kayıt kuralları;
  2. `feat(db)`: profil tercihleri, onboarding RPC'si, kodla parola sıfırlama;
  3. `chore`: Node sürüm şartı;
  4. `feat(mobile)`: gezinme, kimlik doğrulama, onboarding, Bugün, Ayarlar;
  5. `docs`: Faz 2.1 durumu, simülatör kareleri, ürün iş listesi;
  6. `fix(mobile)`: Türkçe saat dilimi adları, para birimi sırası, Türkçe duyarlı arama;
  7. `docs`: bu düzeltmenin kareleri ve test sayıları.
- **İnceleme arşivi:** `review/tempo-faz2.1-review-2026-12-04.zip` (git dışında). `git archive` ile yalnızca izlenen dosyalardan kurulur: kaynak, belgeler, migration'lar, testler ve ekran kareleri. `node_modules`, `mobile/ios`, `mobile/android`, önbellekler, `.env*` ve `review/` içermez; video yok. Önceki arşiv ve demo videosu (`review/tempo-review-2026-12-04.zip`, `review/tempo-demo-ios.mp4`) Faz 2 başlangıcına aittir; yerinde bırakıldı.
- `KURULUM.md` kullanıcının README görsel paketi notudur (kullanıcı commit etti). İçindeki `git push` komutları bu oturumda uygulanmadı.
- `mobile/ios`, `mobile/android`, `mobile/.env.local` ve `review/` git dışında.

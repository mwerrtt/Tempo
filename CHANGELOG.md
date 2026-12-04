# Değişiklik Günlüğü

Biçim [Keep a Changelog](https://keepachangelog.com/tr-TR/1.1.0/) esaslıdır; sürümler [Semantic Versioning](https://semver.org/lang/tr/) izler.

## [Yayımlanmamış]

### İnceleme hazırlığı (2026-12-04)

Kod ve ürün davranışı değişmedi; Faz 3 başlamadı. Bu bölüm kullanıcının kapsamlı incelemesi için hazırlanan paketi kaydeder.

Test sonuçları (hepsi yeniden çalıştırıldı):
- `npm test`: tasarım 100 kontrast çifti + 3/3 · motor 150/150 · mobil 14/14 · DB (PGlite) 53 geçti, 15 atlandı.
- `npm run test:db:pg`: 56 geçti, 12 atlandı. `npm run test:db:http`: 68/68.
- `npm run typecheck`, `npm run lint`: çıkış 0. `expo-doctor` 20/20.

#### Eklendi
- `mobile/screenshots/ios/`: ekran kareleri yenilendi. İki ekran, Sistem modunda cihaz açık ve koyu iken çekildi; ayrıca sabit Açık ve Koyu modları cihazın tersi temadayken. Toplam 8 kare, `overview.png` özeti ve iki soğuk açılış dizisi.
- Demo videosu `review/tempo-demo-ios.mp4`: 61,5 sn, Türkçe altyazılı 10 adım; uygulamadaki tüm işlevleri gösterir.
- İnceleme ZIP'i `review/tempo-review-2026-12-04.zip`: kaynak, belgeler ve video. Bağımlılıklar, üretilmiş native klasörler, önbellekler ve gizli dosyalar hariç; temiz kopyada doğrulandı (ADR-034).
- README: "Running the mobile demo locally" bölümü ve güncel test sonuçları.

#### Değişti
- `README.md` ve `assets/testing.svg` güncel test sayılarını ve mobil temelin durumunu gösteriyor. Eski sayılar 113/27/140 idi.
- `PROJECT_STATUS.md` inceleme özetiyle yeniden düzenlendi: kesin sonuçlar, çalışan özellikler, sınırlamalar, kalan sorunlar, gizli bilgi denetimi.
- `.gitignore`: `review/` eklendi.

#### Kaldırıldı
- `appearance-system-device-light.png` ve `appearance-system-device-dark.png`. Yerlerini `appearance-light.png` ve `appearance-dark.png` aldı.

#### Doğrulandı
- Gizli bilgi taraması: izlenen dosyalar, 30 commit'in tüm farkları ve izlenmeyen dosyalar. Anahtar, token ya da `.env` bulunmadı.

### Faz 2 başlangıcı — Supabase HTTP doğrulaması ve mobil temel (2026-12-04)

Son durum:
- `npm test`: tasarım 100 kontrast çifti + 3 test · motor 150/150 · mobil 14/14 · DB (PGlite) 53 geçti, 15 atlandı.
- `npm run test:db:pg` (Postgres 16.14): 56 geçti, 12 atlandı (HTTP).
- `npm run test:db:http` (yerel Supabase yığını): 68/68, HTTP 12 dahil.
- `npm run typecheck` ve `npm run lint`: çıkış 0. `expo-doctor` 20/20.
- iOS Simulator'da yerel Release derlemesi açıldı.

#### Eklendi
- **Supabase HTTP testleri gerçek yığında (AUDIT A7):**
  - `npm run test:db:http` (`supabase/tools/test-supabase-http.mjs`) yalnızca Postgres, GoTrue, PostgREST ve Kong'u başlatır.
  - Başlatma süre sınırlıdır; migration'lar veri silinmeden uygulanır; anahtarlar ekrana yazılmaz (ADR-033).
  - `http.test.ts` 6 testten 12'ye çıktı. Yeni kapsam: parolayla giriş ve yanlış parola, imzası bozuk JWT, anon RPC reddi, grup üyeleri arasında kişisel veri yalıtımı (cüzdan, gelir kaynağı, hedef, işlem, bütçe, profil), dışarıdakinin grup verisini görememesi, davet özetinin okunamaması, iptal edilen davetin kabul edilememesi, yönetici olmayanın davet açamaması.
- **Mobil temel (`mobile/`, ADR-032):**
  - Expo SDK 58.1.1, React Native 0.88.1, Expo Router 58, TypeScript 6 strict.
  - `mobile/tools/generate-theme.mjs`, token dosyasından `tokens.generated.ts` üretir; güncelliği `npm test` denetler.
  - `useTheme()`, `ThemeProvider`, gezinme ve durum çubuğu seçenekleri token'lardan gelir.
  - Görünüm tercihi `system | light | dark`: `expo-sqlite/kv-store` ile eşzamanlı ve kalıcı; ilk çizimden önce uygulanır; yerel yüzeylere `Appearance.setColorScheme` ile yansır.
  - Nunito ve Onest yazı yüzleri; açılış ekranı yazılar yüklenene kadar kalır.
  - Anahtarlı Türkçe katalog ve tipli `t()`.
  - Ekranlar: ana ekran (marka ve ayarlar) ile Ayarlar › Görünüm. Ürün özelliği eklenmedi.
  - ESLint tasarım kuralları: ham hex, `rgb()`/`hsl()` ve `left`/`right` gibi yön bağımlı stiller yasak.
  - jest-expo + RNTL: 14 test.
- `design/tools/render-app-icons.mjs`: marka SVG'lerinden simge, açılış ve Android uyarlanabilir simge PNG'leri.
- Kök betikler `lint` ve `test:db:http`. Kök `overrides` React'i tek kopyaya (19.3.0) sabitler.
- `mobile/screenshots/ios/`: yerel uygulamanın 8 simülatör karesi, iki soğuk açılış dizisi dahil (inceleme hazırlığında yenilendi).

#### Düzeltildi
Simülatörde bulunan iki hata düzeltildi; ikisi de jest'te görünmüyordu:
- Ana ekrandaki Görünüm satırı dikey diziliyor ve iç boşluğunu kaybediyordu. Nedeni: `Link asChild`, `Pressable`'ın işlev biçimli stilini düşürüyordu. Çözüm `router.push`; `home.test.tsx` korur.
- Cihaz koyu, tercih açıkken geri dönüşte ana ekranın durum çubuğu yazısı beyaz kalıyordu. Çözüm: stil her ekran için native-stack `statusBarStyle` ile veriliyor; `navigation.test.ts` korur.

#### Bilinen sınırlar
- iOS'un yerel açılış görseli cihaz temasını izler (platform sınırı). Uygulama içeriğinin ilk karesi kayıtlı tercihle çizilir.
- Android, VoiceOver sırası ve %200 yazı boyutu yerel uygulamada denenmedi.
- `npm audit`: Expo CLI ve Jest araç zincirinde 20 orta düzey uyarı (`minimatch`/`glob`). `--force` Expo'yu 52'ye indireceği için uygulanmadı (ARCHITECTURE §12).

### Faz 1 devamı — Gelgit, bütünlük denetimi, i18n ve kur temelleri (2026-12-04)

Taban (oturum başı): `npm test` → motor 10 dosya / 113 test, DB 2 dosya / 27 test, hepsi geçti; typecheck çıkış 0.
Son durum:
- `npm test` → tasarım 100 kontrast çifti + 2 test; motor 13 dosya / 150 test; DB 6 dosya / 53 geçti, 9 atlandı (gerçek sunucu gerektirenler).
- `npm run test:db:pg` (Postgres 16.14) → 56 geçti, 6 atlandı (HTTP).
- typecheck çıkış 0.

#### Eklendi
- **Tasarım (Gelgit seçildi):**
  - `design/tokens/gelgit.tokens.json`: açık ve koyu anlamsal token'lar, tek kaynak;
  - `docs/DESIGN_SYSTEM.md`, `docs/BRAND_GUIDELINES.md`;
  - `design/tools/check-tokens.mjs`: 100 kontrast çifti, WCAG AA;
  - `design/preview/`: 12 ekran, 38 ekranlık envanter, tema seçici, sözde yerelleştirme ve RTL;
  - `design/tools/capture-screens.mjs`: 27 tarayıcı karesi;
  - iOS Simulator'da Safari ile 11 kare;
  - `design/brand/`: logo ve ikon SVG'leri.
- **Motor:**
  - `cycleSeries` (günlük dönem serisi);
  - `fx.ts`: kur kaydı, ters yön, eskime, eksik kur, kaydedilmiş ve gösterge değer, tarihî değişmezlik; 14 test;
  - ISO 4217 kaydı;
  - denetim regresyon testleri.
- **Veritabanı:**
  - ileriye dönük migration `20261204000000_phase1_integrity.sql`: para birimi tablosu, RPC'ye özel defter, sunucuda bölüşüm, `request_hash` idempotency, `scheduled_on`, BCP 47 `locale`;
  - `privileges.test.ts` (6 test);
  - `concurrency.test.ts` (3 test, gerçek sunucu);
  - `http.test.ts` (6 test, Supabase yığını);
  - `npm run test:db:pg`: geçici Docker Postgres 16;
  - `supabase/config.jsonc` (CLI yerel ayarları, sır yok).
- **Belgeler:**
  - `docs/AUDIT_2026-12.md`;
  - ADR-024…031;
  - Faz 2 hazırlık listesi (PROJECT_STATUS).

#### Değiştirildi
- DB test düzeneği iki arka uçlu oldu: PGlite ve `TEMPO_DB_URL` ile gerçek Postgres. Supabase'in varsayılan yetkileri taklit ediliyor (ADR-031).
- `pg` ve `@types/pg` geliştirme bağımlılığı olarak eklendi.
- ADR-019 kapandı; ADR-015 ve ADR-027 güncellendi.
- ROADMAP, FEATURE_MATRIX, REQUIREMENTS, SCREEN_INVENTORY, ARCHITECTURE, FINANCIAL_ENGINE, DATABASE_SCHEMA, SECURITY, TEST_PLAN, DESIGN_DIRECTIONS ve MCP_SETUP güncellendi.

#### Düzeltildi
- AUDIT A1–A6. Yüksek önemdekiler:
  - doğrudan defter yazımı;
  - ters kayıt doğrulaması;
  - grup paylarının kaydırılabilmesi.

### Faz 0 ve Faz 1 başlangıcı

#### Eklendi
- **Proje belgeleri (Türkçe):** ürün vizyonu, pazar araştırması, gereksinimler, özellik matrisi, kullanıcı akışları, ekran envanteri, mimari, veritabanı şeması, finans motoru, muhasebe kuralları, ortak harcamalar, güvenlik, gizlilik, MCP kurulumu, yol haritası, test planı, tasarım yönleri.
- **Finans motoru** `@tempo/financial-engine`:
  - Tam sayı küçük birimle para hesabı.
  - Dönem ve harcama havuzu; günlük ve haftalık harcama alanı; tempo ve dönem sonu tahmini.
  - Kategori bütçesi, satın alma simülasyonu, birikim hedefleri, borçlar.
  - Grup bakiyeleri, borç sadeleştirme ve finansal takvim.
  - 113 test; değişmez (property) testleri ve prototip senaryosu dahil.
- **Veritabanı:** ilk şema migration'ı (RLS politikaları, tetikleyiciler, RPC'ler) ve PGlite üzerinde 27 test.
- **Tasarım:** üç tasarım yönü (Pusula, Metronom, Gelgit); her biri bir marka panosu ve beş ekran prototipinden oluşuyor.
- **Araç:** `design/tools/check-font-glyphs.mjs` ile fontlarda ₺ ve Türkçe karakter denetimi.
- **Kararlar:** ADR-001…023.

#### Değiştirildi
- ADR-016: yazı tipi adayları ₺ denetimine göre güncellendi. JetBrains Mono, Sora ve Figtree çıkarıldı; yerlerine Reddit Mono, Nunito ve Onest geldi.

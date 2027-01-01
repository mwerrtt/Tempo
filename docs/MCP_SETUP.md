# Geliştirme Ortamı ve MCP Bağlantıları

> Son doğrulama: 2026-12-04 (araç envanteri; MCP bölümleri 2026-12-03). Bu dosyadaki her "✅" gerçekten çalıştırılmış bir komut veya araç çağrısına dayanır. Test edilmeyenler açıkça "test edilmedi" olarak işaretlenmiştir.

## 1. Donanım ve işletim sistemi

| Öğe | Değer |
|---|---|
| Makine | Apple M4 Pro (arm64), 24 GB RAM |
| macOS | 26.6.2 (25G83) |
| Boş disk | ~134 GB |

## 2. Araç envanteri

| Araç | Durum | Tempo için anlamı |
|---|---|---|
| Node.js | ✅ v24.23.0 | Yeterli. Desteklenen aralık `^22.13.0 || ^24.3.0 || >=26.0.0` (Expo SDK 58, React Native 0.88 ve Vitest 5'in ortak alt sınırı) |
| npm | ✅ 11.21.3 | Monorepo workspace yöneticisi olarak seçildi (bkz. DECISIONS.md) |
| bun | 1.3.14 | Kurulu, kullanılmıyor |
| Git | ✅ 2.55.0 | |
| GitHub CLI | ✅ 2.97.0, oturum açık | Depo/PR işlemleri `gh` ile yapılabilir |
| Xcode | ✅ 27.2 (27B52); simülatör çalışma zamanları iOS 26.1 ve 27.2 | `simctl` ile tema geçişi, `openurl`, ekran görüntüsü ve ekran kaydı denendi. 2026-12-04: `expo prebuild`, `pod install` ve `xcodebuild` ile Release simülatör derlemesi başarılı; uygulama iPhone 17'de (iOS 26.1) açıldı. |
| CocoaPods | ✅ 1.17.0 | `pod install`, kabuk yerel ayarı UTF-8 değilse Ruby `Encoding::CompatibilityError` ile durur. Çözüm: `export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8`. |
| Watchman | ✅ 2026.11.30.00 | Metro dosya izleme |
| Java | ⚠️ OpenJDK 11.0.16 | Android Gradle Plugin ve Maestro JDK 17+ ister |
| Android SDK / Studio | ❌ | Android emülatör testi şu an mümkün değil |
| Google Chrome | ✅ 158 | Headless ekran görüntüleri (`npm run preview:screens`) ve tarayıcı denetimi |
| Docker | ✅ Docker Desktop 29.5.2, daemon çalışıyor | `npm run test:db:pg` ile DB testleri geçici bir Postgres 16 kapsayıcısında çalıştırıldı (56 geçti) |
| Supabase CLI | ✅ 3.5.0; yerel yığın çalışıyor | `npm run test:db:http` yalnızca Postgres 17.12, GoTrue 2.199, PostgREST 16.6 ve Kong 2.8.1'i başlatır; 68 test geçti (2026-12-04). Önceki takılmanın teşhisi AUDIT A7'de; betik başlatmayı süre sınırıyla yapar. |
| PostgreSQL | ✅ Docker imajı `postgres:16-alpine` (16.14); yerel `psql` yok | Varsayılan DB testleri PGlite ile; gerçek sunucu testleri Docker kapsayıcısında |
| Maestro | ⚠️ 2.13.0 kurulu, Java 17+ olmadığı için çalışmıyor | E2E testleri (Faz 2); `brew install --cask zulu@17` gerekli |
| EAS CLI | ❌ | `npx eas-cli` ile kurulum gerekmeden kullanılabilir |
| Homebrew | ✅ 7.0.18 | |
| Python | 3.14.7 | Gerekmiyor |

### Güncel kütüphane sürümleri (npm registry, 2026-12-03)

| Paket | Sürüm | Not |
|---|---|---|
| expo | 58.1.1 | SDK 58 — React Native 0.88, iOS 27 hedefli |
| expo-router | 58.0.34 | |
| react-native | 0.88.1 | Yalnızca New Architecture |
| react | 19.3.1 | |
| typescript | 7.0.2 (latest) | Expo şablonu `~6.0.3` sabitliyor → monorepo 6.0.x kullanır |
| @supabase/supabase-js | 2.120.0 | |
| @tanstack/react-query | 5.108.4 | |
| zustand | 5.1.0 | |
| zod | 4.6.7 | |
| react-hook-form | 7.92.0 | |
| expo-sqlite | 58.0.18 | |
| react-native-reanimated | 4.8.0 | |
| vitest | 5.1.2 | Finans motoru testleri |
| jest-expo | 58.0.16 | Bileşen testleri (Faz 2) |
| drizzle-orm | 0.45.4 | Cihaz içi SQLite için aday (Faz 2 spike) |
| @powersync/react-native | 2.4.1 | Senkronizasyon için aday (Faz 6 kararı) |

## 3. MCP bağlantıları

| MCP | Durum | Nasıl doğrulandı | Tempo'ya katkısı |
|---|---|---|---|
| Figma | ✅ Çalışıyor | `whoami` → Starter plan, Full seat, Code Layers açık | Seçilen tasarım yönünün Figma kütüphanesine aktarılması, değişken (token) senkronu, Code Connect |
| Context7 | ✅ Çalışıyor | `resolve-library-id("Expo")` → `/expo/expo` | Güncel kütüphane dokümantasyonu |
| Claude Browser (yerleşik) | ✅ Çalışıyor | Prototip QA ekran görüntüleri bu oturumda alındı | HTML prototiplerin mobil genişlikte kontrolü |
| Claude Artifacts (tasarım tuvali) | ✅ Çalışıyor (2026-12-04) | Tuval oluşturuldu, 18 pano dosya dosya yayımlandı (22 sürüm) | Tasarım yönlerinin kullanıcıya görsel sunumu: [Tempo — Tasarım Yönleri](https://claude.ai/artifact/PrfVrv8hkXPtbhrvthDf4n) |
| Adobe Photoshop | ✅ Bağlı, uygulama kapalı | `photoshop_status(probe:false)` → Photoshop 2027 çözümlendi | App Store/Play görselleri, mockup kompozisyonu |
| Adobe Illustrator | ⚠️ Bağlı ama komut reddedildi | `ListDocuments` → "Illustrator'da modal dialog açık" | Logo, uygulama ikonu, özgün illüstrasyonlar. Dialog kapatılınca tekrar denenmeli |
| Adobe InDesign / Premiere Pro / Express | Bağlı, test edilmedi | — | Premiere: tanıtım videosu (Faz 8); InDesign: basın kiti |
| Canva | Bağlı, test edilmedi | — | Sosyal medya görselleri (opsiyonel) |
| Playwright | Bağlı, test edilmedi | — | Davet açılış sayfası ve web prototip testleri |
| Chrome DevTools | Bağlı, test edilmedi | — | Açılış sayfası performans/erişilebilirlik denetimi |
| iOS Simulator (Claude Code) | ✅ Çalışıyor (2026-12-04) | `attach`, `launch`, `tap`, `screenshot` ve `set_appearance` yerel Tempo uygulamasında denendi | Simülatörde görsel QA. Kareler: `mobile/screenshots/ios/`. Not: `xcrun simctl io … screenshot`, Masaüstü'ndeki mevcut bir dosyanın üzerine yazamıyor (`Operation not permitted`; macOS dosya koruması). Yeni dosya oluşturabiliyor. Kareyi geçici klasöre alıp kabukla kopyalayın. `simctl ui … appearance` aynı hatayı yazsa da ayarı uygulayabiliyor; sonucu `simctl ui <udid> appearance` ile okuyun. |
| codebase-memory | Bağlı | — | Kod tabanı büyüyünce indeksleme |
| GitHub (plugin) | 🔒 Yetkilendirme gerekli (`/mcp`) | — | Alternatif: `gh` CLI çalışıyor ✅ |
| **Supabase** | ❌ Bağlı değil | Registry'de mevcut: `https://mcp.supabase.com/mcp` | Faz 2'de önerilir (salt okunur + proje kapsamlı) |
| **Expo** | ❌ Bağlı değil | Registry'de mevcut: `https://mcp.expo.dev/mcp` | EAS build/log, mağaza yorumları |
| **Sentry** | ❌ Bağlı değil | Registry'de mevcut: `https://mcp.sentry.dev/mcp` | Faz 7 hata izleme |

## 4. Adobe Creative Cloud değerlendirmesi

| Uygulama | Kullanım | Dikkat |
|---|---|---|
| Illustrator | Logo, uygulama ikonu (1024×1024 + Android adaptive katmanları), kategori ikon seti, boş durum illüstrasyonları | Vektör kaynak dosyaları `design/brand/` altında saklanır |
| Photoshop | Mağaza ekran görüntüsü kompozisyonları, cihaz mockup'ları | |
| Premiere Pro | 15–30 sn tanıtım videosu, App Store önizleme videosu | Faz 8 |
| Adobe Fonts | Pazarlama materyalleri | **Adobe Fonts lisansı mobil uygulamaya font gömmeye izin vermez.** Uygulama içi fontlar OFL lisanslı (Google Fonts) seçilmelidir |
| InDesign | Basın kiti, gizlilik politikası PDF'i | Opsiyonel |

## 5. Kurulum adımları (kullanıcı onayı / kullanıcı eylemi gerektirir)

Aşağıdaki adımlar sisteme yazılım kurar. Bu makinede Xcode, CocoaPods, Watchman ve Supabase CLI kurulu (2026-12-04); adımlar yeni bir makine içindir. Java 17 ve Android Studio henüz kurulmadı.

1. **Xcode (zorunlu, iOS için)** — App Store'dan Xcode'u kurun (Apple ID gerekir, ~15+ GB). Ardından:

```bash
sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
```

```bash
sudo xcodebuild -license accept && xcodebuild -runFirstLaunch
```

   Xcode → Settings → Components bölümünden iOS Simulator çalışma zamanını indirin.

2. **CocoaPods ve Watchman**

```bash
brew install cocoapods watchman
```

3. **Supabase CLI** (kurulu; Docker Desktop açık olmalı). DB ve HTTP testlerini yerel yığında çalıştırır; yığını gerekirse başlatır, sonra durdurur (veri korunur):

```bash
npm run test:db:http
```

   Betik anahtarları yalnızca test sürecine verir; ekrana ya da dosyaya yazmaz. Yığını elle kullanmak için `supabase start -x realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor` yeterlidir. `supabase db reset` yerel veriyi siler; yalnızca bilerek çalıştırılır.

4. **Maestro** (E2E)

```bash
brew tap mobile-dev-inc/tap && brew install mobile-dev-inc/tap/maestro
```

5. **Android (Faz 2 sonrası)** — JDK 17 ve Android Studio:

```bash
brew install --cask zulu@17 android-studio
```

   Ardından `~/.zshrc` içine `export ANDROID_HOME=$HOME/Library/Android/sdk` ve `PATH` eklemeleri.

6. **Önerilen MCP'ler** (Claude Code için):

```bash
claude mcp add --transport http supabase "https://mcp.supabase.com/mcp?read_only=true"
```

```bash
claude mcp add --transport http expo https://mcp.expo.dev/mcp
```

```bash
claude mcp add --transport http sentry https://mcp.sentry.dev/mcp
```

   Supabase MCP'yi ilk aşamada **salt okunur** ve tek projeye kapsamlı (`project_ref=`) bağlamak önerilir; üretim veritabanına yazma yetkisi verilmemelidir.

## 6. MCP olmadan yapılabilenler

- Finans motoru ve testleri: tamamen yerel (Node + Vitest).
- Veritabanı şeması ve RLS testleri: PGlite (WASM Postgres) ile Docker gerektirmeden; gerçek Postgres 16 için `npm run test:db:pg` (Docker).
- Tasarım prototipleri: tasarım tuvalinde HTML/CSS panolar; kaynakları `design/prototypes/` altında.
- Font glif denetimi: `node design/tools/check-font-glyphs.mjs` (yalnızca ağ erişimi gerekir).
- Mobil bileşen testleri ve lint: `npm test`, `npm run lint` (yerel; simülatör gerekmez).
- iOS uygulamasının kendisi: Xcode ile derlenir. `npm run ios -w @tempo/mobile` geliştirme derlemesini açar. `ios/` klasörü `expo prebuild` ile üretilir ve depoya girmez. Expo Go web önizlemesi native davranışın (haptik, SecureStore, biyometri) yerine geçmez.

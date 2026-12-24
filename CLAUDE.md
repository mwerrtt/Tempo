# CLAUDE.md — Tempo proje bağlamı

Bu dosya, sonraki Claude oturumlarında bağlamın kaybolmaması içindir. Her oturumun başında **önce bunu, sonra [PROJECT_STATUS.md](PROJECT_STATUS.md) dosyasını** oku. Bir iş bittiğinde PROJECT_STATUS.md'yi, önemli bir teknik ya da tasarım kararı alındığında [DECISIONS.md](DECISIONS.md) dosyasını güncelle.

## Ürün

Tempo; kişisel finans ve ortak harcama yönetimi için bir mobil uygulamadır. iOS önceliklidir, Android uyumludur, Türkçe önceliklidir.

Çekirdek fikir: kullanıcının "bugün ne kadar harcayabilirim, hangi tempoda gidiyorum" sorusuna dönem (maaştan maaşa) bazında yanıt vermek. Buna ek olarak gruplarda ortak harcama ve borç sadeleştirme, birikim hedefleri ve finansal takvim sunar.

Ayrıntı: [docs/PRODUCT_VISION.md](docs/PRODUCT_VISION.md) · [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md).

## Depo haritası

| Yol | İçerik |
|---|---|
| `packages/financial-engine/` | Saf TypeScript finans motoru (`@tempo/financial-engine`). Dış bağımlılık yok. Tek giriş noktası `evaluateCycle`; ayrıca `simulatePurchase`, `evaluateGoals`, `groupBalances`, `simplifyDebts`, `buildCalendar` vb. |
| `packages/financial-engine/test/` | Vitest testleri. `fixtures.ts` ortak senaryo, `prototype-scenario.test.ts` prototip rakamlarının doğrulaması. |
| `supabase/migrations/` | Postgres şeması, RLS politikaları, RPC'ler. |
| `supabase/tests/` | Şema, RLS, yetki kataloğu ve motor ↔ SQL eşleşme testleri. Varsayılan PGlite (WASM Postgres); `TEMPO_DB_URL` ile gerçek Postgres (ADR-031). |
| `supabase/tools/test-real-postgres.mjs` | `npm run test:db:pg`: geçici Docker Postgres 16 açar, DB testlerini çalıştırır, kapsayıcıyı kaldırır. |
| `supabase/tools/test-supabase-http.mjs` | `npm run test:db:http`: yerel Supabase yığınını (Postgres, GoTrue, PostgREST, Kong) süre sınırıyla başlatır, `migration up` uygular, DB ve HTTP testlerini çalıştırır; yığını kendisi başlattıysa durdurur (ADR-033). |
| `design/tokens/gelgit.tokens.json` | **Seçilen yön Gelgit.** Açık/koyu anlamsal token'ların tek kaynağı (ADR-025). |
| `design/preview/` | Bağımsız Gelgit önizlemesi (12 ekran + 38 ekran envanteri); `screenshots/` ve `screenshots/simulator/` gerçek kareler. |
| `design/prototypes/` | Üç tasarım yönünün tuval kaynakları (`.dc.html`, `canvas.json`). Pusula ve Metronom arşiv. |
| `design/tools/` | `check-font-glyphs.mjs` (₺ ve Türkçe glif), `check-tokens.mjs` (100 kontrast çifti), `capture-screens.mjs` (headless Chrome kareleri), `preview-data.test.ts` (önizleme verisi motordan). |
| `docs/` | Tüm proje belgeleri (Türkçe). |
| `mobile/` | Expo SDK 58 uygulaması (`@tempo/mobile`, ADR-032). Ekranlar `src/app` (Expo Router; `(auth)`, `(onboarding)`, `(app)` grupları); kimlik `src/auth` (Supabase istemcisi `src/lib/supabase.ts`); finans veri katmanı `src/data` (önbellek `store.tsx`, metin ↔ `BigInt` `money.ts`, RPC'ler `finance.ts`, motor girdisi `cycleInput.ts`, analiz ve CSV `analysis.ts`; saf TypeScript, RN'e dokunmaz, ADR-042); Gelgit bileşenleri `src/components/ui`, finans bileşenleri `src/components/finance`; tema `src/theme` (`tokens.generated.ts` üretilmiştir, elle düzenlenmez: `npm run theme -w @tempo/mobile`); görünüm tercihi `src/appearance`; Türkçe katalog `src/i18n`. `ios/`/`android/` `expo prebuild` ile üretilir, depoya girmez. Simülatör kareleri `screenshots/ios/`. |
| `design/tools/render-app-icons.mjs` | Marka SVG'lerinden `mobile/assets/` simge ve açılış PNG'lerini üretir (Chrome ile). |

## Komutlar

```bash
npm install
```

```bash
npm test
```

```bash
npm run typecheck
```

- `npm test`: tasarım (kontrast + önizleme verisi + tema modülü güncelliği), motor, mobil (jest-expo) ve DB (PGlite). Son durum (2026-12-08, Faz 3 kalite turu): tasarım 100 çift + 10, motor 163, mobil 131, DB 90 geçti / 23 atlandı.
- `npm run lint`: mobil ESLint (ham renk ve yön bağımlı stil yasağı).
- `npm run test:db:pg`: aynı DB testleri Docker'da Postgres 16'da (93 geçti, 20 HTTP testi atlandı).
- `npm run test:db:http`: DB ve HTTP testleri yerel Supabase yığınında, Mailpit dahil (113 geçti). Docker Desktop açık olmalı. Expo Doctor: `cd mobile && npx expo-doctor` (20/20).
- iOS: önce yerel yığın (`npx supabase start -x …`, README) ve `npm run env:local -w @tempo/mobile` (`mobile/.env.local`, yalnızca publishable anahtar). Release simülatör derlemesi `mobile/` içinde: `LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 CI=1 npx expo run:ios --configuration Release --device 750380C9-EEAF-4286-A320-2C2089ACDAE0 --no-bundler` (yaklaşık 4 dk). CocoaPods UTF-8 yerel ayarı ister. Geliştirme: `npm run ios -w @tempo/mobile`.
- `npm run preview:build` önizleme verisini motordan üretir; `npm run preview:serve` → http://127.0.0.1:4173/; `npm run preview:screens` kareleri yeniler.
- Bu makinede `rtk` kabuk kancası vitest çıktısını özetlerken bazen bozar. Ham çıktı gerekirse: `rtk proxy npx vitest run <dosya> --disableConsoleIntercept --silent=false`.

## Değişmez kurallar

**Para ve hesaplama**
- Para her yerde tam sayı küçük birimdir (kuruş). `number` yalnızca güvenli tamsayı aralığında; ara çarpımlar `BigInt`. Yuvarlama half-even, bölüşüm en büyük kalan yöntemiyle (ADR-004). DB'de `bigint`.
- Her hesaplama kuralı motor testiyle korunur. Testler **çalıştırılmadan** başarı iddia edilmez. Ekrandaki rakamlar motordan gelir.

**Dil**
- Belgeler Türkçe; kod adlandırması İngilizce.
- Kullanıcıya görünen metinler Türkçe ve i18n'e hazır olmalı; varsayılan kategoriler `system_key` ile tutulur (ADR-023).

**Güvenlik ve gizlilik**
- Supabase service role / secret anahtarı mobil uygulamaya **asla** girmez. API anahtarı ve `.env` commit edilmez.
- Geliştirme ve testte yalnızca sentetik veri kullanılır. Örnek adlar (şartnamedeki Ahmet, Oğuz gibi) kodda sabit yazılmaz; testler `me`, `m2` gibi nötr kimlikler kullanır.
- Grup üyeleri birbirinin kişisel gelirini, bakiyesini, özel giderini veya kişisel hedefini **göremez** (RLS testleriyle korunur).
- Davet bağlantıları tahmin edilemez, iptal edilebilir ve gerektiğinde süreli olmalıdır.
- Banka şifresi toplanmaz, yetkisiz banka bağlantısı kurulmaz. Finansal veri üçüncü taraf yapay zekâya gönderilmez (ADR-022).
- Doğrulanmadan yasal uyumluluk iddia edilmez.

**Çalışma biçimi**
- Sahte veya yer tutucu özellik, çalışmayan bağlantı, "sırf olsun diye" dosya yok. Prototipte olmayan bir sekme varsa devre dışı gösterilir.
- Küçük teknik kararlar için kullanıcıya sorulmaz; karar verilip DECISIONS.md'ye yazılır.
- Ücretli hizmet, yayın, gerçek kullanıcı verisi işleme ve dış sistemlerde geri alınamaz değişiklik için önce kullanıcı onayı alınır.
- MCP bağlantıları gerçekten denenmeden "çalışıyor" denmez ([docs/MCP_SETUP.md](docs/MCP_SETUP.md)).

**Tasarımda kaçınılacaklar**
- Jenerik yapay zekâ panoları, mor/mavi degrade, cam efekti (glassmorphism), üst üste kart yığınları, emoji bolluğu, her yerde aynı köşe yarıçapı, gereğinden büyük başlıklar.
- Fontlar Türkçe karakterleri ve ₺ işaretini içermeli: `node design/tools/check-font-glyphs.mjs "Aile"`. JetBrains Mono, Sora ve Figtree bu denetimden geçemedi.

## Şu anki durum (özet)

- Faz 0 ve Faz 1 tamam. **Gelgit seçildi** (ADR-025); tasarım sistemi, marka kuralları ve açık/koyu token'lar hazır. Yeniden yön seçimi sorulmaz.
- Denetim A1–A7 yerelde kapandı ([docs/AUDIT_2026-12.md](docs/AUDIT_2026-12.md)): gerçek Postgres 16 ✓, yerel Supabase HTTP katmanı ✓ (Faz 3 sonunda 113 test). Barındırılan projede tekrar onay bekliyor.
- i18n (ADR-028) ve kur (ADR-029) mimarisi kararlaştırıldı; motor temeli var (`fx.ts`). Faz 3'te elle kur kaydı ve iki yönlü SQL dönüşümü (`convert_with_rate`, ADR-041) var; çeviri, gösterge kur tablosu ve otomatik kur yok.
- **Faz 2.1 tamamlandı (2026-12-04):** gezinme (`(auth)`/`(onboarding)`/`(app)`, `Stack.Protected`), kayıt/giriş/çıkış/kodla parola sıfırlama, Keychain'de oturum, iki adımlı onboarding (motordan dönem önizlemesi), Bugün, Ayarlar; yerel Supabase'e bağlı; iPhone 17 Simulator'da uçtan uca doğrulandı (ADR-035–038). Gelecek fikirler yalnızca [docs/PRODUCT_BACKLOG.md](docs/PRODUCT_BACKLOG.md) içinde; uygulanmaz.
- **Faz 3 uygulandı (2026-12-05), kabul incelemesi bekliyor:** atlanabilir kurulum ve açılış uzlaştırması, cüzdanlar (kredi kartı dahil, arşiv/geri al), planlar, hızlı ekleme (gider/gelir/transfer/iade, elle kur, `simulatePurchase` etki önizlemesi), düzenleme = `correct_transaction` (ters kayıt + yeni kayıt tek işlem), silme = aynı tarihli ters kayıt, geçmiş, kategoriler, motordan Bugün, Analiz ve CSV. Ön denetim: kalıcı kurtarma işareti, parçalı depo, `_validate_posting` (ADR-039–047). Migration `20261206000000_phase3_personal_finance.sql`.
- **Kapanış kalite turu (2026-12-08, ADR-048):** iPhone SE simülatöründe küçük ekran, %200 yazı, elle parola sıfırlama, oturum ve hesap yalıtımı ✓.
- **Kabul noktası:** Faz 3 "tamamlandı" işaretlenmedi: VoiceOver denenmedi (simülatörde yok); Geçmiş süzgeçleri kısmi; fiş eki ertelendi; Android, barındırılan Supabase, CI açık. Kullanıcı incelemeden Faz 4'e başlanmaz. Faz 2.1 kullanıcı tarafından kabul edildi.
- Engeller: Java 11 (Maestro/Android 17+ ister) · Android Studio yok · Supabase projesi onay bekliyor (ADR-008) · Apple/Google hesapları ücretli. `supabase start` takılması yeniden görülmedi; betik süre sınırıyla başlatır.
- Simülatör dersleri:
  - `Link asChild` ile işlev biçimli `style` kullanma (Slot düşürür).
  - Durum çubuğu stilini native-stack `statusBarStyle` ile ver (iOS'ta görünüm denetleyicisi tabanlı durum çubuğu açık).
  - `simctl io screenshot` Masaüstü'ndeki mevcut dosyanın üzerine yazamaz; kareyi scratchpad'e alıp kopyala.
  - Kayıt (`recordVideo`) değişken kare hızlıdır; kırpmadan önce `fps=30` uygula.
  - RN sayı klavyesinin "Done" düğmesi RN'in kendi çevirisinden gelir; `inputAccessoryViewButtonLabel` ver.
  - Kayıt formunda Otomatik Doldurma katmanı alanları örterse test hesabını yerel GoTrue `/auth/v1/signup` ile aç.
  - Donanım tuşundan sonra yazılım klavyesi kaybolursa `set_keyboard show`. Kayıttaki boş anları `freezedetect` ile bulup kırp.
  - Makinede iki "iPhone 17" var (iOS 26.1 `750380C9…`, 27.2).
  - Başlıksız ekranlarda üst güvenli alanı kaydırma alanının dışında tut (`Screen`); yoksa içerik durum çubuğunun altına kayar.
  - `TextField` gibi sarmalayıcılarda `{...props}` yayılımını hesaplanan prop'lardan önce yaz.
  - Simülatör `text` eylemi yapıştırmayı reddedebilir: klavye tuşlarına dokun; klavye gizliyse `set_keyboard show`. Otomatik Doldurma'nın güçlü parola katmanı test sırasında alanları örtebilir.
- Git: uzak depoya **gönderme yapılmaz** (kullanıcı kendisi gönderir), `main`'e birleştirilmez. Commit mesajlarına `Co-Authored-By` satırı eklenmez (kullanıcı geçmişten temizledi). `KURULUM.md` kullanıcının README görsel paketi notudur; içindeki `git push` komutları uygulanmaz.

## Belge dizini

- **Ürün:** PRODUCT_VISION · MARKET_RESEARCH · REQUIREMENTS · FEATURE_MATRIX · USER_FLOWS · SCREEN_INVENTORY
- **Tasarım:** DESIGN_SYSTEM · BRAND_GUIDELINES · DESIGN_DIRECTIONS (arşiv + seçim gerekçesi)
- **Teknik:** ARCHITECTURE · DATABASE_SCHEMA · FINANCIAL_ENGINE · ACCOUNTING_RULES · GROUP_EXPENSES
- **Güvence:** SECURITY · PRIVACY · TEST_PLAN · AUDIT_2026-12
- **Süreç:** MCP_SETUP · ROADMAP (RELEASE_PLAN Faz 7'de yazılacak)

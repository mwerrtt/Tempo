# Proje Durumu

> Son güncelleme: 2026-12-04 · Dal: `phase1/gelgit-integrity` · Aşama: Faz 1 tamamlanma ölçütleri karşılandı; Faz 2 başlamadı.
> Son test çalıştırması (2026-12-04):
> - `npm test` → tasarım 100 kontrast çifti + 2 test · motor 150/150 · DB (PGlite) 53 geçti, 9 atlandı.
> - `npm run test:db:pg` (Postgres 16.14) → 56 geçti, 6 atlandı (HTTP).
> - `npm run typecheck` → çıkış 0.

## Kullanıcıdan beklenenler

1. **Onay gerektirenler:**
   - Supabase projesinin açılması (AB bölgesi, ücretsiz katman; ADR-008);
   - Apple Developer ve Google Play hesapları (ücretli; Simulator için gerekmez).
2. **Java 17 kurulumu.** Maestro (kurulu, 2.13.0) ve Android derlemesi JDK 17+ ister; şu an OpenJDK 11 var:

   ```bash
   brew install --cask zulu@17
   ```

3. **İsteğe bağlı: Supabase yerel yığını.** `supabase start` bu ortamda hiçbir çıktı vermeden takıldı (aşağıda "Engelli"). Docker Desktop yeniden başlatılıp tekrar denenebilir. HTTP testleri (`supabase/tests/http.test.ts`) yığını bekliyor.

## ✅ Bu oturumda tamamlananlar (Faz 1 devamı)

**Denetim ve bütünlük** → [docs/AUDIT_2026-12.md](docs/AUDIT_2026-12.md)
- A1–A6 bulguları önce testle yeniden üretildi, sonra düzeltildi. Kapsam:
  - ISO 4217 kaydı;
  - yalnızca RPC ile yazılan defter;
  - ters kayıt aynası;
  - sunucuda grup bölüşümü;
  - içerik özetli idempotency;
  - tatil penceresi;
  - `scheduled_on` anahtarı;
  - takvim ve taşma.
- Veritabanı değişiklikleri yalnızca ileriye dönük migration ile yapıldı (`20261204000000_phase1_integrity.sql`).
- A7, gerçek Postgres 16'da kısmen kapandı:
  - eşzamanlı idempotency (3 test, 8 ardışık koşuda kararlı);
  - Supabase varsayılan yetkilerinin taklidi ve yetki kataloğu testleri (6 test, ADR-031).

**Tasarım: Gelgit** (ADR-019 kapandı, ADR-025)
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md), [docs/BRAND_GUIDELINES.md](docs/BRAND_GUIDELINES.md).
- `design/tokens/gelgit.tokens.json`: açık ve koyu anlamsal token'lar, tek kaynak. 100 kontrast çifti WCAG AA'dan geçer (`npm test`).
- Görünüm tercihi `system | light | dark` (ADR-026).
- Bağımsız önizleme `design/preview/`:
  - 12 ekran ve 38 ekranlık envanter görünümü;
  - gerçek tema seçici;
  - sözde yerelleştirme, RTL ve yazı ölçeği denemeleri.

  Çalıştırmak için `npm run preview:serve`, ardından http://127.0.0.1:4173/ açılır.
- Ekran görüntüleri:
  - `design/preview/screenshots/`: 27 tarayıcı karesi (12 ekran × açık/koyu ve 3 dayanıklılık karesi);
  - `simulator/`: iOS Simulator'da Safari ile çekilmiş 11 kare. Bunlar yerel uygulama değil, tarayıcı önizlemesidir.
- Logo ve ikon kaynakları: `design/brand/`.

**Motor** (150 test)
- `cycleSeries`: günlük dönem serisi, grafikler için.
- `fx.ts`: kur kaydı, ters yön, eskime, eksik kur, kaydedilmiş ve gösterge değer ayrımı, tarihî değişmezlik (ADR-029, 14 test).
- İçgörü yüzdesinde `mulDiv`; Türkçe yazım düzeltmesi.

**Uluslararasılaştırma mimarisi** (ADR-028)
- BCP 47; altı hedef dil: tr, en, zh-Hans, hi, es, ar.
- Dil, bölge, saat dilimi ve para birimi ayrı ayarlar. `profiles.locale` kısıtı genişletildi.
- Uygulama Faz 2'de başlar ve V2'de tamamlanır; çeviriler bu oturumda yapılmadı.

**Belgeler**
- Güncellenenler: ROADMAP, FEATURE_MATRIX, REQUIREMENTS, SCREEN_INVENTORY, ARCHITECTURE, FINANCIAL_ENGINE, DATABASE_SCHEMA, SECURITY, TEST_PLAN, DESIGN_DIRECTIONS, MCP_SETUP, DECISIONS (ADR-024…031), CHANGELOG.

## 🔄 Sürüyor

- Yok. Faz 2 hazırlık listesindeki dış adımlar bekleniyor.

## ⛔ Engelli / açık kapılar

| Konu | Neden | Çözüm |
|---|---|---|
| Supabase HTTP testleri (GoTrue, PostgREST, PT409 → 409) | `supabase start` (CLI 3.5.0) iki kez denendi, `--debug` dahil. Docker kilidini aldı, sonra çıktı vermeden ve imaj çekmeden bekledi; süreç durduruldu. | Docker Desktop'ı yeniden başlatıp `supabase start` → `supabase db reset` → `supabase status -o env`; değerleri `TEMPO_DB_URL`, `TEMPO_API_URL`, `TEMPO_ANON_KEY` olarak verip `npm run test:db` |
| Supabase projesi | Dış sistemde kaynak açar | Kullanıcı onayı (ADR-008) |
| Maestro E2E, Android derlemesi | Java 11 kurulu; JDK 17+ gerekli. Android Studio yok. | `brew install --cask zulu@17`; Android Studio Faz 2 sonunda |
| Mağaza hesapları | Ücretli | Kullanıcı onayı |
| 320 pt takvim hücresi 38 pt | HIG 44 pt'nin altında (WCAG 2.5.8 geçer) | Faz 2'de hafta/liste görünümü |

## Faz 2 hazırlık

| # | Madde | Durum | Sonraki adım |
|---|---|---|---|
| 1 | Tasarım yönü ve token kaynağı | ✅ Gelgit, `gelgit.tokens.json`, DESIGN_SYSTEM, BRAND_GUIDELINES | Token'ları tema modülüne aktaran üreteç (Faz 2 ilk iş) |
| 2 | Açık/koyu/sistem kuralı | ✅ ADR-026; önizlemede kanıtlandı | `useColorScheme` + kalıcı tercih; açılışta yanıp sönme testi |
| 3 | Finans motoru | ✅ 150 test, bağımlılıksız | `mobile/` içinde workspace bağımlılığı olarak kullanmak |
| 4 | Veritabanı şeması ve RLS | ✅ 2 migration; PGlite ve Postgres 16 testleri | Supabase yığınında `http.test.ts`; sonra barındırılan proje (onay) |
| 5 | Xcode ve simülatör | ✅ Xcode 27.2, iOS 26.1 / 27.2 | `npx create-expo-app` ile `mobile/` iskeleti; `npx expo install`, `npx expo-doctor` ile sürüm doğrulaması |
| 6 | CocoaPods, Watchman | ✅ 1.17.0 / 2026.11.30 | — |
| 7 | Maestro | ⚠️ kurulu, Java 17 yok | `brew install --cask zulu@17` (kullanıcı) |
| 8 | Android | ❌ Android Studio yok | Faz 2 sonunda kurulum |
| 9 | CI | ⏳ | GitHub Actions: `npm ci` → typecheck → `npm test`; ayrı işte `npm run test:db:pg` |
| 10 | i18n | ✅ karar (ADR-028); Türkçe katalog yok | Anahtarlı `tr` kataloğu; motor hataları kod + parametre |
| 11 | Kur | ✅ motor temeli (ADR-029); SQL yok | Faz 3'te `fx_rates` migration'ı ve motor ↔ SQL eşleşme testi |
| 12 | Gizli bilgi | ✅ depoda `.env` ya da anahtar yok; `supabase/config.jsonc` yalnızca `env()` başvuruları içeriyor | Mobilde yalnızca anon anahtarı ve `EXPO_PUBLIC_` değişkenleri; service role asla |

## Depo

- Uzak depo: `origin` → GitHub. Ekleme ve gönderimi kullanıcı kendisi yaptı.
- Bu oturumdaki commit'ler yalnızca yerelde, `phase1/gelgit-integrity` dalında; gönderilmedi.
- Tasarım tuvalinin özgün kopyası tuvalde; depodaki `design/prototypes/` aynı dosyaların kopyası. Pusula ve Metronom arşiv olarak duruyor.

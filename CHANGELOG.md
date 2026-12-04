# Değişiklik Günlüğü

Biçim [Keep a Changelog](https://keepachangelog.com/tr-TR/1.1.0/) esaslıdır; sürümler [Semantic Versioning](https://semver.org/lang/tr/) izler.

## [Yayımlanmamış]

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

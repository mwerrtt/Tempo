# Proje Durumu

> Son güncelleme: 2026-12-04 · Aşama: Faz 0 tamam, Faz 1 kullanıcı kararı bekliyor.
> Son test çalıştırması (2026-12-04): `npm test` → motor 113/113, DB 27/27 geçti · `npm run typecheck` → hata yok.

## Kullanıcıdan beklenenler

1. **Tasarım yönü seçimi:** Pusula, Metronom veya Gelgit. Tuval: [Tempo — Tasarım Yönleri](https://claude.ai/artifact/PrfVrv8hkXPtbhrvthDf4n) · gerekçeler ve karşılaştırma: [docs/DESIGN_DIRECTIONS.md](docs/DESIGN_DIRECTIONS.md).
2. **Xcode kurulumu:** iOS Simulator için gerekli. Adımlar [docs/MCP_SETUP.md §5](docs/MCP_SETUP.md)'te.
3. **Docker Desktop'ı açmak ve Supabase CLI kurmak:** RLS testlerini gerçek Supabase'e karşı da çalıştırmak için.
4. **Onay gerektirenler:** Supabase projesinin açılması (AB bölgesi, ücretsiz katman; ADR-008); Apple Developer ve Google Play hesapları (ücretli).

## ✅ Tamamlanan

**Ortam ve araştırma**
- Geliştirme ortamı ve MCP bağlantıları gerçek çağrılarla denendi → [docs/MCP_SETUP.md](docs/MCP_SETUP.md).
- Rakip ve tasarım araştırması → [docs/MARKET_RESEARCH.md](docs/MARKET_RESEARCH.md).
- Ürün belgeleri: vizyon, gereksinimler, özellik matrisi, kullanıcı akışları, ekran envanteri.

**Finansal kurallar ve mimari**
- Finansal kurallar: [ACCOUNTING_RULES](docs/ACCOUNTING_RULES.md), [FINANCIAL_ENGINE](docs/FINANCIAL_ENGINE.md), [GROUP_EXPENSES](docs/GROUP_EXPENSES.md).
- Teknik mimari ve veritabanı şeması: [ARCHITECTURE](docs/ARCHITECTURE.md), [DATABASE_SCHEMA](docs/DATABASE_SCHEMA.md), `supabase/migrations/20261203000000_initial_schema.sql` (RLS dahil).

**Kod ve testler**
- Finans motoru `packages/financial-engine`: dönem, havuz, günlük/haftalık harcama alanı, tempo, tahmin, kategori bütçesi, satın alma simülasyonu, hedefler, borçlar, grup bakiyeleri, borç sadeleştirme, finansal takvim. **113 test.**
- DB testleri (PGlite): kısıtlar, tetikleyiciler, RPC'ler, RLS izolasyonu, motor ↔ SQL eşleşmesi. **27 test.**
- Güvenlik ve gizlilik: [SECURITY](docs/SECURITY.md), [PRIVACY](docs/PRIVACY.md); test planı: [TEST_PLAN](docs/TEST_PLAN.md); yol haritası: [ROADMAP](docs/ROADMAP.md).

**Tasarım**
- Üç tasarım yönü; her biri bir marka panosu ve beş ekrandan oluşuyor: Bugün, Ortak harcama, Hedefler, Hızlı ekleme, Finansal takvim.
  - Ekranlardaki rakamlar `prototype-scenario.test.ts` ile motora bağlı.
  - Fontlarda ₺ ve Türkçe karakter denetimi yapıldı; geçemeyen üç font değiştirildi.
  - Temel renk çiftlerinin AA kontrast denetimi yapıldı; bir sorun bulunup düzeltildi.
- Kararlar: ADR-001…023 → [DECISIONS.md](DECISIONS.md).

## 🔄 Sürüyor

- **Faz 1 — Marka ve kullanıcı deneyimi:** yön seçimi bekleniyor. Seçim gelene kadar tasarıma bağlı iş başlatılmayacak (ADR-019).

## ⛔ Engelli

| Konu | Neden | Çözüm |
|---|---|---|
| Tasarım sistemi, `mobile/` iskeleti | Yön seçilmedi | Kullanıcı kararı |
| iOS Simulator doğrulaması, Maestro E2E | Xcode kurulu değil | Xcode kurulumu (kullanıcı eylemi) |
| RLS testlerinin gerçek Supabase'e karşı çalışması | Docker daemon kapalı, Supabase CLI yok | Docker'ı açmak ve `brew install supabase/tap/supabase` |
| Supabase projesi | Dış sistemde kaynak açar | Kullanıcı onayı (ADR-008) |
| Mağaza hesapları | Ücretli | Kullanıcı onayı |
| Illustrator MCP | Komut, uygulamada açık bir diyalog yüzünden reddedildi | Diyalog kapatılınca tekrar denenecek (ikon üretimi için) |
| GitHub eklenti MCP'si | Yetkilendirme gerekli (`/mcp`) | `gh` CLI çalışıyor, şimdilik o kullanılıyor |

## 📋 Planlanan

**Yön seçildikten hemen sonra**
- `docs/DESIGN_SYSTEM.md` ve token JSON'u (renk, tipografi, boşluk, köşe, gölge, hareket).
- `docs/BRAND_GUIDELINES.md`.
- Tüm boyutlarda uygulama ikonu (Illustrator) ve Figma kütüphanesi.
- Açık/koyu tema ve durum ekranları.

**Faz 2**
- `mobile/` iskeleti: Expo SDK 58, Expo Router, TypeScript strict.
- i18n (tr), onboarding ve kimlik doğrulama, Supabase bağlantısı.
- jest-expo bileşen testleri, Maestro E2E, GitHub Actions CI.

**Sonraki fazlar:** [docs/ROADMAP.md](docs/ROADMAP.md). `docs/RELEASE_PLAN.md` Faz 7'de yazılacak.

## Depo

- Yerel git deposu, `main` dalı. Uzak depo yok; GitHub'a gönderim kullanıcı isteyince yapılacak.
- Tasarım tuvalinin özgün kopyası tuvalde; depodaki `design/prototypes/` aynı dosyaların kopyası.

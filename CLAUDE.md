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
| `supabase/tests/` | PGlite (WASM Postgres) üzerinde şema, RLS ve motor ↔ SQL eşleşme testleri. |
| `design/prototypes/` | Üç tasarım yönünün tuval kaynakları (`.dc.html`, `canvas.json`). |
| `design/tools/check-font-glyphs.mjs` | Fontlarda ₺ ve Türkçe karakter denetimi. |
| `docs/` | Tüm proje belgeleri (Türkçe). |
| `mobile/` | **Henüz yok.** Tasarım yönü seçilene kadar ertelendi (ADR-019). |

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

- `npm test` motoru (Vitest) ve DB testlerini (PGlite) çalıştırır. Son durum: motor 113, DB 27 test, hepsi geçiyor (2026-12-04).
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

- Faz 0 tamam; yalnızca iOS Simulator doğrulaması Xcode kurulumunu bekliyor.
- Faz 1'de üç tasarım yönü (Pusula, Metronom, Gelgit) beşer ekranla hazır. **Kullanıcının seçimi bekleniyor.** Bkz. [docs/DESIGN_DIRECTIONS.md](docs/DESIGN_DIRECTIONS.md).
- Seçimden sonraki iş: `docs/DESIGN_SYSTEM.md` ve `docs/BRAND_GUIDELINES.md`, token JSON'u, ardından Faz 2 (`mobile/` iskeleti).
- Engeller: Xcode yok · Docker daemon kapalı (DB testleri PGlite ile) · Supabase projesi kullanıcı onayı bekliyor (ADR-008) · Apple/Google geliştirici hesapları ücretli, onay gerekli.

## Belge dizini

- **Ürün:** PRODUCT_VISION · MARKET_RESEARCH · REQUIREMENTS · FEATURE_MATRIX · USER_FLOWS · SCREEN_INVENTORY
- **Tasarım:** DESIGN_DIRECTIONS (DESIGN_SYSTEM ve BRAND_GUIDELINES seçimden sonra yazılacak)
- **Teknik:** ARCHITECTURE · DATABASE_SCHEMA · FINANCIAL_ENGINE · ACCOUNTING_RULES · GROUP_EXPENSES
- **Güvence:** SECURITY · PRIVACY · TEST_PLAN
- **Süreç:** MCP_SETUP · ROADMAP (RELEASE_PLAN Faz 7'de yazılacak)

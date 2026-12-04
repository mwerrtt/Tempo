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
| `design/tokens/gelgit.tokens.json` | **Seçilen yön Gelgit.** Açık/koyu anlamsal token'ların tek kaynağı (ADR-025). |
| `design/preview/` | Bağımsız Gelgit önizlemesi (12 ekran + 38 ekran envanteri); `screenshots/` ve `screenshots/simulator/` gerçek kareler. |
| `design/prototypes/` | Üç tasarım yönünün tuval kaynakları (`.dc.html`, `canvas.json`). Pusula ve Metronom arşiv. |
| `design/tools/` | `check-font-glyphs.mjs` (₺ ve Türkçe glif), `check-tokens.mjs` (100 kontrast çifti), `capture-screens.mjs` (headless Chrome kareleri), `preview-data.test.ts` (önizleme verisi motordan). |
| `docs/` | Tüm proje belgeleri (Türkçe). |
| `mobile/` | **Henüz yok.** Faz 2'nin ilk işi; hazırlık listesi PROJECT_STATUS.md'de. |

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

- `npm test`: tasarım (kontrast + önizleme verisi), motor ve DB (PGlite). Son durum (2026-12-04): tasarım 100 çift + 2, motor 150, DB 53 geçti / 9 atlandı.
- `npm run test:db:pg`: aynı DB testleri Docker'da Postgres 16'da (56 geçti, 6 HTTP testi atlandı). HTTP testleri için Supabase yığını ve `TEMPO_API_URL` / `TEMPO_ANON_KEY` gerekir.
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
- Denetim A1–A6 düzeltildi ([docs/AUDIT_2026-12.md](docs/AUDIT_2026-12.md)). A7 kısmen kapandı: gerçek Postgres 16 ✓, Supabase HTTP katmanı ve barındırılan proje açık.
- i18n (ADR-028) ve kur (ADR-029) mimarisi kararlaştırıldı; motor temeli var (`fx.ts`), çeviri ve kur SQL'i yok.
- Sıradaki iş: Faz 2 (`mobile/` iskeleti, token → tema modülü). Hazırlık listesi [PROJECT_STATUS.md](PROJECT_STATUS.md).
- Engeller: `supabase start` bu ortamda takılıyor · Java 11 (Maestro/Android 17+ ister) · Android Studio yok · Supabase projesi onay bekliyor (ADR-008) · Apple/Google hesapları ücretli.
- Git: uzak depoya **gönderme yapılmaz** (kullanıcı kendisi gönderir). Commit mesajlarına `Co-Authored-By` satırı eklenmez (kullanıcı geçmişten temizledi).

## Belge dizini

- **Ürün:** PRODUCT_VISION · MARKET_RESEARCH · REQUIREMENTS · FEATURE_MATRIX · USER_FLOWS · SCREEN_INVENTORY
- **Tasarım:** DESIGN_SYSTEM · BRAND_GUIDELINES · DESIGN_DIRECTIONS (arşiv + seçim gerekçesi)
- **Teknik:** ARCHITECTURE · DATABASE_SCHEMA · FINANCIAL_ENGINE · ACCOUNTING_RULES · GROUP_EXPENSES
- **Güvence:** SECURITY · PRIVACY · TEST_PLAN · AUDIT_2026-12
- **Süreç:** MCP_SETUP · ROADMAP (RELEASE_PLAN Faz 7'de yazılacak)

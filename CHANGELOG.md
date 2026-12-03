# Değişiklik Günlüğü

Biçim [Keep a Changelog](https://keepachangelog.com/tr-TR/1.1.0/) esaslıdır; sürümler [Semantic Versioning](https://semver.org/lang/tr/) izler.

## [Yayımlanmamış]

### Eklendi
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

### Değiştirildi
- ADR-016: yazı tipi adayları ₺ denetimine göre güncellendi. JetBrains Mono, Sora ve Figtree çıkarıldı; yerlerine Reddit Mono, Nunito ve Onest geldi.

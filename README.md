# Tempo

Kişisel finans ve ortak harcama yönetimi için mobil uygulama (iOS öncelikli, Türkçe öncelikli).

Tempo, dönem boyunca "bugün ne kadar harcayabilirim ve hangi tempoda gidiyorum?" sorusunu yanıtlar. Ayrıca gruplarda ortak harcamaları ve borç sadeleştirmeyi, birikim hedeflerini ve finansal takvimi yönetir.

> **Durum:** geliştirmenin başındayız. Finans motoru ve veritabanı katmanı testli olarak hazır; mobil uygulama, tasarım yönü seçildikten sonra kurulacak. Ayrıntı: [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Yapı

```text
packages/financial-engine/   Saf TypeScript finans motoru ve testleri
supabase/migrations/         Postgres şeması, RLS, RPC'ler
supabase/tests/              PGlite ile şema, RLS ve motor ↔ SQL testleri
design/prototypes/           Üç tasarım yönünün tuval kaynakları
design/tools/                Tasarım yardımcı araçları (font glif denetimi)
docs/                        Proje belgeleri
```

## Başlarken

Gereksinim: Node.js 22.12 veya üstü.

```bash
npm install
```

```bash
npm test
```

```bash
npm run typecheck
```

Testler Docker ya da yerel Postgres gerektirmez; veritabanı testleri PGlite (WASM Postgres) ile çalışır.

## Belgeler

- Bağlam ve kurallar: [CLAUDE.md](CLAUDE.md)
- Kararlar: [DECISIONS.md](DECISIONS.md)
- Değişiklikler: [CHANGELOG.md](CHANGELOG.md)
- Yol haritası: [docs/ROADMAP.md](docs/ROADMAP.md)
- Tasarım yönleri: [docs/DESIGN_DIRECTIONS.md](docs/DESIGN_DIRECTIONS.md)
- Finans motoru: [docs/FINANCIAL_ENGINE.md](docs/FINANCIAL_ENGINE.md)
- Güvenlik ve gizlilik: [docs/SECURITY.md](docs/SECURITY.md) · [docs/PRIVACY.md](docs/PRIVACY.md)

## Gizli bilgiler

`.env.example` dosyasını `.env` olarak kopyalayın. `.env` git'e girmez. Supabase service role anahtarı mobil uygulamaya hiçbir zaman eklenmez.

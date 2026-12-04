# Tempo

Kişisel finans ve ortak harcama yönetimi için mobil uygulama (iOS öncelikli, Türkçe öncelikli).

Tempo, dönem boyunca "bugün ne kadar harcayabilirim ve hangi tempoda gidiyorum?" sorusunu yanıtlar. Ayrıca gruplarda ortak harcamaları ve borç sadeleştirmeyi, birikim hedeflerini ve finansal takvimi yönetir.

> **Durum:** Faz 2 başladı. Finans motoru ve veritabanı katmanı testli; RLS ve HTTP katmanı yerel Supabase yığınında doğrulandı. Mobil uygulamanın temeli (Expo, Gelgit teması, kalıcı açık/koyu/sistem tercihi) kuruldu ve iOS Simulator'da çalışıyor. Ürün özellikleri henüz yok. Ayrıntı: [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Yapı

```text
packages/financial-engine/   Saf TypeScript finans motoru ve testleri
mobile/                      Expo uygulaması (React Native, Expo Router, Gelgit teması)
supabase/migrations/         Postgres şeması, RLS, RPC'ler
supabase/tests/              Şema, RLS, yetki, HTTP ve motor ↔ SQL testleri (PGlite, gerçek Postgres veya yerel Supabase)
design/tokens/               Gelgit açık/koyu token'ları (tek kaynak)
design/preview/              Bağımsız önizleme ve ekran görüntüleri
design/prototypes/           Üç tasarım yönünün tuval kaynakları (Gelgit seçildi)
design/tools/                Kontrast, glif, ekran görüntüsü ve simge araçları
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

```bash
npm run lint
```

`npm test` Docker ya da yerel Postgres gerektirmez; veritabanı testleri PGlite (WASM Postgres) ile çalışır. Aynı testleri gerçek Postgres 16'da çalıştırmak için (Docker Desktop açık olmalı):

```bash
npm run test:db:pg
```

DB ve HTTP testlerini (GoTrue, PostgREST) yerel Supabase yığınında çalıştırmak için (Docker Desktop ve Supabase CLI gerekir):

```bash
npm run test:db:http
```

iOS uygulaması (Xcode gerekir):

```bash
npm run ios -w @tempo/mobile
```

Önizleme:

```bash
npm run preview:serve
```

Ardından http://127.0.0.1:4173/ açılır.

## Belgeler

- Bağlam ve kurallar: [CLAUDE.md](CLAUDE.md)
- Kararlar: [DECISIONS.md](DECISIONS.md)
- Değişiklikler: [CHANGELOG.md](CHANGELOG.md)
- Yol haritası: [docs/ROADMAP.md](docs/ROADMAP.md)
- Tasarım sistemi: [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) · marka: [docs/BRAND_GUIDELINES.md](docs/BRAND_GUIDELINES.md) · yönler: [docs/DESIGN_DIRECTIONS.md](docs/DESIGN_DIRECTIONS.md)
- Denetim: [docs/AUDIT_2026-12.md](docs/AUDIT_2026-12.md)
- Finans motoru: [docs/FINANCIAL_ENGINE.md](docs/FINANCIAL_ENGINE.md)
- Güvenlik ve gizlilik: [docs/SECURITY.md](docs/SECURITY.md) · [docs/PRIVACY.md](docs/PRIVACY.md)

## Gizli bilgiler

`.env.example` dosyasını `.env` olarak kopyalayın. `.env` git'e girmez. Supabase service role anahtarı mobil uygulamaya hiçbir zaman eklenmez.

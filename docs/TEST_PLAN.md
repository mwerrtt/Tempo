# Test Planı

> İlke: uygulamanın açılması başarı ölçütü değildir. Her tamamlanan özellik gerçek testlerle doğrulanır; testler çalıştırılmadan başarı iddia edilmez.
> Komutlar: `npm test` (motor + DB) · `npm run typecheck`.

## 1. Mevcut durum (2026-12-04)

| Paket | Araç | Test | Sonuç |
|---|---|---|---|
| `packages/financial-engine` | Vitest 5 | 113 (5'i prototip senaryosu) | ✅ geçti |
| `supabase/tests` | Vitest 5 + PGlite 0.6 (Postgres 17 WASM) | 27 | ✅ geçti (5 ardışık çalıştırmada kararlı) |
| Tip denetimi | TypeScript 6.0 strict | motor + DB testleri | ✅ |

## 2. Test seviyeleri

| Seviye | Kapsam | Araç | Faz |
|---|---|---|---|
| Birim | Motor fonksiyonları | Vitest | ✅ |
| Değişmez (property) | Bölüşüm toplamı, bakiye = 0, sadeleştirme | Vitest + deterministik PRNG | ✅ |
| Veritabanı | Kısıtlar, tetikleyiciler, RPC'ler | PGlite | ✅ |
| RLS güvenliği | Kişisel izolasyon, grup üyeliği, anon | PGlite (rol + JWT taklidi) | ✅ |
| Entegrasyon | Motor ↔ DB (aynı senaryo iki tarafta) | PGlite | ✅ (bakiyeler, grup bakiyeleri) |
| Gerçek Supabase | Aynı RLS testleri yerel Supabase/staging'e karşı | Supabase CLI + Docker | Faz 2 (Docker çalışmıyor) |
| Bileşen | Ekran ve bileşenler, durumlar | jest-expo + RNTL | Faz 2 |
| E2E | Kullanıcı akışları | Maestro | Faz 2 (Xcode gerekli) |
| iOS Simulator | Görsel inceleme, ekran görüntüsü | Xcode Simulator + MCP | ⛔ Xcode yok |
| Android | Uyumluluk | Android Emulator | Faz 2 (Android Studio yok) |
| Performans | Açılış, kaydırma, motor süresi | Flashlight, profil | Faz 7 |
| Çevrimdışı / senkron | Outbox, idempotens, çakışma | Maestro (uçak modu) + birim | Faz 6 |
| Erişilebilirlik | Etiketler, kontrast, Dynamic Type | RNTL + manuel | Faz 2+ |
| Finansal doğruluk | Tüm hesaplama kuralları | Vitest | ✅ |

## 3. Şartname §25 senaryo izlenebilirliği

| Senaryo | Motor testi | DB testi | E2E (plan) |
|---|---|---|---|
| Gelir ekleme | ledger | personal: bakiye eşleşmesi | Faz 3 |
| Gider ekleme | ledger, budget | personal | Faz 3 |
| Gider düzenleme | ledger: ters kayıt | personal: değiştirilemezlik + ters kayıt | Faz 3 |
| Gider silme | ledger: ters kayıt / iptal | personal: `voided_at` | Faz 3 |
| Hesaplar arası transfer | ledger | — | Faz 3 |
| Kart ekstre ödemesi | ledger: tek sayım | — | Faz 3 |
| Kısmi borç ödemesi | debts | personal: anapara sınırı | Faz 5 |
| Gecikmiş borç | debts | — | Faz 5 |
| Grupta eşit bölüşüm | groups | groups: motor = SQL | Faz 5 |
| Grupta eşit olmayan bölüşüm | groups (yüzde/tutar/pay) | groups: tutarsız yük reddi | Faz 5 |
| Çoklu ödeyen | groups | groups | Faz 5 |
| Grup hesaplaşması | groups: sadeleştirme | groups: onay akışı | Faz 5 |
| Çoklu birikim hedefi | goals | personal: çekme sınırı | Faz 6 |
| Bütçe aşımı | pace: exceeded, budget: kategori | — | Faz 4 |
| Negatif bakiye | budget: nakit sınırı | — | Faz 4 |
| Düzensiz gelir | budget: tahmini gelir | — | Faz 4 |
| Ay geçişi | calendar-math | — | Faz 4 |
| Yıl geçişi | calendar-math | — | Faz 4 |
| Şubat | calendar-math, budget | — | Faz 4 |
| Artık yıl | calendar-math | — | Faz 4 |
| Kur dönüşümü | money, groups | groups: kur doğrulaması | Faz 5 |
| Tekrarlanan istek | ledger: idempotens | personal: id ve anahtar | Faz 6 |
| Başka kullanıcının verisine yetkisiz erişim | — | personal: RLS | Faz 5 |
| Grup verisine yetkisiz erişim | — | groups: dışarıdan/eski üye | Faz 5 |
| İnternet kaybı | — | — (idempotens hazır) | Faz 6 |

## 4. Test verisi politikası

- Yalnızca sentetik veri: `synthetic-N@example.test`, "Kullanıcı A" gibi nötr adlar.
- Gerçek kullanıcı verisi geliştirme ve testte kullanılmaz.
- Senaryo tutarları şartnamedeki örneklerden ve `test/fixtures.ts` ana ekran senaryosundan gelir. Üç tasarım yönündeki prototip rakamları aynı senaryodan hesaplanır ve `test/prototype-scenario.test.ts` ile doğrulanır; motor değişip bir rakam kayarsa bu test kırılır.
- Prototiplerdeki üye adları (Deniz, Ece, Bora) yalnızca tasarım tuvalindeki örnek içeriktir; kod ve testler nötr kimlikler (`me`, `m2`…) kullanır.

## 5. CI (Faz 2'de kurulacak)

GitHub Actions: `npm ci` → `npm run typecheck` → `npm test`; PR'larda zorunlu. Faz 2'de Supabase CLI ile gerçek Postgres'e karşı RLS testi işi eklenir.

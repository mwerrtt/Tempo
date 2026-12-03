# Teknik Mimari

> Kararların gerekçeleri: [DECISIONS.md](../DECISIONS.md). Sürümler 2026-12-03 itibarıyla doğrulandı ([MCP_SETUP.md](MCP_SETUP.md)).

## 1. Genel görünüm

```text
┌──────────────────────── Mobil uygulama (Expo SDK 58, RN 0.88, yeni mimari) ─────────────────────────┐
│  Expo Router (ekranlar, sekmeler, alt sayfalar, derin bağlantılar)                                    │
│  UI: tasarım sistemi bileşenleri (seçilecek yön) · Reanimated · Gesture Handler · Haptics             │
│  Durum: TanStack Query (sunucu verisi) · Zustand (UI durumu) · React Hook Form + Zod (formlar)       │
│  Alan katmanı: @tempo/financial-engine (saf TS)  ←  yerel veriden hesaplar, çevrimdışı çalışır       │
│  Veri katmanı: expo-sqlite (yerel kopya) + outbox (bekleyen yazmalar) → senkron servisi              │
│  Güvenlik: SecureStore (oturum anahtarı), biyometrik kilit, sertifika/HTTPS                          │
└───────────────┬───────────────────────────────────────────────────────────────────────────────────────┘
                │ HTTPS (PostgREST + RPC), Realtime (WebSocket), Auth
┌───────────────▼──────────────────────── Supabase (AB bölgesi) ───────────────────────────────────────┐
│  Postgres 17: tablolar + RLS + kısıt tetikleyicileri + RPC'ler (supabase/migrations)                 │
│  Auth: e-posta, Apple, Google · Storage: fiş ekleri (özel kova, RLS) · Realtime: grup kanalları      │
│  Edge Functions: hesap silme, veri dışa aktarma, push gönderimi (service role YALNIZCA burada)       │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

## 2. Depo yapısı (monorepo, npm workspaces)

```text
Tempo/
├── packages/financial-engine/   # saf hesaplama motoru (Vitest)
├── supabase/
│   ├── migrations/              # sürümlü SQL
│   ├── tests/                   # PGlite üzerinde RLS/bütünlük testleri (Vitest)
│   └── functions/               # Edge Functions (Faz 2+)
├── mobile/                      # Expo uygulaması (Faz 2'de, tasarım yönü seçildikten sonra)
├── design/                      # araştırma, prototipler, marka
└── docs/
```

`mobile/` bilerek henüz oluşturulmadı: tasarım sistemi seçilmeden kurulan iskelet, ilk haftada yeniden yazılırdı (çalışma kuralı 22). Faz 2'nin ilk adımıdır.

## 3. Katmanlar ve sorumluluklar

| Katman | Sorumluluk | Not |
|---|---|---|
| Motor | Tüm finansal hesaplar | Uygulama ve sunucu aynı kodu kullanabilir (Edge Function'da bildirim zamanlaması) |
| Yerel veri | SQLite tabloları sunucu şemasının alt kümesi | Drizzle ORM değerlendirilecek (spike) |
| Senkron | Outbox → RPC; çekme: `updated_at > son_senkron` | PowerSync alternatifi spike ile değerlendirilecek |
| Sunucu | Bütünlük (kısıtlar), yetki (RLS), çoklu tablo işlemleri (RPC) | İş kuralı tekrarı yalnızca güvenlik için (ör. toplam denetimi) |

## 4. Çevrimdışı öncelikli veri akışı

1. Yazma: istemci UUID + idempotency anahtarı → yerel defter → outbox → motor yeniden hesaplar → UI anında güncellenir.
2. Gönderme: bağlantı varken outbox FIFO; her RPC idempotent (`post_transaction` → `duplicate: true`).
3. Çekme: tablo başına `updated_at` imleci; yumuşak silmeler (`deleted_at`, `archived_at`) satır olarak gelir.
4. Çakışma:
   - Kişisel defter: yalnızca ekleme + ters kayıt → çakışma yok.
   - Kişisel ana veri (cüzdan, kategori, hedef): son yazan kazanır (sunucu `updated_at`), kullanıcıya görünür alanlarda değişiklik geçmişi yok (düşük risk).
   - Grup gideri: `version` ile iyimser kilit; PT409 → kullanıcı çözer.
5. Realtime: grup ekranı açıkken grup kanalı dinlenir; olay gelince ilgili sorgu geçersiz kılınır.

## 5. Kimlik doğrulama ve oturum

- Supabase Auth; erişim belirteci kısa ömürlü, yenileme belirteci döndürülür.
- Oturum saklama: AES anahtarı SecureStore'da (Keychain/Keystore), şifreli oturum AsyncStorage'da (SecureStore boyut sınırı nedeniyle önerilen kalıp).
- Biyometrik kilit uygulama düzeyindedir (oturumu değil, arayüzü korur); arka plandan dönüşte zaman aşımı.
- Apple/Google girişleri ancak yapılandırma tamamlanınca etkinleşir (uzaktan yapılandırma bayrağı).

## 6. Bildirimler

- Zamanlanabilir olanlar (fatura, vade, maaş günü, haftalık özet) **yerel bildirim**: sunucuya finansal veri gitmeden cihazda motorla hesaplanır.
- Grup olayları (yeni gider, ödeme onayı, davet) **push**: Expo Push; içerik minimum (tutar göstermeme seçeneği).
- Tekilleştirme: olay anahtarı (`tür:varlık:tarih`); sessiz saatler cihazda uygulanır.

## 7. Derin bağlantılar

- Universal Links (iOS, `apple-app-site-association`) ve App Links (Android, `assetlinks.json`), davet alanı: `EXPO_PUBLIC_INVITE_BASE_URL`.
- Bağlantı yolu yalnızca token taşır; token uygulamada `accept_group_invite` ile doğrulanır. Açılış sayfası grup adını göstermez.

## 8. Gözlemlenebilirlik

- Sentry (hata izleme) — PII kapalı, finansal tutarlar ve e-posta hiçbir zaman olay verisine konmaz (`beforeSend` filtresi).
- Ürün analitiği yalnızca açık rızayla ve tutar içermeyen olaylarla (Faz 7 kararı).

## 9. Test altyapısı

| Seviye | Araç | Durum |
|---|---|---|
| Motor birim + değişmez | Vitest 5 | ✅ 108 test |
| Veritabanı / RLS | Vitest + PGlite (gerçek Postgres 17, WASM) | ✅ 27 test |
| Bileşen | jest-expo + React Native Testing Library | Faz 2 |
| E2E | Maestro (iOS Simulator, Android Emulator) | Faz 2 (Xcode gerekli) |
| Erişilebilirlik | RNTL a11y sorguları + manuel VoiceOver/TalkBack | Faz 2+ |
| Performans | Flashlight / React Native DevTools profili | Faz 7 |

Ayrıntılar: [TEST_PLAN.md](TEST_PLAN.md).

## 10. Bağımlılık politikası

Her bağımlılık bir ihtiyaca karşılık gelir; motor bağımlılıksızdır. Yeni bağımlılık eklenirken DECISIONS.md'ye kısa not düşülür.

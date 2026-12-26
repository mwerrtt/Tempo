# Teknik Mimari

> Kararların gerekçeleri: [DECISIONS.md](../DECISIONS.md). Sürümler 2026-12-03 itibarıyla doğrulandı ([MCP_SETUP.md](MCP_SETUP.md)).

## 1. Genel görünüm

```text
┌──────────────────────── Mobil uygulama (Expo SDK 58, RN 0.88, yeni mimari) ─────────────────────────┐
│  Expo Router (ekranlar, sekmeler, alt sayfalar, derin bağlantılar)                                    │
│  UI: Ritim tasarım sistemi (token'lar, açık/koyu)  · Reanimated · Gesture Handler · Haptics          │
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
│   ├── tests/                   # RLS/bütünlük/yetki testleri: PGlite veya gerçek Postgres (Vitest)
│   ├── tools/                   # test-real-postgres.mjs (geçici Docker Postgres), test-supabase-http.mjs (yerel Supabase yığını)
│   ├── config.jsonc             # Supabase CLI yerel yığın ayarları (sır yok)
│   └── functions/               # Edge Functions (Faz 2+)
├── mobile/                      # Expo uygulaması (ADR-032)
│   ├── src/app/                 # Expo Router ekranları
│   ├── src/theme/               # tokens.generated.ts (üretilmiş), tema, gezinme seçenekleri
│   ├── src/appearance/          # görünüm tercihi: eşzamanlı okuma ve yazma
│   ├── src/i18n/                # anahtarlı tr kataloğu, t()
│   ├── src/components/          # temalı metin, marka işareti, seçenek satırı
│   ├── tools/                   # generate-theme.mjs (token → tema modülü)
│   ├── assets/                  # simge ve açılış PNG'leri (design/tools/render-app-icons.mjs)
│   └── screenshots/ios/         # yerel uygulamanın iOS Simulator kareleri
├── design/
│   ├── tokens/                  # ritim.tokens.json — renk, yazı, ölçü için tek kaynak
│   ├── preview/                 # eski Gelgit yönünün HTML önizlemesi (arşiv)
│   ├── brand/                   # logo ve uygulama ikonu SVG'leri
│   ├── prototypes/              # üç yönün tuval kaynakları (arşiv)
│   └── tools/                   # token, font ve önizleme denetimleri
└── docs/
```

`mobile/` Faz 2'nin ilk adımında kuruldu (ADR-032). Expo SDK 58, React Native 0.88, Expo Router ve TypeScript strict kullanır. iOS Simulator'da yerel Release derlemesiyle doğrulandı. `ios/` ve `android/` klasörleri `expo prebuild` ile üretilir ve depoya girmez (Continuous Native Generation). Uygulama yalnızca Supabase anon anahtarını ve `EXPO_PUBLIC_` değişkenlerini alır; service role anahtarı uygulamaya hiç girmez.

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
| Motor birim + değişmez | Vitest 5 | ✅ 150 test (13 dosya) |
| Veritabanı / RLS | Vitest + PGlite (Postgres 17, WASM) varsayılan; `npm run test:db:pg` ile Docker'da Postgres 16; `npm run test:db:http` ile yerel Supabase yığını | ✅ PGlite 53 geçti, 15 atlandı · Postgres 16: 56 geçti, 12 atlandı (HTTP) · Supabase yığını: 68 geçti (HTTP 12 dahil, AUDIT A7) |
| Tasarım | Token kontrast denetimi; önizleme verisi, token CSS'i ve mobil tema modülü güncelliği (Vitest) | ✅ 112 çift + 3 test |
| Bileşen | jest-expo 58 + React Native Testing Library 14 | ✅ 14 test (5 dosya): tema, katalog, görünüm tercihi, ana ekran, gezinme |
| Lint | ESLint 9 + eslint-config-expo; ham renk ve yön bağımlı stil yasağı | ✅ 0 sorun |
| Yerel uygulama (görsel) | iOS Simulator (iPhone 17, iOS 26.1), Release derlemesi; ekran kaydıyla soğuk açılış | ✅ `mobile/screenshots/ios/` |
| E2E | Maestro (iOS Simulator, Android Emulator) | Faz 2 (Maestro 2.13 kurulu; Java 17+ gerekli) |
| Erişilebilirlik | RNTL a11y sorguları + manuel VoiceOver/TalkBack | Faz 2+ |
| Performans | Flashlight / React Native DevTools profili | Faz 7 |

Ayrıntılar: [TEST_PLAN.md](TEST_PLAN.md).

## 10. Uluslararasılaştırma

İlk yayın Türkçedir. Mimari altı dile hazırlanır, çeviri V2 uluslararası sürümüne bırakılır (ADR-028).

| Ayar | Örnek | Kaynak | Not |
|---|---|---|---|
| Dil (`locale`) | `tr-TR`, `zh-Hans`, `es-419`, `ar` | BCP 47 alt kümesi | `profiles.locale` kısıtı: `dil(-Yazı)?(-BÖLGE)?` |
| Bölge | `TR`, `MK`, `419` | Kullanıcı seçimi | Tatil takvimi ve biçim varsayılanı; dilden türetilmez |
| Saat dilimi | `Europe/Istanbul` | IANA | Motor tarihleri `LocalDate` olarak alır; dönüşüm uygulamada |
| Raporlama para birimi | `TRY` | ISO 4217 aktif kod | Dil ve bölgeden bağımsız; cüzdan/grup para birimlerini değiştirmez |

**Faz 2'de kurulacaklar:**

- **Anahtarlı katalog:** kullanıcı metni `today.allowance.title` gibi anahtarlarla tutulur. Faz 2 başında `mobile/src/i18n/tr.ts` düz anahtarlı katalog ve tipli `t()` kuruldu (ADR-032). Kütüphane (i18next veya FormatJS) çoğul ve Hermes `Intl` denemesiyle seçilir; seçim DECISIONS'a yazılır.
- **Motor metin üretmez:** içgörüler ve hatalar `kod + parametre` döndürür (`EngineError.code`, `Insight.code`). Bugünkü `renderInsightTr` Türkçe katalogun ilk sürümüdür ve arayüz katmanına taşınacaktır.
- **Biçimlendirme:** sayı, para, tarih, çoğul ve rakam sistemi `Intl` ile. Hermes'teki `Intl` kapsamı Faz 2'de cihazda doğrulanacak; eksikse polyfill kararı ayrı ADR olur. Tutar her zaman tam sayı küçük birimdir. Biçimlendirme `minor → string` yönündedir; float'a çevrilmez.
- **Ayrıştırma:** `parseMajor` bugün `tr` ve `en` ondalık kurallarını destekler. Diğer yerel ayarlar için ayırıcılar `Intl.NumberFormat#formatToParts` ile öğrenilip aynı tam sayı ayrıştırıcısına verilir. Arapça-Hint rakamları ASCII'ye çevrilerek ayrıştırılır.
- **Yerleşim:** `start`/`end` mantıksal stiller; `I18nManager` ile RTL; yön bildiren simgeler aynalanır. Uzunluk payı en az %40 (sözde yerelleştirme ile sınanır).
- **Fontlar:** Nunito ve Onest Latin ve Kiril kapsar. Arapça, Devanagari ve Basitleştirilmiş Çince için yazıya özgü yedek fontlar seçilir ve `check-font-glyphs.mjs` benzeri bir denetimden geçer.
- **Karışık yönlü tutar:** RTL metin içinde tutar ve para birimi işareti yalıtılır (Unicode yön yalıtımı, FSI/PDI) ve okuma sırası test edilir.

**Test matrisi (Faz 6–7 ve V2):** sözde yerelleştirme, Arapça RTL, Çince ve Devanagari glifleri, Arapça-Hint rakamları, Hint gruplaması (12,34,567), ondalık ayırıcılar, karışık LTR/RTL tutar dizgileri. Çeviri kapsamı ve anadili konuşan bir kişinin incelemesi V2 yayın ölçütüdür.

**Gizlilik:** Çeviri sürecine yalnızca katalog anahtarları ve kaynak metinler gider. Gerçek kullanıcı verisi veya finans verisi çeviri ya da yapay zekâ hizmetine gönderilmez.

## 11. Çok para birimi

Ayrıntılı kurallar ADR-024 (kayıt) ve ADR-029'dadır (kur). Özet:

- Her tutar `(minor, currency)` çiftidir ve para birimi ISO 4217 kaydından doğrulanır. Hassasiyet kayıttan gelir (0, 2 veya 3 hane).
- Dönüşüm bir **kur kaydı** taşır: yön, kur, gözlem zamanı ve kaynak. Kaydedilmiş değer (`bookConversion`) donar. Gösterge değer (`valueHoldings`) her seferinde yeniden hesaplanır ve değerleme zamanıyla etiketlenir.
- Farklı para birimleri ham toplanmaz. Konsolide raporda eksik kur toplamı boş bırakır, eski kur işaretlenir.
- Grup kendi para biriminde hesaplaşır. Bu, örneğin TRY uçuş, EUR konaklama ve MKD yemekten oluşan bir gezi olabilir. Üyelerin kişisel raporlama para birimi grubu etkilemez.
- Kur sağlayıcısı yok. Bugün yalnızca elle girilen kur var; lisanslı bir sağlayıcı Faz 6–7'de değerlendirilir ve onaya bağlıdır. Banka bağlantısı ve para transferi yoktur.

## 12. Bağımlılık politikası

Her bağımlılık bir ihtiyaca karşılık gelir; motor bağımlılıksızdır. Yeni bağımlılık eklenirken DECISIONS.md'ye kısa not düşülür.

| Bağımlılık | Kapsam | Neden | Karar |
|---|---|---|---|
| `vitest`, `typescript`, `@types/node` | geliştirme | test ve tip denetimi | — |
| `@electric-sql/pglite` | geliştirme | Docker'sız, süreç içi Postgres ile DB testleri | ADR-015 |
| `pg`, `@types/pg` | geliştirme | DB testlerini gerçek Postgres'te çalıştırmak (eşzamanlılık, AUDIT A7) | ADR-031 |

Mobil bağımlılıklar (`mobile/package.json`; sürümler `npx expo install` ile seçildi, ADR-032):

| Bağımlılık | Kapsam | Neden |
|---|---|---|
| `expo`, `expo-router`, `react`, `react-native`, `react-native-screens`, `react-native-safe-area-context` | uygulama | Expo SDK 58 çatısı ve gezinme |
| `expo-sqlite` | uygulama | görünüm tercihinin eşzamanlı saklanması (`kv-store`); ileride yerel veri katmanı |
| `expo-font`, `@expo-google-fonts/barlow`, `@expo-google-fonts/barlow-condensed` | uygulama | Ritim yazı yüzleri (OFL) |
| `expo-splash-screen`, `expo-system-ui`, `expo-constants`, `expo-linking`, `expo-status-bar` | uygulama | açılış ekranı ve kök zemin rengi; Expo Router'ın istediği modüller |
| `react-native-svg` | uygulama | marka işareti, simgeler, tema önizlemesi ve bakiye grafiği |
| `jest`, `jest-expo`, `@testing-library/react-native`, `@types/jest`, `@types/react` | geliştirme | bileşen testleri |
| `eslint`, `eslint-config-expo` | geliştirme | lint ve tasarım kuralları |

Kök `package.json` içindeki `overrides`, React'i tek kopya olarak 19.3.0'a sabitler.

`npm audit` sonucu (2026-12-04): 20 orta düzey uyarı. Hepsi `minimatch` ve `glob` sürümlerinden gelir; bu paketlere `expo` içindeki `@expo/fingerprint` ve Jest araç zinciri bağımlı. Bu kod geliştirici makinesinde, geliştiricinin verdiği desenlerle çalışır ve uygulama paketine girmez. Önerilen `npm audit fix --force` Expo'yu 52'ye indireceği için uygulanmadı; Expo sürüm güncellemeleriyle izlenir.

Kilit dosyası (`package-lock.json`) commit edilir; `node_modules` teslim edilmez, `npm ci` ile kurulur.

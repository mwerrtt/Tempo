# Güvenlik

> Finansal veri hassastır. Bu belge şartname §21 gereksinimlerini uygulama kararlarına bağlar.
> ✅ uygulandı ve testli · 🟡 tasarlandı, uygulama Faz 2+ · ⏳ planlı.

## 1. Gereksinim → uygulama

| Gereksinim | Uygulama | Durum |
|---|---|---|
| Row Level Security | Tüm tablolarda RLS; kişisel tablolar "yalnızca kendi satırların" | ✅ |
| Kullanıcı düzeyinde izolasyon | RLS + bileşik sahiplik FK'leri | ✅ |
| Grup üyeliğine dayalı yetki | `is_group_member` / `is_group_admin` (definer, `search_path=''`) | ✅ |
| Sunucu tarafı doğrulama | CHECK kısıtları, ertelenmiş denge tetikleyicileri, RPC içi denetimler | ✅ |
| Güvenli oturum | Supabase Auth, kısa ömürlü erişim belirteci | 🟡 |
| Güvenli belirteç saklama | SecureStore (Keychain/Keystore) + şifreli oturum | 🟡 |
| Biyometrik kilit | expo-local-authentication | 🟡 |
| API hız sınırlama | Supabase Auth yerleşik sınırları; RPC'ler için Edge/ağ geçidi sınırı (davet kabulü dahil) | ⏳ |
| Güvenli davet bağlantıları | 244 bit token, sha256 özeti, süre, kullanım sınırı, iptal, tek tip hata | ✅ |
| Girdi doğrulama | İstemcide Zod, sunucuda CHECK/tipler; motor tipli hatalar | ✅ (sunucu) / 🟡 (istemci) |
| SQL enjeksiyonu önleme | Yalnızca parametreli sorgular/RPC; dinamik SQL yok (yalnızca migration'daki sabit `format(%I)`) | ✅ |
| Ayrıcalık yükseltme önleme | Sütun düzeyinde ayrıcalıklar (rol, `user_id`, para birimi değiştirilemez), definer fonksiyonlarda açık denetim | ✅ |
| Güvenli dosya yükleme | Özel Storage kovası, `user_id/` önekli yol politikası, MIME ve boyut sınırı | ⏳ (Faz 3) |
| Loglarda hassas veri yok | Sentry `beforeSend` filtresi, PII kapalı; sunucu hata mesajları tutar içermez | 🟡 |
| Ortam değişkenleri / sır yönetimi | `.env` git dışı, `.env.example` şablon; sırlar EAS Secrets ve Supabase Vault'ta | ✅ (depo) |
| Veri dışa aktarma | Edge Function, imzalı süreli bağlantı | ⏳ |
| Hesap silme | Kaskad silme testli; tetikleme Edge Function (service role yalnızca sunucuda) | ✅ (DB) / ⏳ (fonksiyon) |
| Saklama politikası | [PRIVACY.md](PRIVACY.md) §5 | 🟡 |

## 2. Anahtarlar

- **Service role anahtarı mobil uygulamada asla bulunmaz.** Yalnızca Edge Functions ortamında.
- Mobilde yalnızca `EXPO_PUBLIC_SUPABASE_URL` ve yayımlanabilir (publishable/anon) anahtar; bu anahtar RLS olmadan hiçbir veriye erişemez (testli: `anon` her tabloda `42501`).
- API anahtarları GitHub'a commit edilmez; `.gitignore` `.env*`, imza dosyaları (`*.p8`, `*.p12`, `*.jks`…) ve Google/Firebase yapılandırmalarını dışlar.

## 3. Tehdit modeli (özet)

| Tehdit | Önlem |
|---|---|
| Başka kullanıcının verisini okuma (IDOR) | RLS; UUID tahmini işe yaramaz; testler |
| Grup üyesinin başka üyenin kişisel verisini görmesi | Kişisel tablolarda grup istisnası yok; testler |
| Eski üyenin grup verisini görmesi | `left_at` dolu üye `is_group_member` dışında |
| Davet token'ı tahmini / kaba kuvvet | 244 bit; tek tip hata; hız sınırı (⏳) |
| Davet sızıntısı | Kısa süre (varsayılan 72 sa), kullanım sınırı, iptal |
| Kur ile grup bakiyesini şişirme | Sunucu dönüştürülmüş toplamı kurla doğrular (±1) |
| Tutarsız bölüşüm | Ödeyen/pay toplamları commit anında denetlenir |
| Yarış / çift gönderim | İstemci UUID, idempotency anahtarı, `for update` kilitleri, iyimser sürüm |
| Rol yükseltme | `role` sütununa istemci yazamaz; yalnızca definer RPC'ler |
| Cihaz kaybı | Biyometrik kilit, uzaktan oturum kapatma (Faz 7), yerel veritabanı şifreleme değerlendirmesi (SQLCipher) |

## 4. Açık maddeler

- RPC hız sınırlama yöntemi (Supabase ağ kısıtları vs. Edge ağ geçidi) Faz 5'te seçilecek.
- Yerel SQLite şifrelemesi: expo-sqlite SQLCipher desteği performans ölçümüyle değerlendirilecek.
- Bağımsız güvenlik denetimi (Faz 7) ve Supabase güvenlik danışmanı (`get_advisors`) çıktısının sıfırlanması.

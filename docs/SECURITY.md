# Güvenlik

> Finansal veri hassastır. Bu belge şartname §21 gereksinimlerini uygulama kararlarına bağlar.
> ✅ uygulandı ve testli · 🟡 tasarlandı, uygulama Faz 2+ · ⏳ planlı.

## 1. Gereksinim → uygulama

| Gereksinim | Uygulama | Durum |
|---|---|---|
| Row Level Security | Tüm tablolarda RLS; kişisel tablolar "yalnızca kendi satırların" | ✅ |
| Kullanıcı düzeyinde izolasyon | RLS + bileşik sahiplik FK'leri | ✅ |
| Grup üyeliğine dayalı yetki | `is_group_member` / `is_group_admin` (definer, `search_path=''`) | ✅ |
| Sunucu tarafı doğrulama | CHECK kısıtları, ertelenmiş denge tetikleyicileri, RPC içi denetimler; Faz 3'ten beri defterde türe göre anlamsal doğrulama (`_validate_posting`: satır biçimi, kategori türü, arşiv, para birimi, tutar ve tarih aralığı, plan bağı, kur kaydı; ADR-040) | ✅ (PGlite, Postgres 16, yerel Supabase) |
| Atomik düzeltme | Düzenleme = ters kayıt + yeni kayıt tek sunucu işleminde (`correct_transaction`); iki ayrı HTTP çağrısı yok, yarım düzeltme kalmaz; kaydedilmiş alanlar tetikleyiciyle değişmez | ✅ |
| Kayıpsız para | Okuma RPC'leri tutarı metin döndürür, istemci `BigInt` ile okur ve güvenli aralık dışını reddeder; yazarken metin gönderir (ADR-041, ADR-042) | ✅ |
| Defter yalnızca eklenebilir | `authenticated` doğrudan INSERT/`voided_at` UPDATE yapamaz; yazma yalnızca definer RPC (`search_path=''`), ters kayıt aslının aynası (AUDIT A2, ADR-027) | ✅ (PGlite + Postgres 16) |
| Varsayılan yetkilerin daraltılması | Supabase her yeni nesneyi API rollerine açar; migration'lar geri alır. Test düzeneği bu varsayılanı taklit eder. `privileges.test.ts` şunları denetler: her tabloda RLS, `anon` için yalnızca `currencies` okuma, `anon` için sıfır fonksiyon, 22 fonksiyonluk izin listesi, definer fonksiyonlarda sabit `search_path` (ADR-031). | ✅ (PGlite + Postgres 16) |
| Para birimi bütünlüğü | ISO 4217 kaydı (`public.currencies`), yeni kayıtta yalnızca aktif kod, hassasiyet varsayılmaz (AUDIT A1, ADR-024) | ✅ |
| Güvenli oturum | Supabase Auth, kısa ömürlü erişim belirteci, öndeyken yenileme; kullanıcı değişince finans önbelleği yeniden kurulur, bayat yanıt yazılmaz (ADR-042) | ✅ (yerel yığın) |
| Güvenli belirteç saklama | `expo-secure-store` (Keychain/Keystore, yalnızca bu cihaz); 1800 UTF-8 baytlık parçalar, iki kuşaklı yazma ve tek yazmalı işaretçiyle kesintiye dayanıklı (ADR-037, ADR-039) | ✅ (`secureStorage.test.ts`) |
| Parola kurtarma akışı | Kurtarma işareti güvenli depoda, kod doğrulamadan önce yazılır; okunamazsa kurtarma sürüyor sayılır; vazgeçiş yalnızca yerel oturum silinince tamamlanır (ADR-039). **İstemci akış korumasıdır, sunucu sınırı değildir** | ✅ (jest akışları, HTTP şablon testi); iOS'ta elle denenmedi |
| Uygulama kilidi | İsteğe bağlı; yüz/parmak izi ya da cihaz ekran kilidi (`expo-local-authentication`). Açılışta ve 30 saniyeden uzun ayrılıkta sorulur, uygulama değiştiricide içerik örtülür (ADR-051). Arayüz korumasıdır, veri şifrelemesi değildir | ✅ (`lockGate.test.tsx`); gerçek Face ID denenmedi |
| Hız sınırlama | Auth yerleşik sınırları; veritabanında kullanıcı başına yazma sınırı (`PT429`), grup başına en çok 50 üye | ✅ (`release.test.ts`) |
| Güvenli davet bağlantıları | 244 bit token, sha256 özeti, süre, kullanım sınırı, iptal, tek tip hata | ✅ |
| Girdi doğrulama | İstemcide tipli ayrıştırıcılar ve motorun kural denetimli kurucuları (`mobile/src/data`), form alanı doğrulaması; sunucuda CHECK/tipler ve `_validate_posting`; motor tipli hatalar | ✅ |
| CSV dışa aktarma | Formül enjeksiyonuna karşı koruma (`=`, `+`, `-`, `@`, sekme, satır başı ve tam genişlik biçimleri kesme işaretiyle etkisiz), kullanıcı metni tırnaklı; dosya önbellekte, paylaşım sonrası silinir; oturum, anahtar ya da e-posta yazılmaz (ADR-045) | ✅ (`analysis.test.ts`) |
| SQL enjeksiyonu önleme | Yalnızca parametreli sorgular/RPC; dinamik SQL yok (yalnızca migration'daki sabit `format(%I)`) | ✅ |
| Ayrıcalık yükseltme önleme | Sütun düzeyinde ayrıcalıklar (rol, `user_id`, para birimi değiştirilemez), definer fonksiyonlarda açık denetim | ✅ |
| Güvenli dosya yükleme | Özel Storage kovası, `user_id/` önekli yol politikası, MIME ve boyut sınırı | ⏳ (fiş eki Faz 3'te ertelendi; arayüzde düğme yok) |
| Loglarda hassas veri yok | Hata izleme servisi yok; istemci sunucu mesajını göstermez, anahtar metnine çevirir | ✅ |
| Ortam değişkenleri / sır yönetimi | `.env` git dışı, `.env.example` şablon; sırlar EAS Secrets ve Supabase Vault'ta | ✅ (depo) |
| Veri dışa aktarma | `export_my_data()`: çağıranın kendi yetkisiyle (RLS) JSON; diğer üyelerin adı ve verisi yok | ✅ (`release-http.test.ts`) |
| Hesap silme | `delete_my_account()`: son 10 dakikada parolayla açılmış oturum ister, kişisel verileri ve `auth.users` satırını siler, grup payını adsızlaştırır (ADR-050). Service role gerekmez | ✅ (yerel Supabase'te gerçek GoTrue ile) |
| Saklama politikası | [PRIVACY.md](PRIVACY.md) §5 | 🟡 |

## 2. Anahtarlar

- **Service role anahtarı mobil uygulamada asla bulunmaz.** Uygulamanın hiçbir işlevi ona ihtiyaç duymaz.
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
| Kur ile grup bakiyesini şişirme | Sunucu dönüştürülmüş toplamı ve tüm payları motorla aynı yöntemle türetir; tolerans yok (AUDIT A3) |
| Toplamı koruyarak payları kaydırma | Paylar sunucuda türetilir; istemci değeri eşleşmezse 22023 (AUDIT A3) |
| Kaydedilmiş işleme sonradan satır ekleme | Doğrudan INSERT yetkisi yok; yalnızca RPC (AUDIT A2a) |
| Yarış / çift gönderim | İstemci UUID, içerik özetli idempotency anahtarı (farklı içerik → PT409), danışma kilidi, iyimser sürüm (AUDIT A4) |
| Kur kaydını sonradan değiştirerek geçmişi bozma | Kaydedilmiş dönüşüm donar (`transactions.fx_*` ve `reporting_amount` tetikleyiciyle değişmez); gösterge değer ayrı hesaplanır, geri yazılmaz (ADR-029, ADR-041) |
| Dengeli ama anlamsız kayıtla bütçeyi bozma (ör. gelir kategorisine gider, aynı cüzdana transfer, arşivli cüzdana kayıt) | `_validate_posting` türe göre satır biçimini zorlar; ters kayıt yalnızca aslını aynalar (ADR-040) |
| Kurtarma koduyla parolayı değiştirmeden uygulamaya geçme | Kalıcı kurtarma işareti, kapalı hata, korumalı rota (ADR-039); sunucuda JWT `amr` ile kısıtlama iş listesinde |
| Paylaşılan CSV'nin hesap tablosunda komut çalıştırması | Formül başlangıçları etkisizleştirilir (OWASP CSV injection) |
| Önceki kullanıcının önbelleğinin görünmesi | Finans önbelleği kullanıcı kimliğiyle anahtarlı; kullanıcı değişince atılır, geç gelen yanıt yazılmaz (`store.test.tsx`) |
| Çeviri/yapay zekâ hizmetine veri sızması | Çeviri sürecine yalnızca katalog anahtarları gider; finans verisi gönderilmez (ADR-022, ADR-028) |
| Rol yükseltme | `role` sütununa istemci yazamaz; yalnızca definer RPC'ler |
| Cihaz kaybı | Biyometrik kilit, uzaktan oturum kapatma (Faz 7), yerel veritabanı şifreleme değerlendirmesi (SQLCipher) |

## 4. Açık maddeler

- **Gerçek Supabase doğrulaması (AUDIT A7):**
  - Kapananlar:
    - RLS, varsayılan yetkiler, Faz 3 defter doğrulaması ve eşzamanlı bağlantılar gerçek Postgres 16.14'te sınandı (`npm run test:db:pg`, 93 test, 2026-12-05).
    - Yerel Supabase yığınında (GoTrue, PostgREST, Kong, Mailpit) 113 test geçti (`npm run test:db:http`, 2026-12-05). HTTP testleri; kayıt ve giriş, bozuk JWT, anon reddi, grup üyeleri arasında kişisel veri yalıtımı, davet tokeni gizliliği, PT409 → 409 eşlemesi, kodla parola sıfırlama ve kurtarma e-postası, mobil veri katmanıyla Faz 3 akışı ve başka kullanıcının kayıtlarını okuyamama/yazamama/düzeltememeyi kapsar. Service role anahtarı kullanılmaz.
  - Açık kalanlar:
    - barındırılan projenin kimlik doğrulama ayarları (parola uzunluğu, e-posta onayı, oran sınırları; yerel `config.jsonc` yalnızca varsayılanlar);
    - Supabase güvenlik danışmanı çıktısı.
  - Bu bir güvenlik sertifikası değildir.

- Kurtarma oturumu sunucuda ayırt edilmez: GoTrue kurtarma kodu normal bir oturum açar. RLS'te JWT `amr` iddiasıyla kısıtlama değerlendirilecek (ADR-039).
- RPC hız sınırlama yöntemi (Supabase ağ kısıtları vs. Edge ağ geçidi) Faz 5'te seçilecek.
- Yerel SQLite şifrelemesi: expo-sqlite SQLCipher desteği performans ölçümüyle değerlendirilecek.
- Bağımsız güvenlik denetimi (Faz 7) ve Supabase güvenlik danışmanı (`get_advisors`) çıktısının sıfırlanması.

## Bağımlılık uyarıları (2026-12-24)

`npm audit --omit=dev`: 22 orta, 2 yüksek. Yüksek olanlar `react-native-svg` → `css-select`/`domutils` zincirinde, iç içe geçmiş belge ayrıştırmada işlemci tüketimi. Uygulama dışarıdan SVG/XML ayrıştırmıyor, yalnızca kendi bileşenlerini çiziyor; önerilen "düzeltme" paketi çok eski bir sürüme düşürüyor. Bu yüzden değiştirilmedi; yayın öncesi yeniden bakılmalı. Orta düzeydekiler tek tek incelenmedi.

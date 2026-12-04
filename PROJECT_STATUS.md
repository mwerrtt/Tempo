# Proje Durumu

> Son güncelleme: 2026-12-04 · Dal: `phase1/gelgit-integrity` · Aşama: **Faz 2 başladı; proje kapsamlı inceleme için hazırlandı.** Faz 3 başlamadı. Ürün özelliği eklenmedi.
>
> Git: 11 commit yalnızca yerelde (`origin/phase1/gelgit-integrity`'nin 11 önünde). Gönderim yapılmadı; gönderimi kullanıcı kendisi yapar.

## İnceleme özeti (2026-12-04)

### Kesin test sonuçları

Hepsi 2026-12-04'te bu makinede çalıştırıldı (Apple M4 Pro, macOS 26.6.2, Node 24.23.0, npm 11.21.3).

| Komut | Sonuç |
|---|---|
| `npm test` | çıkış 0 |
| ↳ tasarım | `check-tokens`: 100 kontrast çifti (iki tema × 50) ve anahtar eşleşmesi geçti · Vitest 3/3 (2 dosya: önizleme verisi, token CSS'i ve mobil tema modülü güncelliği) |
| ↳ finans motoru | 150/150 (13 dosya) |
| ↳ mobil (jest-expo + RNTL) | 14/14 (5 dosya) |
| ↳ veritabanı (PGlite) | 53 geçti, 15 atlandı (68 test; 4 dosya geçti, 2 dosya atlandı). Atlananlar gerçek sunucu ister ve aşağıdaki iki komutta çalışır. |
| `npm run typecheck` | çıkış 0 (motor, DB testleri, tasarım araçları, mobil) |
| `npm run lint` | çıkış 0, 0 sorun |
| `npx expo-doctor` (mobile) | 20/20 denetim geçti |
| `npm run theme -w @tempo/mobile -- --check` | `tokens.generated.ts` güncel |
| `npm run test:db:pg` (Docker, Postgres 16.14) | 56 geçti, 12 atlandı (68; 5 dosya geçti, 1 atlandı). Atlanan 12 test HTTP testleridir. |
| `npm run test:db:http` (yerel Supabase yığını: Postgres 17.12, GoTrue 2.199, PostgREST 16.6, Kong 2.8.1) | 68/68 (6 dosya; 12 HTTP testi dahil) |

Temiz kopya doğrulamaları (ZIP'ten açılmış klasörde `npm ci`, `npm test`, `npm run typecheck` ve temiz kopyadan iOS Release derlemesi) aşağıda, "İnceleme paketi" bölümünde.

### Uygulamada çalışan özellikler (iOS Simulator'da doğrulandı)

| Özellik | Kanıt |
|---|---|
| Ana ekran: marka (simge, Tempo, slogan), "Ayarlar" bölümü ve seçili görünümü gösteren Görünüm satırı | `home-light.png`, `home-dark.png` |
| Ayarlar › Görünüm: Sistem / Açık / Koyu; seçim anında uygulanır | `appearance-light.png`, `appearance-dark.png` |
| Sistem modu cihazı canlı izler (yeniden açmadan) | video 4–5. adım |
| Açık ve Koyu cihaz ayarından bağımsız kalır | `appearance-light-device-dark.png`, `appearance-dark-device-light.png`, `home-*-device-*.png`, video 3, 6, 7. adım |
| Seçim cihazda kalıcıdır; uygulama kapatılıp açılınca ilk içerik karesi kayıtlı temayla çizilir | video 9–10. adım; `cold-start-*.png` |
| Yerel başlık, geri düğmesi ve durum çubuğu temaya uyar (açık zeminde koyu, koyu zeminde açık yazı) | tüm kareler |
| Türkçe metinler anahtarlı katalogdan; Nunito ve Onest yazı yüzleri; Türkçe karakterler doğru | tüm kareler |
| Uygulama simgesi ve açılış görseli (açık ve koyu) | springboard, video 1. adım |

Uygulamada başka ekran yok. Önizlemedeki 12 Gelgit ekranı (`design/preview/`) tasarım önizlemesidir, yerel uygulama değildir.

### Uygulamada olmayan ama hazır olan altyapı

- **Finans motoru** (`@tempo/financial-engine`): dönem değerlendirmesi, harcama temposu, bütçe, nakit akışı, satın alma simülasyonu, hedefler, borçlar, grup bakiyeleri, borç sadeleştirme, takvim, kur. 150 test. Henüz uygulamaya bağlı değil.
- **Veritabanı:** Postgres şeması, RLS politikaları ve RPC'ler. PGlite, Postgres 16 ve yerel Supabase yığınında test edildi. Barındırılan Supabase projesi yok.
- **Tasarım sistemi:** Gelgit token'ları (açık/koyu), kontrast denetimi, tarayıcı önizlemesi (12 ekran, 38 ekranlık envanter).

### Bilinen sınırlamalar

- **Ürün özelliği yok:** onboarding, kimlik doğrulama, cüzdan/işlem ekleme, bütçe ve grup ekranları henüz yapılmadı (Faz 2 kalanı ve Faz 3).
- **Açılış görseli:** iOS yerel açılış görselini uygulama kodundan önce cihaz temasıyla çizer. Tercih cihazdan farklıysa öbür temanın açılış görseli yaklaşık 50 ms görünür (geçiş animasyonu sırasında, karartılmış). Platform sınırı; uygulama içeriğinin ilk karesi doğru.
- **Denenmeyenler:**
  - Android: Android Studio yok, JDK 11 kurulu;
  - VoiceOver sırası ve %200 yazı boyutu;
  - fiziksel iPhone;
  - Maestro E2E (JDK 17 gerekli).
- **Supabase:** HTTP testleri yalnızca yerel yığında geçti. Barındırılan proje onay bekliyor (ADR-008).
- **CI yok.** GitHub Actions planı TEST_PLAN §5'te.
- **i18n:** Türkçe katalog kütüphanesiz (`t()`); motor hata kodlarının arayüz çevirisi yok (ADR-028).
- **`npm audit`:** 20 orta düzey uyarı (`minimatch`/`glob`, Expo CLI ve Jest araç zincirinde; uygulama paketine girmiyor). `--force` Expo'yu 52'ye indireceği için uygulanmadı.
- **Derleme:** Release derlemesi yalnızca simülatör için ve imzasız (Apple Developer hesabı yok). Paket kimliği yerel: `dev.local.tempo`.

### Kalan sorunlar ve izlenecekler

| Konu | Durum |
|---|---|
| Motordaki `LedgerTransaction.voided` alanının sunucuda karşılığı yok (AUDIT A2c) | Faz 2–3'te kaldırılacak ya da taslaklarla sınırlanacak |
| Ters yön kur dönüşümünün SQL karşılığı ve motor ↔ SQL eşleşme testi | Faz 3, kur kaydı migration'ıyla |
| 320 pt takvim hücresi 38 pt (HIG 44 pt'nin altında; WCAG 2.5.8 geçer) | Takvim ekranı yapılırken hafta/liste görünümü |
| Simülatörde iki kez gözlenen beklenmedik durum | (1) Ekran görüntüleri hazırlanırken uygulama "Açık" ile açıldı, oysa son seçim "Koyu" idi. Kayıtlı değer `light` idi ve Koyu dokunuşundan yaklaşık 1 dk sonra yazılmıştı. (2) Temiz kopyadan kurulumdan sonra uygulama ana ekran yerine Görünüm ekranında duruyordu. Kodda tercihi yazan tek yer var (`setPreference`). Belirleyici yeniden denemeler geçti: Koyu'ya dokununca değer hemen `dark` oldu, kapatıp açınca koyu açıldı. Soğuk açılış ve Expo'nun kullandığı derin bağlantıyla açılış, ikisi de ana ekranı açtı. Demo videosu da kalıcılığı gösteriyor. En olası açıklama, canlı simülatör panelinden gelen bir dokunuş. Yeniden üretilemedi; kanıtlanmadı. |
| Bu makinede iki simülatör "iPhone 17" adını taşıyor (iOS 26.1 ve 27.2) | Başlatma talimatı UDID seçeneğini de veriyor (README) |

### İnceleme paketi

Hepsi `/Users/mertmustafaarisoy/Desktop/Tempo` içinde:

| Dosya | İçerik |
|---|---|
| `review/tempo-review-2026-12-04.zip` | Kaynak kod ve belgeler (git'in izlediği dosyalar ve yeni ekran görüntüleri), ayrıca `review-media/tempo-demo-ios.mp4`. `node_modules`, `mobile/ios`, `mobile/android`, `.expo`, `.vitest`, `supabase/.temp`, `supabase/.branches`, derleme önbellekleri, `.env` ve anahtar dosyaları yok. `review/` klasörü git dışında (`.gitignore`). |
| `review/tempo-demo-ios.mp4` | 61,5 sn, 600×1304, 30 kare/sn, H.264, sessiz, Türkçe altyazılı (10 adım). iPhone 17 (iOS 26.1), Release derlemesi. Adımlar: soğuk açılış → Görünüm → Koyu → Sistem (cihaz açık) → cihaz koyu → Açık → Koyu → ana ekran → kapat ve yeniden aç (Koyu korunur). |
| `mobile/screenshots/ios/` | 8 ekran karesi (iki ekran × açık/koyu × Sistem ve sabit mod), `overview.png` (8 karenin özeti) ve iki soğuk açılış kare dizisi. Durum çubuğu saati 09:41'e sabitlendi. |

Temiz kopya doğrulamaları:
- **iOS Release derlemesi** (README'deki komutla, ZIP ile aynı dosya listesinden kurulan temiz klasörde; kaynak kod aynı, yalnızca bu turun belge düzenlemeleri yok):
  - `npm ci` 7 sn (npm önbelleği dolu);
  - `npx expo run:ios --configuration Release --device "iPhone 17" --no-bundler` yaklaşık 4 dk sürdü: prebuild, pod install, xcodebuild. Sonuç: `Build Succeeded`, 0 hata, 2 uyarı (Pods).
  - Uygulama açık olan iPhone 17'ye (iOS 26.1) kuruldu ve açıldı. Soğuk açılışta ana ekran Metro olmadan geldi.
  - README'deki `simctl launch`, `simctl ui … appearance` ve `simctl uninstall` komutları da denendi. Kaldırıp yeniden kurunca tercih varsayılan Sistem'e döndü.
  - npm 11, `@parcel/watcher` ve `fsevents` paketlerinin kurulum betiklerini çalıştırmadığını yazdı; derleme ve testler bundan etkilenmedi.
- **ZIP** (`review/tempo-review-2026-12-04.zip`, yaklaşık 6,0 MB; 204 kaynak ve belge dosyası ile video): boş bir klasöre açıldı, sonra şunlar çalıştırıldı:
  - `npm ci`: çıkış 0; 1383 paket, 11 sn.
  - `npm test`: çıkış 0. Tasarım 100 kontrast çifti ve 3/3, motor 150/150, mobil 14/14, DB 53 geçti, 15 atlandı.
  - `npm run typecheck` ve `npm run lint`: çıkış 0.
  - Sonuçlar depodakilerle aynı. Açılan klasörde `node_modules`, `mobile/ios` ve `.env` yoktu.
  - Bu sonuçlar yazıldıktan sonra ZIP yeniden oluşturuldu. Doğrulanan ZIP'ten farkı yalnızca bu dosya (`PROJECT_STATUS.md`).

### Gizli bilgi denetimi (2026-12-04)

- İzlenen 199 dosyanın adlarında `.env`, `.pem`, `.p8`, `.p12`, `.key`, keystore, `.jks`, mobileprovision, `GoogleService`/`google-services`, `settings.local`, `.npmrc` yok. Tek eşleşme `.env.example`; değerleri boş.
- Geçmişte (30 commit, tüm dallar) bu adlarla hiç dosya eklenmemiş.
- İçerik taraması geçerli ağaçta, 30 commit'in tüm farklarında ve izlenmeyen dosyalarda yapıldı. Hiç eşleşme yok. Aranan kalıplar:
  - JWT, `sb_secret_`, `sb_publishable_` ve özel anahtar başlığı;
  - AWS, Stripe, GitHub, Slack, Google, Sentry, npm, GitLab ve SendGrid anahtar kalıpları;
  - değer atanmış `*_KEY`, `secret`, `token`, `password` satırları.
- `supabase/config.jsonc` içindeki gizli değerlerin hepsi `env(...)` başvurusu.
- `supabase/.temp` ve `supabase/.branches` git dışında.
- Diskte `.env` dosyası yok.
- Mobil kodda Supabase anahtarı ya da URL'si yok.

### Mobil demoyu yerelde çalıştırma

Ayrıntılı ve doğrulanmış komutlar [README](README.md#running-the-mobile-demo-locally) içinde. Kısaca (macOS, Xcode ve iOS Simulator çalışma zamanı, Node 20.19+):

```bash
npm ci
```

```bash
cd mobile && LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 npx expo run:ios --configuration Release --device "iPhone 17" --no-bundler
```

## Kullanıcıdan beklenenler

1. **İnceleme ve gönderim.** 11 commit yerelde. Bu turun değişiklikleri (belgeler, ekran görüntüleri, `.gitignore`) commit edilmedi; karar sizde. Gönderimi siz yaparsınız.
2. **Onay gerektirenler:**
   - Supabase projesinin açılması (AB bölgesi, ücretsiz katman; ADR-008). HTTP testlerinin barındırılan projede tekrarı buna bağlı.
   - Apple Developer ve Google Play hesapları (ücretli; Simulator için gerekmez).
3. **Java 17 kurulumu.** Maestro (kurulu, 2.13.0) ve Android derlemesi JDK 17+ ister; şu an OpenJDK 11 var:

   ```bash
   brew install --cask zulu@17
   ```

4. **Android Studio** (Android emülatör testi için; Faz 2 tamamlanma ölçütü).

## ✅ Faz 2 başlangıcında tamamlananlar (ayrıntı)

### 1. Supabase HTTP engeli: teşhis ve çözüm

**Teşhis** (ayrıntı: [docs/AUDIT_2026-12.md](docs/AUDIT_2026-12.md) A7):
- Önceki oturumda `supabase start` (CLI 3.5.0) üç kez denendi. Kilit dosyalarını ve Docker soketini açtı, sonra hiçbir şey yazmadan bekledi ve SIGKILL ile durduruldu.
- Docker Desktop vekil günlüğünde o aralıkta imaj deposuna (`public.ecr.aws`) hiç istek yok. Yani CLI imaj çekmeye hiç geçmedi; takılma CLI'nin içinde, çekmeden önceydi.
- Sonraki gün aynı CLI, aynı Docker daemon'ı (yeniden başlatılmadı), aynı yapılandırma ve aynı kilit dosyalarıyla çalıştı. İlk başlatma imaj indirmeyle yaklaşık 4 dk, sonrakiler 1 dakikanın altında sürdü.
- Denetlenip elenenler:
  - portlar: 54321–54329 boş;
  - disk: 99 GB boş;
  - Docker belleği: 8 GB;
  - Docker bağlamı: `desktop-linux`;
  - komut korumalı alanı;
  - kilit günlüğü;
  - eşzamanlı başlatma.
- **Sonuç:** geçici ve yeniden üretilemeyen bir CLI takılması; kesin iç neden bilinmiyor. Veri silinmedi, mimari değişmedi.

**Çözüm** (ADR-033):
- `npm run test:db:http` yalnızca gerekli dört servisi başlatır: Postgres 17.12, GoTrue 2.199, PostgREST 16.6, Kong 2.8.1.
- Başlatma süre sınırlıdır; sınır aşılırsa süreci durdurup teşhis adımlarını yazar.
- Migration'lar `supabase migration up` ile veri silinmeden uygulanır; `db reset` çalışmaz.
- Anahtarlar ekrana yazılmaz; service role testlere verilmez.

**Gerçek HTTP testleri** (`supabase/tests/http.test.ts`, 6 → 12 test; hepsi anon anahtarı ve kullanıcı oturumuyla):
- Kimlik doğrulama: kayıt profili oluşturur; parolayla giriş aynı kullanıcıyı döndürür; yanlış parola 400; imzası bozuk JWT 401.
- Yetki: anon kişisel tabloları okuyamaz ve RPC çağıramaz; deftere doğrudan yazma reddedilir; yönetici olmayan davet açamaz (403).
- Veri yalıtımı: başka kullanıcının cüzdanı görünmez ve değiştirilemez.
- Grup üyesi; sahibin cüzdanını, gelir kaynağını, hedefini, işlemlerini, defter satırlarını, bütçe ayarını ve profilini **göremez**. Ortak gideri ve grup bakiyesini görür.
- Gruba üye olmayan kullanıcı grubu, üyeleri, giderleri ve bakiyeyi göremez.
- Davetler: token özeti okunamaz; iptal edilen davet kabul edilemez.
- Hata eşlemesi: aynı anahtarla farklı içerik HTTP 409.
- Yetki kataloğu testleri artık Supabase'in gerçek varsayılan yetkilerinde de geçiyor (yalnızca taklitte değil).

### 2. Mobil uygulama temeli (`mobile/`, ADR-032)

- **Çatı:** Expo SDK 58.1.1, React Native 0.88.1, Expo Router 58 (`src/app`), TypeScript 6 strict + `noUncheckedIndexedAccess`. Sürümler `npx expo install` ile seçildi; `expo-doctor` 20/20.
- **Gelgit teması:**
  - `mobile/tools/generate-theme.mjs`, `gelgit.tokens.json` dosyasından `src/theme/tokens.generated.ts` dosyasını üretir. Güncelliği `npm test` denetler.
  - Ekranlar renk, yazı ve ölçüye yalnızca `useTheme()` ile erişir.
  - Gezinme renkleri ve durum çubuğu `src/theme/navigation.ts` içinde token'lardan üretilir.
- **Görünüm tercihi** `system | light | dark` (ADR-026):
  - `expo-sqlite/kv-store` ile eşzamanlı ve kalıcı saklanır; ilk çizimden önce okunur.
  - `Appearance.setColorScheme` ile yerel yüzeylere (başlık, geri düğmesi, durum çubuğu) uygulanır.
- **Yazı:** Nunito ve Onest yüklenir; açılış ekranı yükleme bitene kadar kalır.
- **Metin:** anahtarlı Türkçe katalog (`src/i18n/tr.ts`) ve tipli `t()`. Kütüphane seçimi ertelendi (ADR-028).
- **Simge ve açılış:** `design/tools/render-app-icons.mjs` marka SVG'lerinden 5 PNG üretir. Açılış görselinin açık ve koyu sürümleri vardır.
- **Lint:** ham hex, `rgb()`/`hsl()` ve `left`/`right`/`marginLeft` gibi yön bağımlı stiller yasak.
- **Ekranlar:** yalnızca ana ekran (marka + Ayarlar) ve Ayarlar › Görünüm. Sahte ya da yer tutucu özellik yok.
- **Testler** (jest-expo + RNTL, 14): token rolleri iki temada eşit; katalogda boş metin ve emoji yok; tercih okuma, yedek değer, kalıcılık ve yerel uygulama; sistem modu cihazı izler, sabit mod izlemez; ana ekran satırı; gezinme ve durum çubuğu stili.

### 3. iOS Simulator doğrulaması (yerel uygulama, tarayıcı değil)

Derleme: `expo prebuild`, ardından `pod install` (UTF-8 yerel ayarıyla), ardından `xcodebuild` Release simülatör derlemesi. Cihaz iPhone 17, iOS 26.1. Kareler 2026-12-04 inceleme hazırlığında yenilendi.

| Denetim | Sonuç | Kanıt (`mobile/screenshots/ios/`) |
|---|---|---|
| Uygulama açılıyor; Nunito ve Onest yüklü; Türkçe karakterler doğru | ✅ | `home-light.png`, `home-dark.png` |
| Koyu seçimi anında uygulanıyor (başlık, geri düğmesi, durum çubuğu dahil) | ✅ | `appearance-dark-device-light.png`, video |
| Sistem modu cihazı izliyor (cihaz açık → açık, cihaz koyu → koyu, yeniden yüklemeden) | ✅ | `appearance-light.png`, `appearance-dark.png`, video |
| Açık modu cihaz koyuyken, Koyu modu cihaz açıkken sabit kalıyor | ✅ | `appearance-light-device-dark.png`, `home-light-device-dark.png`, `appearance-dark-device-light.png`, `home-dark-device-light.png` |
| Tercih kapatıp açma, yeniden kurulum ve soğuk açılış sonrası korunuyor | ✅ | video 9–10. adım; yeni derleme kurulduktan sonra da korundu |
| Soğuk açılışta yanlış temalı içerik karesi yok | ✅ | Ekran kaydı 60 kare/sn ile karelere ayrıldı. Koyu tercih + açık cihaz: içeriğin ilk karesi koyu. Açık tercih + koyu cihaz: içeriğin ilk karesi açık. `cold-start-*.png`. Demo videosunun yeniden açılış adımında da açık kare yok. |
| Yerel açılış görseli | ⚠️ platform sınırı | iOS açılış görselini uygulama kodundan önce cihaz temasıyla çizer. Tercih cihazdan farklıysa öbür temanın açılış görseli yaklaşık 50 ms görünür; bu sırada iOS geçiş animasyonu sürer ve görsel karartılmıştır. |

**Simülatörde bulunup düzeltilen iki hata** (ikisi de jest'te görünmüyordu; şimdi testle korunuyor):
1. Ana ekrandaki Görünüm satırı dikey diziliyor ve iç boşluğunu kaybediyordu. Neden: `Link asChild`, `Pressable`'ın işlev biçimli `style` değerini düşürüyordu. Çözüm: `router.push`. Koruyan test: `home.test.tsx`.
2. Cihaz koyu, tercih açıkken ayardan geri dönünce ana ekranın durum çubuğu yazısı beyaz kalıyordu (açık zeminde okunmuyordu). Neden: iOS'ta görünüm denetleyicisi tabanlı durum çubuğu açık; genel `StatusBar` geri dönüşte geçersiz kalıyor. Çözüm: native-stack `statusBarStyle` her ekran için temadan veriliyor. Koruyan test: `navigation.test.ts`. Düzeltme sonrası iki yönde de simülatörde doğrulandı.

**Denenmedi:** VoiceOver sırası, %200 yazı boyutu, Android.

## 🔄 Sürüyor

- Yok. Faz 3 başlamadı; inceleme bekleniyor.

## ⛔ Engelli / açık kapılar

| Konu | Neden | Çözüm |
|---|---|---|
| Barındırılan Supabase projesi | Dış sistemde kaynak açar | Kullanıcı onayı (ADR-008); sonra `http.test.ts` orada da çalıştırılır |
| Maestro E2E, Android derlemesi | Java 11 kurulu; JDK 17+ gerekli. Android Studio yok. | `brew install --cask zulu@17`; Android Studio kurulumu |
| Mağaza hesapları | Ücretli | Kullanıcı onayı |
| 320 pt takvim hücresi 38 pt | HIG 44 pt'nin altında (WCAG 2.5.8 geçer) | Takvim ekranı yapılırken hafta/liste görünümü |
| `npm audit`: 20 orta düzey uyarı | `minimatch`/`glob`; Expo CLI ve Jest araç zincirinde, uygulama paketine girmiyor | `--force` Expo'yu 52'ye indirir; uygulanmadı, Expo güncellemeleriyle izlenir (ARCHITECTURE §12) |

`supabase start` takılması artık engel değil. Yeniden görülmedi ve betik başlatmayı süre sınırıyla yapıyor.

## Faz 2 durumu

| # | Madde | Durum | Sonraki adım |
|---|---|---|---|
| 1 | `mobile/` iskeleti | ✅ Expo SDK 58, Router, TS strict, expo-doctor 20/20 | — |
| 2 | Token → tema modülü, `useTheme()`, lint | ✅ üreteç + güncellik testi; lint kuralları | Bileşen kütüphanesi (DESIGN_SYSTEM §9) |
| 3 | Görünüm tercihi | ✅ kalıcı, ilk kare doğru, yerel yüzeyler uyumlu (simülatörde ve videoda) | Klavye, alt sayfa ve tarih seçici gelince aynı denetim |
| 4 | Türkçe katalog | 🟡 anahtarlı `tr` + `t()` | i18next/FormatJS seçimi; motor hata kodlarının çevirisi; Hermes `Intl` denemesi |
| 5 | Finans motoru bağlantısı | ⏳ | `@tempo/financial-engine` workspace bağımlılığı olarak ana ekranda |
| 6 | Durum ekranları (yükleniyor/hata/boş) | ⏳ | Bileşenlerle birlikte |
| 7 | Onboarding ve kimlik doğrulama | ⏳ | E-posta; Supabase istemcisi yalnızca anon anahtarla (`EXPO_PUBLIC_`) |
| 8 | Supabase projesi | ⛔ onay | ADR-008 |
| 9 | Biyometrik kilit, güvenli oturum | ⏳ | expo-secure-store, expo-local-authentication |
| 10 | Maestro E2E | ⛔ JDK 17 | Kullanıcı kurulumu |
| 11 | Android | ⛔ Android Studio | Kurulum |
| 12 | CI | ⏳ | GitHub Actions: `npm ci` → typecheck → lint → `npm test`; ayrı işler `test:db:pg`, `test:db:http` |
| 13 | Gizli bilgi | ✅ depoda ve geçmişte `.env` ya da anahtar yok; mobilde Supabase anahtarı yok (2026-12-04 taraması) | İstemci eklenirken yalnızca anon anahtarı |

## Depo

- Uzak depo: `origin` → GitHub. Gönderimi kullanıcı yapar; gönderim **yapılmadı**.
- 11 commit yalnızca yerelde, `phase1/gelgit-integrity` dalında. Sonuncusu (`48773f9`, README görsel kimliği) kullanıcının commit'idir.
- `KURULUM.md` izlenmeyen bir kullanıcı notudur; depoya ve ZIP'e alınmadı.
- `mobile/ios` ve `mobile/android` üretilmiş klasörlerdir ve depoya girmez (`.gitignore`).
- `review/` (ZIP ve demo videosu) depoya girmez (ADR-034).
- Tasarım tuvalinin özgün kopyası tuvalde; depodaki `design/prototypes/` aynı dosyaların kopyası. Pusula ve Metronom arşiv olarak duruyor.

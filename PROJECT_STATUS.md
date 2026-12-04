# Proje Durumu

> Son güncelleme: 2026-12-04 · Dal: `phase1/gelgit-integrity` · Aşama: **Faz 2 başladı.** Supabase HTTP engeli çözüldü; mobil uygulamanın temeli kuruldu ve iOS Simulator'da yerel olarak doğrulandı. Ürün özelliği eklenmedi.
>
> Son test çalıştırması (2026-12-04, hepsi bu oturumda çalıştırıldı):
> - `npm test` → tasarım 100 kontrast çifti + 3 test · motor 150/150 · mobil 14/14 · DB (PGlite) 53 geçti, 15 atlandı (gerçek sunucu isteyenler).
> - `npm run test:db:pg` (Postgres 16.14, Docker) → 56 geçti, 12 atlandı (HTTP).
> - `npm run test:db:http` (yerel Supabase yığını) → 68/68, HTTP 12 dahil.
> - `npm run typecheck` → çıkış 0 · `npm run lint` → 0 sorun · `npx expo-doctor` → 20/20.
> - iOS Simulator (iPhone 17, iOS 26.1): Release derlemesi kuruldu ve açıldı; 8 kare `mobile/screenshots/ios/`.

## Kullanıcıdan beklenenler

1. **GitHub'a gönderim onayı.** Bu oturumun commit'leri yalnızca yerelde. Gönderim sizin açık onayınızla yapılır.
2. **Onay gerektirenler:**
   - Supabase projesinin açılması (AB bölgesi, ücretsiz katman; ADR-008). HTTP testlerinin barındırılan projede tekrarı buna bağlı.
   - Apple Developer ve Google Play hesapları (ücretli; Simulator için gerekmez).
3. **Java 17 kurulumu.** Maestro (kurulu, 2.13.0) ve Android derlemesi JDK 17+ ister; şu an OpenJDK 11 var:

   ```bash
   brew install --cask zulu@17
   ```

4. **Android Studio** (Android emülatör testi için; Faz 2 tamamlanma ölçütü).

## ✅ Bu oturumda tamamlananlar

### 1. Supabase HTTP engeli: teşhis ve çözüm

**Teşhis** (ayrıntı: [docs/AUDIT_2026-12.md](docs/AUDIT_2026-12.md) A7):
- Önceki oturumda `supabase start` (CLI 3.5.0) üç kez denendi. Kilit dosyalarını ve Docker soketini açtı, sonra hiçbir şey yazmadan bekledi ve SIGKILL ile durduruldu.
- Docker Desktop vekil günlüğünde o aralıkta imaj deposuna (`public.ecr.aws`) hiç istek yok. Yani CLI imaj çekmeye hiç geçmedi; takılma CLI'nin içinde, çekmeden önceydi.
- Bugün aynı CLI, aynı Docker daemon'ı (yeniden başlatılmadı), aynı yapılandırma ve aynı kilit dosyalarıyla çalıştı. İlk başlatma imaj indirmeyle yaklaşık 4 dk, sonrakiler 1 dakikanın altında sürdü.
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

Derleme: `expo prebuild`, ardından `pod install` (UTF-8 yerel ayarıyla), ardından `xcodebuild` Release simülatör derlemesi. Cihaz iPhone 17, iOS 26.1.

| Denetim | Sonuç | Kanıt (`mobile/screenshots/ios/`) |
|---|---|---|
| Uygulama açılıyor; Nunito ve Onest yüklü; Türkçe karakterler doğru | ✅ | `home-dark.png`, `home-light-device-dark.png` |
| Koyu seçimi anında uygulanıyor (başlık, geri düğmesi, durum çubuğu dahil) | ✅ | `appearance-dark.png` |
| Sistem modu cihazı izliyor (cihaz açık → açık, cihaz koyu → koyu, yeniden yüklemeden) | ✅ | `appearance-system-device-light.png`, `appearance-system-device-dark.png` |
| Açık modu cihaz koyuyken sabit kalıyor | ✅ | `appearance-light-device-dark.png` |
| Tercih yeniden kurulum ve soğuk açılış sonrası korunuyor | ✅ | koyu tercih, yeni derleme kurulduktan sonra koyu açıldı |
| Soğuk açılışta yanlış temalı içerik karesi yok | ✅ | Ekran kaydı 60 kare/sn ile karelere ayrıldı. Koyu tercih + açık cihaz: içeriğin ilk karesi koyu. Açık tercih + koyu cihaz: içeriğin ilk karesi açık. `cold-start-*.png` |
| Yerel açılış görseli | ⚠️ platform sınırı | iOS açılış görselini uygulama kodundan önce cihaz temasıyla çizer. Tercih cihazdan farklıysa öbür temanın açılış görseli yaklaşık 50 ms görünür; bu sırada iOS geçiş animasyonu sürer ve görsel karartılmıştır. |

**Simülatörde bulunup düzeltilen iki hata** (ikisi de jest'te görünmüyordu; şimdi testle korunuyor):
1. Ana ekrandaki Görünüm satırı dikey diziliyor ve iç boşluğunu kaybediyordu. Neden: `Link asChild`, `Pressable`'ın işlev biçimli `style` değerini düşürüyordu. Çözüm: `router.push`. Koruyan test: `home.test.tsx`.
2. Cihaz koyu, tercih açıkken ayardan geri dönünce ana ekranın durum çubuğu yazısı beyaz kalıyordu (açık zeminde okunmuyordu). Neden: iOS'ta görünüm denetleyicisi tabanlı durum çubuğu açık; genel `StatusBar` geri dönüşte geçersiz kalıyor. Çözüm: native-stack `statusBarStyle` her ekran için temadan veriliyor. Koruyan test: `navigation.test.ts`. Düzeltme sonrası iki yönde de simülatörde doğrulandı.

**Denenmedi:** VoiceOver sırası, %200 yazı boyutu, Android.

### 4. Belgeler

Güncellenenler:
- DECISIONS (ADR-032, ADR-033; ADR-015 ve ADR-031 sınırları);
- AUDIT_2026-12 (A7);
- ARCHITECTURE (depo ağacı, testler, mobil bağımlılıklar, `npm audit` notu);
- TEST_PLAN, ROADMAP, SECURITY, MCP_SETUP;
- DESIGN_SYSTEM, BRAND_GUIDELINES;
- CHANGELOG, README, CLAUDE.md.

## 🔄 Sürüyor

- Yok.

## ⛔ Engelli / açık kapılar

| Konu | Neden | Çözüm |
|---|---|---|
| Barındırılan Supabase projesi | Dış sistemde kaynak açar | Kullanıcı onayı (ADR-008); sonra `http.test.ts` orada da çalıştırılır |
| Maestro E2E, Android derlemesi | Java 11 kurulu; JDK 17+ gerekli. Android Studio yok. | `brew install --cask zulu@17`; Android Studio kurulumu |
| Mağaza hesapları | Ücretli | Kullanıcı onayı |
| 320 pt takvim hücresi 38 pt | HIG 44 pt'nin altında (WCAG 2.5.8 geçer) | Takvim ekranı yapılırken hafta/liste görünümü |
| `npm audit`: 20 orta düzey uyarı | `minimatch`/`glob`; Expo CLI ve Jest araç zincirinde, uygulama paketine girmiyor | `--force` Expo'yu 52'ye indirir; uygulanmadı, Expo güncellemeleriyle izlenir (ARCHITECTURE §12) |

`supabase start` takılması artık engel değil. Bu oturumda yeniden görülmedi ve betik başlatmayı süre sınırıyla yapıyor.

## Faz 2 durumu

| # | Madde | Durum | Sonraki adım |
|---|---|---|---|
| 1 | `mobile/` iskeleti | ✅ Expo SDK 58, Router, TS strict, expo-doctor 20/20 | — |
| 2 | Token → tema modülü, `useTheme()`, lint | ✅ üreteç + güncellik testi; lint kuralları | Bileşen kütüphanesi (DESIGN_SYSTEM §9) |
| 3 | Görünüm tercihi | ✅ kalıcı, ilk kare doğru, yerel yüzeyler uyumlu (simülatörde) | Klavye, alt sayfa ve tarih seçici gelince aynı denetim |
| 4 | Türkçe katalog | 🟡 anahtarlı `tr` + `t()` | i18next/FormatJS seçimi; motor hata kodlarının çevirisi; Hermes `Intl` denemesi |
| 5 | Finans motoru bağlantısı | ⏳ | `@tempo/financial-engine` workspace bağımlılığı olarak ana ekranda |
| 6 | Durum ekranları (yükleniyor/hata/boş) | ⏳ | Bileşenlerle birlikte |
| 7 | Onboarding ve kimlik doğrulama | ⏳ | E-posta; Supabase istemcisi yalnızca anon anahtarla (`EXPO_PUBLIC_`) |
| 8 | Supabase projesi | ⛔ onay | ADR-008 |
| 9 | Biyometrik kilit, güvenli oturum | ⏳ | expo-secure-store, expo-local-authentication |
| 10 | Maestro E2E | ⛔ JDK 17 | Kullanıcı kurulumu |
| 11 | Android | ⛔ Android Studio | Kurulum |
| 12 | CI | ⏳ | GitHub Actions: `npm ci` → typecheck → lint → `npm test`; ayrı işler `test:db:pg`, `test:db:http` |
| 13 | Gizli bilgi | ✅ depoda `.env` ya da anahtar yok; mobilde Supabase anahtarı yok | İstemci eklenirken yalnızca anon anahtarı |

## Depo

- Uzak depo: `origin` → GitHub. Gönderimi kullanıcı yapar; bu oturumda gönderim **yapılmadı**.
- Bu oturumun commit'leri yalnızca yerelde, `phase1/gelgit-integrity` dalında.
- `mobile/ios` ve `mobile/android` üretilmiş klasörlerdir ve depoya girmez (`mobile/.gitignore`).
- Tasarım tuvalinin özgün kopyası tuvalde; depodaki `design/prototypes/` aynı dosyaların kopyası. Pusula ve Metronom arşiv olarak duruyor.

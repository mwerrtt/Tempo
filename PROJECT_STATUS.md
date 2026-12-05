# Proje Durumu

> Son güncelleme: 2026-12-05 · Dal: `phase1/gelgit-integrity` · Aşama: **Faz 3 (kişisel finans) uygulandı; kabul incelemesi bekliyor.** Aşağıdaki kabul ölçütlerinin bir kısmı karşılanmadığı için Faz 3 **tamamlandı olarak işaretlenmedi**. Faz 4 başlamadı ve kullanıcı incelemesi olmadan başlamaz.
>
> Tüm doğrulamalar bu makinede ve **yerel** Supabase yığınında yapıldı. Barındırılan Supabase projesi yok (ADR-008 onay bekliyor). Android çalıştırılmadı.

## Faz 3 özeti

Uygulama artık gerçek bir kişisel finans uygulaması. Kullanıcı kayıt olup onboarding'i bitirdikten sonra:

- atlanabilir üç adımlı kurulumla gelir planı, sabit giderler ve ilk cüzdanı girer; tarihi geçmiş plan oluşumları için "bakiyeme yansıdı mı?" sorulur ve açılış bakiyesi buna göre uzlaştırılır;
- cüzdan (nakit, banka, dijital cüzdan, birikim, kredi kartı, diğer) açar, yeniden adlandırır, arşivler ve geri alır; kart borcu negatif açılış bakiyesidir, limit nakit sayılmaz;
- gelir, gider, iade ve transfer (kart borcu ödemesi dahil) kaydeder; farklı para birimleri arasındaki transfer elle girilen kurla kaydedilir;
- kaydı düzenler (tek sunucu işleminde ters kayıt + yeni kayıt) ya da onaylayarak siler (yalnızca ters kayıt);
- geçmişte arar, türe göre süzer, düzeltme izlerini görür; özel kategori ekler, arşivler;
- gerçek Gelgit Bugün ekranında motorun (`evaluateCycle`) hesapladığı günlük tutarı, dönem grafiğini, tahmini ve dökümü görür;
- Analiz sekmesinde dönem toplamlarını, kategori paylarını ve kayıtlara inişi görür, dönemin kayıtlarını güvenli CSV olarak paylaşır.

Ön denetimde (şartname §3) iki güvenlik boşluğu kapatıldı: parola kurtarma durumu artık kalıcı ve kapalı hatalı (ADR-039), defter RPC'si türe göre anlamsal doğrulama yapıyor (ADR-040). Gruplar ve Hedefler sekmeleri kendi fazlarına kadar devre dışı.

## Kesin test sonuçları

Hepsi 2026-12-05'te bu makinede yeniden çalıştırıldı (Apple M4 Pro, macOS 26.6.2, Node 24.23.0, npm 11.21.3). Yerel yığın: Postgres 17.12.0.006, GoTrue 2.199.0, PostgREST 16.6, Kong 2.8.1, Mailpit 1.31.3.

| Komut | Ortam | Geçti | Başarısız | Atlandı |
|---|---|---|---|---|
| `npm test` (çıkış 0) | | | | |
| ↳ tasarım | Node | 100 kontrast çifti (iki tema × 50 rol) · Vitest 10/10 | 0 | 0 |
| ↳ finans motoru | Node, Vitest | 163 (13 dosya) | 0 | 0 |
| ↳ mobil | jest-expo + RNTL | 117 (19 dosya) | 0 | 0 |
| ↳ veritabanı | PGlite (WASM Postgres) | 90 | 0 | 23 (3 eşzamanlılık + 20 HTTP; gerçek sunucu ister) |
| `npm run test:db:pg` | Docker, Postgres 16.14 | 93 | 0 | 20 (HTTP) |
| `npm run test:db:http` | yerel Supabase yığını | 113 (20 HTTP dahil) | 0 | 0 |
| `npm run typecheck` | motor, DB testleri, tasarım araçları, mobil | çıkış 0 | | |
| `npm run lint` | mobil ESLint | çıkış 0 | | |
| `npx expo-doctor` | `mobile/` | 20/20 denetim | 0 | |

Toplam (tam yığında): motor 163 + DB/HTTP 113 + mobil 117 + tasarım 10 = **403 test**, ayrıca 100 kontrast çifti. Faz 2.1 tabanı 304 testti; bu fazda DB/HTTP +31 (`phase3-ledger` 26, `phase3-http` 3, kurtarma e-postası 2), mobil +68 (8 yeni dosya).

Yeni ve değişen test dosyaları: `supabase/tests/phase3-ledger.test.ts` (26), `supabase/tests/phase3-http.test.ts` (3, mobil veri katmanı gerçek PostgREST'e karşı), `http.test.ts` (+2); mobilde `data` (14), `store` (5), `cycleInput` (8), `amountInput` (6), `financeFlows` (4), `ledgerFlows` (11), `analysis` (8), `textScale` (3), `secureStorage` (10, yeniden yazıldı), `flows` (kurtarma senaryoları).

## Uygulamada çalışan özellikler

iPhone 17 Simulator (iOS 26.1), Release derlemesi, yerel Supabase yığını. Kareler `mobile/screenshots/ios/phase3-*` altında. Faz 2.1'in aksine çoğu karede durum çubuğu saati sabitlenmedi (çekim anının saati görünür). Tüm hesaplar ve tutarlar sentetiktir. Kareler ve demo için bilerek bütçe aşımlı bir senaryo kuruldu (negatif günlük tutar).

| Özellik | Simülatör kanıtı |
|---|---|
| Kurulum: gelir → sabit gider → cüzdan, her adım atlanabilir; tarihi geçmiş maaş/kira için "henüz gerçekleşmedi / bakiyeme yansıdı" uzlaştırması | `phase3-01-setup-reconcile-light.png` |
| Bugün: motordan günlük tutar, gerçek seriden gelgit grafiği (gerçek/plan/bu hızla), plan ve bu hızla tahmin kartları, plana göre durum, Cüzdanlar ve Geçmiş girişleri | `phase3-02-today-after-setup-light.png`, `phase3-13-today-dark.png` |
| Bugün: "Bu dönem" özeti (gelen gelir, ödenen fatura, harcama, elde kalan), son kayıtlar, en çok harcanan kategoriler | `phase3-05-today-period-recent-light.png`, `phase3-08-today-top-categories-light.png`, `phase3-14-today-records-dark.png` |
| Bugün dökümü: nakit + beklenen − faturalar − ayrılan + bugünkü harcama = serbest (testli eşitlik) | `phase3-20-today-breakdown-dark.png` |
| Hızlı ekleme: tuş takımı, sık kullanılan 7 kategori, cüzdan, tarih, not; kaydetmeden önce `simulatePurchase` etki önizlemesi. Önizleme, kaydettikten sonra Bugün'ün gösterdiği rakamla aynı (−2.107,70 → −2.257,70; günlük 608 → 602) | `phase3-03-quick-add-impact-light.png`, `phase3-21-quick-add-impact-dark.png`, `phase3-04-today-after-expense-light.png` |
| Düzenleme = ters kayıt + yeni kayıt (tek işlem); eski kayıt "Düzenlendi" der ve yenisine götürür | `phase3-06-edited-original-light.png`, `phase3-07-replacement-light.png` |
| Silme: onaydan sonra yalnızca ters kayıt (aslıyla aynı tarih, veritabanında doğrulandı); Bugün eski rakama döner | `phase3-15-delete-confirm-dark.png` |
| Geçmiş: arama, tür süzgeci, sayfalama (50'şer, "Daha fazla yükle"), düzeltme izleri isteğe bağlı | `phase3-16-history-dark.png`, `phase3-17-history-corrections-dark.png` |
| Transfer (gider değil), kart borcu ödemesi notu | `phase3-18-transfer-dark.png` |
| Cüzdan formu: negatif bakiyede eksi işaretli klavye, odaklı alan klavyenin üstünde | `phase3-19-wallet-negative-keyboard-dark.png` |
| Analiz: dönem toplamları, faturalar, harcama dağılımı, kategori payları (tam %100,00), kayıtlara iniş, önceki dönemler (geçmiş dönem boş durumu) | `phase3-09-analysis-month-light.png`, `phase3-10-analysis-categories-light.png`, `phase3-12-analysis-past-empty-dark.png` |
| CSV paylaşımı: iOS paylaşım sayfası, dosya adı yalnızca tarih aralığı | `phase3-11-csv-share-light.png` |
| Büyük yazı boyutu (`accessibility-large`): düzeltme öncesi ve sonrası | `phase3-large-text-before-today.png`, `phase3-large-text-after-today.png`, `phase3-large-text-after-breakdown.png`, `phase3-large-text-after-quick-add.png` |
| Cüzdan arşivleme/geri alma, kategori ekleme/arşivleme, plan düzenleme, kredi kartı (limit, kesim ve son ödeme günü), farklı para birimli transferde elle kur | jest akış testleri ve HTTP testi; simülatörde karesi alınmadı |

**Demo videosu:** 82,8 sn, 590×1282, 30 kare/sn, 1,1 MB, koyu tema: Bugün → hızlı ekleme (Market, 150 ₺, etki önizlemesi) → kaydet → Bugün güncellenir → Geçmiş → kayıt ayrıntısı → silme onayı → ters kayıt sonrası Geçmiş. Depoya girmez; `review/` altındadır (git dışında).

Kayıt ve onboarding ekranları bu fazda değişmedi; kareleri Faz 2.1'den (`welcome-*`, `signup-*`, `onboarding-*`).

## Kabul senaryoları (şartname §9)

| Senaryo | Durum | Kanıt |
|---|---|---|
| Yeni hesap → onboarding → cüzdan ve açılış → gelir planı ve sabit gider → gerçek maaş → gider → güncel Bugün, yerel Supabase'te | ✅ | `phase3-http.test.ts` (mobil veri katmanı gerçek GoTrue/PostgREST'e karşı, sonuç `evaluateCycle` ve defterle karşılaştırılır); simülatörde kurulum → hızlı ekleme → Bugün |
| 30.000 ₺ gelir, 12.000 ₺ sabit gider, 3.000 ₺ harcama; her toplam motor ve defterle aynı | ✅ | `cycleInput.test.ts`, `analysis.test.ts`, `phase3-http.test.ts` |
| 5.000 ₺ birikim ayrımı | ⏭ Faz 4 | Birikim planı ekranı yok; Analiz'de birikim satırı gösterilmez. Motor tarafı Faz 1 testlerinde |
| Açılış bakiyesi gelir değildir; planlanan gelir bakiyeyi artırmaz; ödenen fatura iki kez düşmez | ✅ | `cycleInput.test.ts`, `financeFlows.test.tsx`, `phase3-ledger.test.ts` |
| Düzenleme ve silme: geçmiş korunur, bakiye doğru, yarıda kalan düzeltme yarım defter bırakmaz | ✅ | `correct_transaction` tek işlem; `phase3-ledger.test.ts`, `phase3-http.test.ts` (geçersiz düzeltme tümden geri alınır) |
| Tekrar deneme ve zaman aşımı: çift kayıt yok; başka kullanıcı, yanlış para birimi/kategori türü, geçersiz para birimi, dengesiz ve "dengeli ama anlamsız" kayıtlar reddedilir | ✅ | `phase3-ledger.test.ts` (PGlite, Postgres 16, yerel Supabase), `phase3-http.test.ts`, `financeFlows.test.tsx` |
| Aynı para birimli transfer ve kart ödemesi gider değil; iade ile ters kayıt farklı; elle kurla kayıt birim birim doğru, tercih değişince eski tutarlar sabit | ✅ | `phase3-ledger.test.ts`, `phase3-http.test.ts`, `engine-sql-parity.test.ts` |
| Çok cüzdan ve para birimi, eksik kur | ✅ | Cüzdanlar para birimine göre ayrı toplar; başka para birimi Bugün'e ve Analiz'e katılmaz ve bunu söyler; raporlama karşılığı yoksa "Kur eksik" |
| Gelirsiz ya da düzensiz gelir, negatif bakiye, arşivli cüzdan/kategori | ✅ | Kurulum adımları atlanabilir; `phase3-ledger.test.ts` (bakiyeyi aşan harcama, arşiv); `ledgerFlows.test.tsx` |
| Gün/ay/yıl ve saat dilimi sınırları | 🟡 | Motor testleri (ay sonu, şubat, artık yıl, yıl geçişi), "bugün kullanıcının saat diliminde" testi, sunucuda tarih üst sınırı yerel bugün + 1. Cihaz saati değiştirilerek simülatörde denenmedi |
| Çıkış/giriş ve iki sentetik kullanıcı arasında geçiş: önbellek sızmaz; ağ hatası ve yeniden deneme | ✅ | `store.test.tsx`, `financeFlows.test.tsx`; tam çevrimdışı eşitleme iddia edilmez (Faz 6) |
| iPhone 17 Simulator: cüzdan, gelir, gider, geçmiş, düzenleme, silme, transfer, Bugün; iki tema; kareler ve kısa kayıt | ✅ | Yukarıdaki kareler ve demo videosu |
| Klavye | ✅ | Odaklı alan klavyenin üstünde kalır; tutar tuş takımı sabit; negatif bakiyede eksili klavye |
| Büyük yazı boyutu | ✅ | Bulunan dört sorun düzeltildi ve testlendi (ADR-047) |
| Küçük ekran | ❌ | iPhone SE simülatörü oluşturuldu ve uygulama kuruldu, ama simülatör erişim izni verilmediği için sürülemedi ve kare alınamadı |
| VoiceOver | ❌ | Simülatörde çalıştırılmadı. Erişilebilirlik etiketleri ve rolleri jest testlerinde iddia ediliyor; okuma sırası doğrulanmadı |
| Parola sıfırlamanın iOS'ta elle denenmesi (§3) | ❌ | Kurtarma akışı jest akış testlerinde ve HTTP testinde (şablon, kod) doğrulandı; simülatörde elle yürütülmedi |
| Android | ❌ | Çalıştırılmadı (Android Studio yok, JDK 11) |

## Simülatörde bulunup düzeltilenler (bu faz)

Hepsi jest'te görünmüyordu; düzeltmelerin testleri var ve Release derlemesinde yeniden doğrulandı (ADR-047).

1. **Hızlı eklemede tuşlar kayıyordu.** Etki kartı tuş takımının üstündeydi; ilk rakamla büyüyünce tuşlar aşağı kaydı ve 1000 yerine 1888 girildi. Kart tuş takımının altına taşındı.
2. **Yeni cüzdanda bakiye alanı klavyenin altında kalıyordu.** `KeyboardAvoidingView` yerel başlığın yüksekliğini hesaba katmıyordu. `Screen` artık iOS'un `automaticallyAdjustKeyboardInsets` ayarını kullanıyor.
3. **Negatif bakiye girilemiyordu.** `inputMode`, iOS'ta `keyboardType`'ı geçersiz kılıp eksisiz klavye açıyordu; kaldırıldı.
4. **Büyük yazı boyutunda satırlar ortadan bölünüyordu** ("Harcanabil/ir", "₺5.000,0/0"), sekme etiketleri taşıyordu, "Transfer" "Tra…" oluyordu. Satır değeri etiketin altına iner, tahmin kartları alt alta dizilir, sekme etiketi 1,2 ile sınırlı, bölümlü seçim etiketi küçülerek sığar.
5. **Bugün dökümü toplanınca "Serbest" tutarını vermiyordu.** Bugünkü harcama ve ayrılan tutar satırları eklendi; eşitlik testli.

## Mimari (Faz 3)

- **Defter (ADR-040, ADR-041):** forward-only migration `20261206000000_phase3_personal_finance.sql`. `_validate_posting` her türün satır biçimini, para birimini, kategori türünü, arşiv durumunu, tutar ve tarih aralığını denetler; `post_transaction`, `correct_transaction` (ters kayıt + yeni kayıt tek işlem, idempotent), `create_wallet` (açılış bakiyesiyle), metin tutarlı okuma RPC'leri `wallet_balances`, `period_totals`, `list_transactions` (imleçle sayfalama), iki yönlü `convert_with_rate`; kaydedilmiş alanları, cüzdan para birimini ve kategori türünü koruyan tetikleyiciler. Eski migration'lar değişmedi.
- **Mobil veri katmanı (ADR-042):** `mobile/src/data/` küçük tipli önbellek (`store.tsx`, kullanıcıya anahtarlı, bayat yanıt yazmaz), metin ↔ `BigInt` para sınırı (`money.ts`), ayrıştırıcılar ve RPC işlevleri (`finance.ts`), motor girdisi kurucusu (`cycleInput.ts`), analiz ve CSV (`analysis.ts`). İstemci kimlikleri form açılışında bir kez üretilir (`expo-crypto`); tekrar deneme çift kayıt oluşturmaz.
- **Ekranlar:** `(app)/setup`, `wallets/` (liste, yeni, ayrıntı), `plans/` (liste, gelir, sabit gider), `categories/`, `add` (kipli hızlı ekleme), `transaction/[id]`, `history`, `(tabs)/analysis`; Bugün yeniden yazıldı. Yeni bileşenler: `components/finance` altında `AmountField`, `Keypad`, `TransactionForm`, `WalletForm`, `PlanForm`, `TransactionRow`, `TideChart`; `components/ui` altında `Segmented`, `Chip`, `Badge`, `Section`, `SwitchRow`.
- **Kimlik (ADR-039):** kalıcı, kapalı hatalı kurtarma işareti; parçalı Keychain deposu UTF-8 bayt sınırında, iki kuşaklı ve kesintiye dayanıklı.
- **Yeni bağımlılıklar:** `expo-crypto`, `expo-file-system`, `expo-sharing` (Expo SDK 58 sürümleri, MIT). Expo Doctor 20/20.

## Bilinen sınırlamalar ve küçük sorunlar

- **Barındırılan Supabase yok.** HTTP testleri yalnızca yerel yığında geçti (ADR-008).
- **Fiş eki yok.** Storage ile fiş ekleme bu fazda yapılmadı; arayüzde düğmesi yok (ROADMAP'te açık).
- **Taksit yok.** Kart alışverişini taksitlendirme yapılmadı; sabit gider türlerindeki "Taksit" yalnızca plan etiketidir.
- **Yabancı para gider/gelir için raporlama kuru yok.** Elle kur yalnızca farklı para birimli transferde sorulur. Başka para birimindeki cüzdandan yapılan gider kendi para biriminde kaydedilir, raporlama karşılığı boş kalır ve ekran "Kur eksik" der; Bugün ve Analiz toplamlarına katılmaz.
- **Geçmiş süzgeçleri kısmi.** Ekranda arama ve tür süzgeci var. Cüzdan süzgeci cüzdan ayrıntısından, dönem ve kategori süzgeçleri Analiz'deki inişten gelir ve kaldırılabilir; Geçmiş ekranında serbest tarih aralığı ya da kategori seçici yok.
- **Bugün dökümündeki "dönem için serbest"** açılış bakiyesinden gelen tamponu da içerir; günlük tutar ise havuza dayanır. Fark ekranda açıklanmıyor (hesap doğru, anlatım eksik).
- **Büyük yazıda** son kayıtlar listesinde ikinci satır (cüzdan · kategori) kesilebiliyor.
- **Küçük arayüz kusurları:** sabit gider adımında üst üste iki birincil düğme; Analiz'de devre dışı ok simgesi çok soluk; kayıt ayrıntısındaki "Sil" bağlantısı tehlike rengi yerine ana renkte; tek "Giren cüzdan" seçeneği otomatik seçilmiyor.
- **Kurtarma oturumu istemci korumasıdır:** sunucu, JWT `amr` dışında kurtarma oturumunu ayırt etmez (ADR-039; RLS ile kısıtlama iş listesinde).
- **`npm audit`:** 22 orta düzey uyarı (`minimatch`/`glob`; Expo CLI ve Jest araç zincirinde, uygulama paketine girmiyor). `--force` Expo'yu eski sürüme indireceği için uygulanmadı.
- **Derleme:** yalnızca simülatör için, imzasız. `mobile/ios` altında Xcode'un bıraktığı "Pods 2"/"Tempo 2" kopyaları var (git dışında, zararsız).
- **CI yok.** Biyometrik kilit yok.

## Faz 3 durumu

| # | Madde (ROADMAP) | Durum |
|---|---|---|
| 1 | Ön denetim: kurtarma akışı, parçalı depo, defter doğrulaması | ✅ ADR-039, ADR-040 |
| 2 | Tipli veri katmanı, `BigInt` güvenli para, idempotent yazma | ✅ ADR-041, ADR-042 |
| 3 | Cüzdanlar, açılış bakiyesi, arşiv/geri alma, kredi kartı ayrıntıları | ✅ |
| 4 | Atlanabilir kurulum, gelir planı, sabit giderler | ✅ ADR-043 |
| 5 | Gelir, gider, iade, transfer, kart ödemesi; düzenleme = ters kayıt | ✅ ADR-040, ADR-044 |
| 6 | Kategoriler (oluştur/düzenle/arşivle) | ✅ üst-alt ilişkisi arayüzde yok |
| 7 | Geçmiş, arama, filtre | 🟡 süzgeçler kısmi (yukarıda) |
| 8 | Fiş eki (Storage) | ⏭ ertelendi, düğme yok |
| 9 | Bugün (motorla canlı) | ✅ |
| 10 | Analiz ve CSV | ✅ ADR-045 |
| 11 | Para birimine özgü tutar girişi, elle kur kaydı, SQL ters yön dönüşümü | ✅ transferde; yabancı para gideri için raporlama kuru yok |
| 12 | Raporlama para birimi; değiştirmek kayıtları yeniden yazmaz | ✅ (HTTP testli) |
| 13 | iOS: küçük ekran, VoiceOver, parola sıfırlamanın elle denenmesi | ❌ |
| 14 | Android, barındırılan Supabase, CI | ❌ (Faz 2'den açık) |

**Neden "tamamlandı" değil:** §9'daki küçük ekran, VoiceOver ve iOS'ta elle parola sıfırlama denenmedi; Geçmiş süzgeçleri kısmi; Android çalıştırılmadı. Kabul kararı kullanıcınındır.

## Kullanıcıdan beklenenler

1. **Faz 3 kabul incelemesi.** Hangi açıkların (küçük ekran, VoiceOver, elle sıfırlama, Geçmiş süzgeçleri, fiş eki, yabancı para gideri için kur) Faz 4'ten önce kapatılacağına karar.
2. **Simülatör erişimi:** iPhone SE simülatöründe küçük ekran denemesi için izin. Simülatör hazır: "Tempo SE test" (`A75B0B96-634C-46E9-A75E-B9C24C322705`). Gerekmezse silinebilir:

   ```bash
   xcrun simctl delete A75B0B96-634C-46E9-A75E-B9C24C322705
   ```

3. **Onay gerektirenler:** Supabase projesi (AB bölgesi, ücretsiz katman; ADR-008); Apple Developer ve Google Play hesapları (ücretli).
4. **Java 17 ve Android Studio** (Android ve Maestro için; şu an OpenJDK 11):

   ```bash
   brew install --cask zulu@17
   ```

## Mobil demoyu yerelde çalıştırma

Doğrulanmış komutlar [README](README.md#running-the-mobile-demo-locally) içinde. Gereken: macOS, Xcode ve iOS Simulator, Docker Desktop, Node 22.13+, 24.3+ ya da 26+.

## Gizli bilgi

- Mobil uygulamada yalnızca publishable anahtar kullanılır; o da git dışındaki `mobile/.env.local` dosyasında. Service role ya da secret anahtar uygulamaya ve testlere girmez (HTTP testleri de kullanıcı oturumuyla çalışır).
- CSV dosyası önbellekte oluşturulur, paylaşım sayfası kapanınca silinir; oturum, anahtar ya da e-posta yazılmaz.
- Ekran kareleri ve video yalnızca sentetik veri içerir; CSV paylaşım karesi kişisel bilgi içermediği için kontrol edildi.
- Commit öncesi tarama (2026-12-05; Faz 3'ün son iki commit'indeki 50 dosya): adlarda `.env`, `.pem`, `.p8`, `.p12`, `.key`, keystore, mobileprovision, `GoogleService`, `settings.local`, `.npmrc`, `ios/` ya da `android/` derleme klasörü yok. İçerikte JWT, `sb_secret_`/`sb_publishable_` değeri, service role, özel anahtar başlığı, AWS/GitHub/Stripe/Slack/Google/GitLab/SendGrid/npm anahtar kalıbı ve gerçek e-posta adresi yok. 25 kare tek tek gözden geçirildi; yalnızca sentetik veri var.

## Depo

- Uzak depo: `origin` → GitHub. Gönderimi kullanıcı yapar; bu oturumda gönderim ve `main`'e birleştirme **yapılmadı**.
- Faz 3 `phase1/gelgit-integrity` dalında yerel commit'lerdedir:
  1. `fix`: kurtarma durumu kalıcı ve kapalı hatalı, defter türe göre doğrulanıyor;
  2. `feat(mobile)`: tipli veri katmanı, metin para sınırı, dönem girdisi kurucusu;
  3. `feat(mobile)`: cüzdanlar, planlar, atlanabilir kurulum, motordan Bugün;
  4. `feat(mobile)`: hızlı ekleme, düzenleme ve silme, geçmiş, kategoriler;
  5. `feat(mobile)`: Analiz sekmesi, dönem özeti, güvenli CSV paylaşımı;
  6. `test(db)`: Faz 3 akışı gerçek HTTP üzerinden mobil veri katmanıyla;
  7. `fix(mobile)`: büyük yazı boyutu, klavye boşluğu, tutar girişinin sabit konumu;
  8. `docs`: Faz 3 durumu, simülatör kareleri, güncel test sayıları.
- **İnceleme arşivi:** `review/tempo-faz3-review-2026-12-05.zip` ve demo videosu `review/tempo-faz3-demo-ios.mp4` (ikisi de git dışında). Arşiv `git archive` ile yalnızca izlenen dosyalardan kurulur: manifestler ve kilit dosyası, kaynak, migration'lar, testler, belgeler ve ekran kareleri. `.git`, `node_modules`, `mobile/ios`, `mobile/android`, önbellekler, `.env*`, `review/` ve video içermez. Önceki arşivler yerinde bırakıldı.
- `KURULUM.md` kullanıcının README görsel paketi notudur; içindeki `git push` komutları uygulanmadı.
- `mobile/ios`, `mobile/android`, `mobile/.env.local` ve `review/` git dışında.

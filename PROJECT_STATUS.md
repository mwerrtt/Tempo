# Proje Durumu

> Son güncelleme: 2026-12-08 · Dal: `phase1/gelgit-integrity` · Aşama: **Faz 3 (kişisel finans) uygulandı, kapanış kalite turu yapıldı; kabul incelemesi bekliyor.** VoiceOver ve Android doğrulanamadığı için Faz 3 **tamamlandı olarak işaretlenmedi**. Faz 4 başlamadı ve kullanıcı incelemesi olmadan başlamaz.
>
> Tüm doğrulamalar bu makinede ve **yerel** Supabase yığınında yapıldı. Barındırılan Supabase projesi yok (ADR-008 onay bekliyor). Android çalıştırılamadı (aşağıda engel).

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

## Kapanış kalite turu (2026-12-08)

iPhone SE (3. nesil) simülatörü "Tempo SE test" (`A75B0B96-634C-46E9-A75E-B9C24C322705`): 375×667 pt, iOS 26.1, tr-TR, Release derlemesi, yerel Supabase yığını. Üç sentetik hesap kullanıldı (`se*@ex.test`).

| Alan | Sonuç | Nasıl |
|---|---|---|
| Küçük ekran, açık ve koyu tema | ✅ | Hoş geldin, giriş, kayıt, onboarding (2 adım), kurulum (3 adım), Bugün (boş ve dolu), hızlı ekleme (gider, gelir, transfer, iade), kayıt ayrıntısı, düzenleme, silme, Geçmiş, cüzdanlar, planlar, kategoriler, Analiz, Ayarlar. Uzun cüzdan ve kategori adları, 12.345.678.901,23 ₺ gibi büyük tutarlar, klavye, alt sayfa (seçici), güvenli alanlar ve gezinme. Normal yazı boyutunda 10 sorun bulundu ve düzeltildi (aşağıda 6–13) |
| Büyük yazı, %200 | ✅ | Simülatör `accessibility-extra-extra-extra-large`; uygulama ölçeği 2,0'da sınırlar (`textScaling.max`). Bugün, grafik ve tablosu, son kayıtlar, cüzdanlar, Geçmiş, hızlı ekleme, Analiz, kategoriler, Ayarlar tarandı; 6 sorun düzeltildi (aşağıda 14–15) |
| Dokunma hedefleri | ✅ | Gün seçici hücresi SE'de 41 pt'ydi (HIG 44 pt altı), ≈44 pt'ye çıktı. Düğme, çip, bölümlü seçim, tuş takımı, satır ve sekme çubuğu bileşen düzeyinde en az 44 pt (`minTarget`) |
| Grafik erişilebilirliği | 🟡 | Gelgit grafiğinin özet erişilebilirlik etiketi ve "Günlük değerler" tablo alternatifi var; tablo SE'de ve %200'de okunur hale getirildi. Ekran okuyucunun okuduğu metin cihazda dinlenmedi |
| VoiceOver, odak sırası | ❌ | iOS Simulator'da VoiceOver yok; gerçek cihaz gerekir. Etiketler, roller ve durumlar yalnızca jest testlerinde iddia ediliyor |
| Parola sıfırlama, iOS'ta elle | ✅ | SE'de: "Parolamı unuttum" → e-posta → kod yerel Mailpit'ten alındı → uygulamada kod ve yeni parola → doğrudan uygulamaya geçildi. Ardından yerel kimlik API'siyle: eski parola reddedildi (400), yeni parola kabul edildi (200) |
| Oturum kalıcılığı ve çıkış | ✅ | Uygulama kapatılıp açılınca ve yeni Release derlemesi üzerine kurulunca oturum korundu. Çıkıştan sonra yeniden açılışta oturum gelmedi (Keychain temizlendi) |
| Hesaplar arası sızıntı | ✅ | Aynı cihazda A çıkış yaptıktan sonra B ve C girişi A'nın hiçbir verisini göstermedi (onboarding, boş Bugün, boş Analiz). Gerçek PostgREST'e B'nin oturumuyla: A'nın satırları görünmüyor (cüzdan 2/0, kayıt 11/0), A'nın cüzdanı kimlikle okunamıyor ve güncellenemiyor (0 satır), A'nın kaydı silinemiyor (403) ve düzeltilemiyor ("bulunamadı"); A'nın verisi değişmedi. Finans önbelleği yalnızca bellekte ve kullanıcı kimliğine bağlı |
| Android | ❌ | Engel aşağıda |

**Android engeli (kesin):** bu makinede Android SDK yok (`adb`, `sdkmanager`, `emulator`, `avdmanager` yok; `ANDROID_HOME` ve `~/Library/Android/sdk` yok), Android Studio yok, Gradle yok. Kurulu JDK'lar 11 ve 8; React Native 0.88 / Expo SDK 58 Android derlemesi JDK 17 ister. Ortam kurulumu kapsam dışı tutuldu.

## Kesin test sonuçları

Hepsi 2026-12-08'de bu makinede yeniden çalıştırıldı (Apple M4 Pro, macOS 26.6.2, Node 24.23.0, npm 11.21.3). Yerel yığın: Postgres 17.12.0.006, GoTrue 2.199.0, PostgREST 16.6, Kong 2.8.1, Mailpit 1.31.3.

| Komut | Ortam | Geçti | Başarısız | Atlandı |
|---|---|---|---|---|
| `npm test` (çıkış 0) | | | | |
| ↳ tasarım | Node | 100 kontrast çifti (iki tema × 50 rol) · Vitest 10/10 | 0 | 0 |
| ↳ finans motoru | Node, Vitest | 163 (13 dosya) | 0 | 0 |
| ↳ mobil | jest-expo + RNTL | 131 (21 dosya) | 0 | 0 |
| ↳ veritabanı | PGlite (WASM Postgres) | 90 | 0 | 23 (3 eşzamanlılık + 20 HTTP; gerçek sunucu ister) |
| `npm run test:db:pg` | Docker, Postgres 16.14 | 93 | 0 | 20 (HTTP) |
| `npm run test:db:http` | yerel Supabase yığını | 113 (20 HTTP dahil) | 0 | 0 |
| `npm run typecheck` | motor, DB testleri, tasarım araçları, mobil | çıkış 0 | | |
| `npm run lint` | mobil ESLint | çıkış 0 | | |
| `npx expo-doctor` | `mobile/` | 20/20 denetim | 0 | |

Toplam (tam yığında): motor 163 + DB/HTTP 113 + mobil 131 + tasarım 10 = **417 test**, ayrıca 100 kontrast çifti. Faz 2.1 tabanı 304, Faz 3 ilk teslimi 403 testti.

Kalite turunda eklenen mobil testler (+14): `dayPicker` (2, yeni), `appConfig` (3, yeni), `screen` (+1, adım değişince başa kaydırma), `i18n` (+2, bölünmez boşluk), `textField` (+2, "Bitti"), `ledgerFlows` (+4: küçük ekran ve büyük yazı düzenleri 3, düzenleme sonrası uyarı 1), `financeFlows` (gün uyarısı, mevcut teste ek). Faz 3 ilk tesliminde: `supabase/tests/phase3-ledger.test.ts` (26), `phase3-http.test.ts` (3), `http.test.ts` (+2); mobilde `data`, `store`, `cycleInput`, `amountInput`, `financeFlows`, `ledgerFlows`, `analysis`, `textScale`, `secureStorage`, `flows`.

## Uygulamada çalışan özellikler

**iPhone 17 Simulator** (iOS 26.1), Release derlemesi, yerel Supabase yığını. Kareler `mobile/screenshots/ios/phase3-*` altında. Çoğu karede durum çubuğu saati sabitlenmedi. Tüm hesaplar ve tutarlar sentetiktir. Kareler ve ilk demo için bilerek bütçe aşımlı bir senaryo kuruldu (negatif günlük tutar).

| Özellik | Simülatör kanıtı |
|---|---|
| Kurulum: gelir → sabit gider → cüzdan, her adım atlanabilir; tarihi geçmiş maaş/kira için "henüz gerçekleşmedi / bakiyeme yansıdı" uzlaştırması | `phase3-01-setup-reconcile-light.png` |
| Bugün: motordan günlük tutar, gerçek seriden gelgit grafiği (gerçek/plan/bu hızla), plan ve bu hızla tahmin kartları, plana göre durum, Cüzdanlar ve Geçmiş girişleri | `phase3-02-today-after-setup-light.png`, `phase3-13-today-dark.png` |
| Bugün: "Bu dönem" özeti (gelen gelir, ödenen fatura, harcama, elde kalan), son kayıtlar, en çok harcanan kategoriler | `phase3-05-today-period-recent-light.png`, `phase3-08-today-top-categories-light.png`, `phase3-14-today-records-dark.png` |
| Bugün dökümü: nakit + beklenen − faturalar − ayrılan + bugünkü harcama = serbest (testli eşitlik) | `phase3-20-today-breakdown-dark.png` |
| Hızlı ekleme: tuş takımı, sık kullanılan 7 kategori, cüzdan, tarih, not; kaydetmeden önce `simulatePurchase` etki önizlemesi. Önizleme, kaydettikten sonra Bugün'ün gösterdiği rakamla aynı | `phase3-03-quick-add-impact-light.png`, `phase3-21-quick-add-impact-dark.png`, `phase3-04-today-after-expense-light.png` |
| Düzenleme = ters kayıt + yeni kayıt (tek işlem); eski kayıt "Düzenlendi" der ve yenisine götürür | `phase3-06-edited-original-light.png`, `phase3-07-replacement-light.png` |
| Silme: onaydan sonra yalnızca ters kayıt (aslıyla aynı tarih, veritabanında doğrulandı); Bugün eski rakama döner | `phase3-15-delete-confirm-dark.png` |
| Geçmiş: arama, tür süzgeci, sayfalama (50'şer, "Daha fazla yükle"), düzeltme izleri isteğe bağlı | `phase3-16-history-dark.png`, `phase3-17-history-corrections-dark.png` |
| Transfer (gider değil), kart borcu ödemesi notu | `phase3-18-transfer-dark.png` |
| Cüzdan formu: negatif bakiyede eksi işaretli klavye, odaklı alan klavyenin üstünde | `phase3-19-wallet-negative-keyboard-dark.png` |
| Analiz: dönem toplamları, faturalar, harcama dağılımı, kategori payları (tam %100,00), kayıtlara iniş, önceki dönemler | `phase3-09-analysis-month-light.png`, `phase3-10-analysis-categories-light.png`, `phase3-12-analysis-past-empty-dark.png` |
| CSV paylaşımı: iOS paylaşım sayfası, dosya adı yalnızca tarih aralığı | `phase3-11-csv-share-light.png` |
| Büyük yazı boyutu (`accessibility-large`), ilk tur: düzeltme öncesi ve sonrası | `phase3-large-text-*.png` |
| Cüzdan arşivleme/geri alma, kategori ekleme/arşivleme, plan düzenleme, kredi kartı (limit, kesim ve son ödeme günü), farklı para birimli transferde elle kur | jest akış testleri ve HTTP testi; simülatörde karesi alınmadı |

**iPhone SE simülatörü** (kalite turu), kareler `mobile/screenshots/ios/phase3-se-*` (34 kare):

| Konu | Kareler |
|---|---|
| Onboarding: 2. adım en üstte açılır, dönem önizlemesi | `phase3-se-01`, `-02` |
| Kurulum: adım geçişinde ve sabit gider eklendikten sonra başa kaydırma | `phase3-se-03`, `-04` |
| Yeni hesap boş Bugün (hesap yalıtımı) | `phase3-se-05` |
| Açık tema: Bugün, hızlı ekleme, büyük tutarda etki önizlemesi, Geçmiş, grafik tablosu, Analiz | `phase3-se-06` – `-11` |
| Uzun cüzdan ve kategori adları; plan formunda gün uyarısı; silme onayı; sayı klavyesinde "Bitti"; Türkçe metin menüsü | `phase3-se-12` – `-17` |
| Koyu tema: Bugün, cüzdanlar, Geçmiş, Analiz | `phase3-se-18` – `-21` |
| %200 yazı: Bugün, düğmeler, son kayıtlar, cüzdanlar, Analiz, kategoriler, grafik tablosu | `phase3-se-22` – `-28` |
| Düzeltme öncesi: onboarding kaydırılmış, etki satırı bölünmüş, "Done", %200'de son kayıtlar, cüzdanlar ve Analiz bütçesi | `phase3-se-before-01` – `-06` |

**Demo videoları** (depoya girmez, `review/` altında, git dışında):
- `tempo-faz3-se-demo-final.mp4`: 46,8 sn, 540×960, 30 kare/sn, ≈1,0 MB, SE, açık tema, son derleme. Bugün → hızlı ekleme (Elektrik 850 ₺, etki önizlemesi) → kaydet → Bugün güncellenir → Geçmiş → kayıt ayrıntısı → 920 ₺'ye düzenleme (uyarı yanıp sönmeden) → asıl kayıt "Düzenlendi", yenisi → silme onayı → düzeltme izleri → Bugün eski rakama döner. Boş bekleme anları kırpıldı.
- `tempo-faz3-demo-ios.mp4` (iPhone 17, koyu tema, 82,8 sn) ve `tempo-faz3-se-demo.mp4` (SE, düzeltme öncesi derleme; 84. saniyede düzenleme sonrası uyarının yanıp sönmesi görülür, bu kayıtla bulundu).

Kayıt ve giriş ekranları kalite turunda değişmedi (kareleri Faz 2.1'den: `welcome-*`, `signup-*`). Onboarding'in 2. adımı değişti: başa kaydırma, gün seçici ızgarası, dönem aralığında bölünmez boşluk.

## Kabul senaryoları (şartname §9)

| Senaryo | Durum | Kanıt |
|---|---|---|
| Yeni hesap → onboarding → cüzdan ve açılış → gelir planı ve sabit gider → gerçek maaş → gider → güncel Bugün, yerel Supabase'te | ✅ | `phase3-http.test.ts` (mobil veri katmanı gerçek GoTrue/PostgREST'e karşı, sonuç `evaluateCycle` ve defterle karşılaştırılır); simülatörde kurulum → hızlı ekleme → Bugün (iPhone 17 ve SE) |
| 30.000 ₺ gelir, 12.000 ₺ sabit gider, 3.000 ₺ harcama; her toplam motor ve defterle aynı | ✅ | `cycleInput.test.ts`, `analysis.test.ts`, `phase3-http.test.ts` |
| 5.000 ₺ birikim ayrımı | ⏭ Faz 4 | Birikim planı ekranı yok; Analiz'de birikim satırı gösterilmez. Motor tarafı Faz 1 testlerinde |
| Açılış bakiyesi gelir değildir; planlanan gelir bakiyeyi artırmaz; ödenen fatura iki kez düşmez | ✅ | `cycleInput.test.ts`, `financeFlows.test.tsx`, `phase3-ledger.test.ts` |
| Düzenleme ve silme: geçmiş korunur, bakiye doğru, yarıda kalan düzeltme yarım defter bırakmaz | ✅ | `correct_transaction` tek işlem; `phase3-ledger.test.ts`, `phase3-http.test.ts`; SE demo videosu |
| Tekrar deneme ve zaman aşımı: çift kayıt yok; başka kullanıcı, yanlış para birimi/kategori türü, geçersiz para birimi, dengesiz ve "dengeli ama anlamsız" kayıtlar reddedilir | ✅ | `phase3-ledger.test.ts` (PGlite, Postgres 16, yerel Supabase), `phase3-http.test.ts`, `financeFlows.test.tsx` |
| Aynı para birimli transfer ve kart ödemesi gider değil; iade ile ters kayıt farklı; elle kurla kayıt birim birim doğru, tercih değişince eski tutarlar sabit | ✅ | `phase3-ledger.test.ts`, `phase3-http.test.ts`, `engine-sql-parity.test.ts` |
| Çok cüzdan ve para birimi, eksik kur | ✅ | Cüzdanlar para birimine göre ayrı toplar; başka para birimi Bugün'e ve Analiz'e katılmaz ve bunu söyler; raporlama karşılığı yoksa "Kur eksik" |
| Gelirsiz ya da düzensiz gelir, negatif bakiye, arşivli cüzdan/kategori | ✅ | Kurulum adımları atlanabilir; `phase3-ledger.test.ts` (bakiyeyi aşan harcama, arşiv); `ledgerFlows.test.tsx` |
| Gün/ay/yıl ve saat dilimi sınırları | 🟡 | Motor testleri (ay sonu, şubat, artık yıl, yıl geçişi), "bugün kullanıcının saat diliminde" testi, sunucuda tarih üst sınırı yerel bugün + 1. Cihaz saati değiştirilerek simülatörde denenmedi |
| Çıkış/giriş ve iki sentetik kullanıcı arasında geçiş: önbellek sızmaz; ağ hatası ve yeniden deneme | ✅ | `store.test.tsx`, `financeFlows.test.tsx`; SE'de A → B → C geçişi ve HTTP yalıtım denemesi (yukarıda). Tam çevrimdışı eşitleme iddia edilmez (Faz 6) |
| iOS Simulator: cüzdan, gelir, gider, geçmiş, düzenleme, silme, transfer, Bugün; iki tema; kareler ve kısa kayıt | ✅ | iPhone 17 ve SE kareleri, iki demo videosu |
| Klavye | ✅ | Odaklı alan klavyenin üstünde kalır; tutar tuş takımı sabit; negatif bakiyede eksili klavye; sayı klavyesi düğmesi "Bitti" |
| Büyük yazı boyutu (%200 dahil) | ✅ | ADR-047 (ilk tur) ve ADR-048 (%200, SE) |
| Küçük ekran | ✅ | iPhone SE, açık ve koyu; bulunan sorunlar düzeltildi ve testlendi (ADR-048) |
| VoiceOver | ❌ | iOS Simulator'da VoiceOver yok; gerçek cihazda denenmedi. Etiketler ve roller jest testlerinde |
| Parola sıfırlamanın iOS'ta elle denenmesi (§3) | ✅ | SE'de uçtan uca, kod yerel Mailpit'ten; eski parola reddedildi, yeni parola kabul edildi |
| Android | ❌ | Android SDK, emülatör ve Android Studio yok; JDK 17 yok (JDK 11 ve 8 var) |

## Simülatörde bulunup düzeltilenler

Hiçbiri jest'te görünmüyordu (jest düzeni ölçmez); düzeltmelerin testleri var ve Release derlemesinde yeniden doğrulandı.

**Faz 3 ilk teslimi, iPhone 17 (ADR-047):**

1. Hızlı eklemede etki kartı tuş takımının üstündeydi; ilk rakamla büyüyünce tuşlar kaydı ve 1000 yerine 1888 girildi. Kart tuş takımının altına taşındı.
2. Yeni cüzdanda bakiye alanı klavyenin altında kalıyordu. `Screen` artık iOS'un `automaticallyAdjustKeyboardInsets` ayarını kullanıyor.
3. Negatif bakiye girilemiyordu: `inputMode` iOS'ta eksisiz klavye açıyordu; kaldırıldı.
4. Büyük yazı boyutunda satırlar ortadan bölünüyordu, sekme etiketleri taşıyordu, "Transfer" "Tra…" oluyordu.
5. Bugün dökümü toplanınca "Serbest" tutarını vermiyordu; eksik satırlar eklendi, eşitlik testli.

**Kapanış kalite turu, iPhone SE ve %200 yazı (ADR-048):**

6. Gün seçici hücreleri 41 pt'ydi ve ızgaranın sağında ≈23 pt boşluk kalıyordu (onboarding, kurulum, plan formu). Yedişerli satırlar ve esnek hücreler; ≈44 pt.
7. Onboarding'in 2. adımı önceki kaydırma konumunda açılıyor, "Adım 2/2" başlığı görünmüyordu. Kurulumda sabit gider eklenince yeni form en altta kalıyor, "Eklenenler" listesi ekran dışındaydı. Adım ya da form değişince ekran başa kayar.
8. "32 gün", "26/32. gün" SE'de sayı ile "gün" arasından bölünüyordu; bölünmez boşluk.
9. Türkçe cihazda iOS sistem metinleri İngilizceydi (metin menüsü); uygulama Türkçe yerelleştirme bildiriyor. Sayı klavyesinin üstündeki "Done", React Native'in kendi çeviri paketinden geldiği için katalogdaki "Bitti" ile değiştirildi.
10. Plan formunda gün seçilmeden kaydedilince kira için bile "Önce maaş gününü seç." çıkıyordu; plana özgü uyarı.
11. Hızlı eklemede büyük tutarda etki satırının etiketi "Bugü/n/kalan" diye bölünüyordu; etiket doğal genişliğinde kalır, tutar gerekirse alt satıra iner.
12. Silme açıklamasında düz tırnak; Türkçe tırnak.
13. Bugün grafiğinin tablo alternatifinde SE'de "Gerçek" ve "Plan" sütunları bitişiyordu.
14. %200'de grafik eksen etiketleri üst üste biniyordu.
15. %200'de "Cüzdan/lar" düğmesi, son kayıt başlıkları ("Çocuk o…"), cüzdan satırı ve rozeti ("Harc/anab/ilir"), Analiz kategori satırı bölünüyor ya da kesiliyordu; Analiz bütçe satırlarında etiket hiç görünmüyordu. Büyük yazıda bu satırlar alt alta dizilir.
16. Düzenleme kaydedilince form kapanırken bir an "Bu kayıt zaten düzeltildi ya da silindi" uyarısı görünüyordu (demo kaydı kare kare incelenirken bulundu). Ekran açılışta düzenlenebilir bulduğu kaydı hatırlar.
17. `test:db:pg` betiği, Postgres imajının ilk kurulumdaki geçici sunucusunu "hazır" sanıp yeniden başlatmanın ortasına sorgu gönderebiliyordu; hazırlık artık TCP üzerinden sorulur.

## Mimari (Faz 3)

- **Defter (ADR-040, ADR-041):** forward-only migration `20261206000000_phase3_personal_finance.sql`. `_validate_posting` her türün satır biçimini, para birimini, kategori türünü, arşiv durumunu, tutar ve tarih aralığını denetler; `post_transaction`, `correct_transaction` (ters kayıt + yeni kayıt tek işlem, idempotent), `create_wallet` (açılış bakiyesiyle), metin tutarlı okuma RPC'leri `wallet_balances`, `period_totals`, `list_transactions` (imleçle sayfalama), iki yönlü `convert_with_rate`; kaydedilmiş alanları, cüzdan para birimini ve kategori türünü koruyan tetikleyiciler. Eski migration'lar değişmedi; kalite turunda migration eklenmedi.
- **Mobil veri katmanı (ADR-042):** `mobile/src/data/` küçük tipli önbellek (`store.tsx`, kullanıcıya anahtarlı, yalnızca bellekte, bayat yanıt yazmaz), metin ↔ `BigInt` para sınırı (`money.ts`), ayrıştırıcılar ve RPC işlevleri (`finance.ts`), motor girdisi kurucusu (`cycleInput.ts`), analiz ve CSV (`analysis.ts`). İstemci kimlikleri form açılışında bir kez üretilir (`expo-crypto`); tekrar deneme çift kayıt oluşturmaz.
- **Ekranlar:** `(app)/setup`, `wallets/` (liste, yeni, ayrıntı), `plans/` (liste, gelir, sabit gider), `categories/`, `add` (kipli hızlı ekleme), `transaction/[id]`, `history`, `(tabs)/analysis`; Bugün yeniden yazıldı. Bileşenler: `components/finance` altında `AmountField`, `Keypad`, `TransactionForm`, `WalletForm`, `PlanForm`, `TransactionRow`, `TideChart`; `components/ui` altında `Segmented`, `Chip`, `Badge`, `Section`, `SwitchRow`.
- **Küçük ekran ve büyük yazı (ADR-047, ADR-048):** `useStackedLayout` (ölçek ≥ 1,3) satırları alt alta dizer; `Screen` `scrollToTopKey` alır; `DayPicker` esnek ızgara.
- **iOS yerelleştirme (ADR-048):** `CFBundleAllowMixedLocalizations` ve Expo `locales: { tr }` (`mobile/locales/tr.json`, yalnızca uygulama adı). Kullanıcı metinleri yine `src/i18n` kataloğundan; bu bir çeviri altyapısı değildir (ADR-028).
- **Kimlik (ADR-039):** kalıcı, kapalı hatalı kurtarma işareti; parçalı Keychain deposu UTF-8 bayt sınırında, iki kuşaklı ve kesintiye dayanıklı.
- **Bağımlılıklar:** Faz 3'te `expo-crypto`, `expo-file-system`, `expo-sharing` (Expo SDK 58 sürümleri, MIT); kalite turunda yeni bağımlılık yok. Expo Doctor 20/20.

## Bilinen sınırlamalar ve küçük sorunlar

- **VoiceOver doğrulanmadı.** Simülatörde yok; gerçek iPhone gerekir.
- **Android çalıştırılmadı** (engel yukarıda).
- **Barındırılan Supabase yok.** HTTP testleri yalnızca yerel yığında geçti (ADR-008).
- **Fiş eki yok.** Storage ile fiş ekleme bu fazda yapılmadı; arayüzde düğmesi yok (ROADMAP'te açık).
- **Taksit yok.** Kart alışverişini taksitlendirme yapılmadı; sabit gider türlerindeki "Taksit" yalnızca plan etiketidir.
- **Yabancı para gider/gelir için raporlama kuru yok.** Elle kur yalnızca farklı para birimli transferde sorulur. Başka para birimindeki cüzdandan yapılan gider kendi para biriminde kaydedilir, raporlama karşılığı boş kalır ve ekran "Kur eksik" der; Bugün ve Analiz toplamlarına katılmaz.
- **Geçmiş süzgeçleri kısmi.** Ekranda arama ve tür süzgeci var. Cüzdan süzgeci cüzdan ayrıntısından, dönem ve kategori süzgeçleri Analiz'deki inişten gelir ve kaldırılabilir; Geçmiş ekranında serbest tarih aralığı ya da kategori seçici yok.
- **Bugün dökümündeki "dönem için serbest"** açılış bakiyesinden gelen tamponu da içerir; günlük tutar ise havuza dayanır. Fark ekranda açıklanmıyor (hesap doğru, anlatım eksik).
- **Küçük arayüz kusurları:** sabit gider adımında üst üste iki birincil düğme; Analiz'de devre dışı ok simgesi çok soluk; kayıt ayrıntısındaki "Sil" bağlantısı tehlike rengi yerine ana renkte; tek "Giren cüzdan" seçeneği otomatik seçilmiyor; yerel başlık metni büyük yazıda büyümez (iOS davranışı).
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
| 13 | iOS: küçük ekran, %200 yazı, VoiceOver, parola sıfırlamanın elle denenmesi | 🟡 küçük ekran, %200 ve parola sıfırlama ✅ (ADR-048); VoiceOver ❌ |
| 14 | Android, barındırılan Supabase, CI | ❌ (Faz 2'den açık) |

**Neden "tamamlandı" değil:** §9'daki VoiceOver denetimi yapılamadı (gerçek cihaz gerekir); Android çalıştırılamadı; Geçmiş süzgeçleri kısmi; fiş eki ertelendi; barındırılan Supabase ve CI yok. Kabul kararı kullanıcınındır.

## Kullanıcıdan beklenenler

1. **Faz 3 kabul incelemesi.** Hangi açıkların (VoiceOver, Android, Geçmiş süzgeçleri, fiş eki, yabancı para gideri için kur) Faz 4'ten önce kapatılacağına karar.
2. **VoiceOver:** gerçek bir iPhone'da denemek için imzalı geliştirme derlemesi gerekir (Apple Developer hesabı ya da kişisel takım ile Xcode'dan cihaza kurulum).
3. **Android için:** JDK 17 ve Android Studio (SDK, emülatör). Şu an JDK 11 ve 8 var:

   ```bash
   brew install --cask zulu@17
   ```

   ```bash
   brew install --cask android-studio
   ```

4. **Onay gerektirenler:** Supabase projesi (AB bölgesi, ücretsiz katman; ADR-008); Apple Developer ve Google Play hesapları (ücretli).
5. **SE simülatörü** artık gerekmezse silinebilir:

   ```bash
   xcrun simctl delete A75B0B96-634C-46E9-A75E-B9C24C322705
   ```

## Mobil demoyu yerelde çalıştırma

Doğrulanmış komutlar [README](README.md#running-the-mobile-demo-locally) içinde. Gereken: macOS, Xcode ve iOS Simulator, Docker Desktop, Node 22.13+, 24.3+ ya da 26+.

## Gizli bilgi

- Mobil uygulamada yalnızca publishable anahtar kullanılır; o da git dışındaki `mobile/.env.local` dosyasında. Service role ya da secret anahtar uygulamaya ve testlere girmez (HTTP testleri de kullanıcı oturumuyla çalışır).
- CSV dosyası önbellekte oluşturulur, paylaşım sayfası kapanınca silinir; oturum, anahtar ya da e-posta yazılmaz.
- Ekran kareleri ve videolar yalnızca sentetik veri içerir (`se*@ex.test` hesapları, uydurma tutarlar). Test parolaları ve sıfırlama kodu depoya, belgelere ve karelere girmedi.
- Commit öncesi tarama (2026-12-08, kalite turunun tüm dosyaları): adlarda `.env`, `.pem`, `.p8`, `.p12`, `.key`, keystore, mobileprovision, `GoogleService`, `settings.local`, `.npmrc`, `ios/` ya da `android/` derleme klasörü yok. İçerikte JWT, `sb_secret_`/`sb_publishable_` değeri, service role, özel anahtar başlığı, bulut ve servis anahtar kalıbı ve gerçek e-posta adresi yok. 34 SE karesi tek tek gözden geçirildi.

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
  8. `docs`: Faz 3 durumu, simülatör kareleri, güncel test sayıları;
  9. `fix(mobile)`: küçük ekran ve %200 yazı düzenleri, iOS'ta Türkçe sistem metinleri;
  10. `fix(mobile)`: düzenleme kaydedilirken uyarının yanıp sönmesi;
  11. `fix(db)`: `test:db:pg` hazırlık denetimi TCP üzerinden;
  12. `docs`: kalite turu sonuçları, SE kareleri, güncel test sayıları.
- **İnceleme arşivi:** `review/tempo-faz3-review-2026-12-08.zip` ve demo videoları (hepsi git dışında). Arşiv `git archive` ile yalnızca izlenen dosyalardan kurulur: manifestler ve kilit dosyası, kaynak, migration'lar, testler, belgeler ve ekran kareleri. `.git`, `node_modules`, `mobile/ios`, `mobile/android`, önbellekler, `.env*`, `review/` ve video içermez. Önceki arşivler yerinde bırakıldı.
- `KURULUM.md` kullanıcının README görsel paketi notudur; içindeki `git push` komutları uygulanmadı.
- `mobile/ios`, `mobile/android`, `mobile/.env.local` ve `review/` git dışında.

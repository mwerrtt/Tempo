# Proje Durumu

> Son güncelleme: 2026-12-27 · Dal: `phase1/gelgit-integrity` · Aşama: **ilk sürümün özellikleri yazıldı, arayüz baştan yapıldı (Ritim, ADR-055) ve yerelde test edildi; uygulama yayımlanmadı.**
>
> Bütün doğrulamalar bu makinede, **yerel** Supabase yığınında ve iOS Simulator'da yapıldı. Android, gerçek cihaz ve barındırılan sunucu denenmedi. Yasal metinleri hukukçu incelemedi; KVKK uyumluluğu iddia edilmez.

## Yayına ne kaldı

Kod tarafında bilinen bir eksik özellik yok; kalanlar karar, hesap ve sözleşme gerektiriyor. Sıralı liste: [docs/RELEASE_PLAN.md](docs/RELEASE_PLAN.md).

| Engel | Kimde |
|---|---|
| Veri sorumlusunun adı, adresi, destek e-postası; alan adı | Ürün sahibi |
| Aydınlatma metni ve koşulların hukukçu incelemesi | Ürün sahibi |
| Yurt dışı aktarım için standart sözleşme ve Kurul bildirimi (KVKK m.9) | Ürün sahibi |
| Barındırılan Supabase projesi, SMTP sağlayıcısı (ADR-008 onayı) | Ürün sahibi onayı, sonra kurulum |
| Apple Developer ve Google Play hesapları (ücretli) | Ürün sahibi |
| Android derlemesi: JDK 17 ve Android SDK bu makinede yok | Kurulum izni |
| Gerçek iPhone'da VoiceOver, Face ID ve bildirim denemesi | Cihaz ve imzalama |

## Logo, karşılama ve düğmeler (2026-12-26, ADR-056)

- **Logo:** sarkaç gibi sallanan T; simge, açılış, kilit ekranı ve README görseli aynı çizimden.
- **Karşılama:** dev logo, "Tempo" ve slogan. Logo tutulup bırakılabilir (`components/SwingingMark.tsx`), zemin salınıma göre gök, safran ve nar rengine geçer.
- **Düğmeler:** hap biçimi; "Kayıt ol" ve "Giriş yap" yan yana, büyük yazıda alt alta.
- **Simülatörde görüldü** (iPhone SE 3. nesil, iOS 26.1, Release): açılış salınımı, tutup bırakma, koyu tema, büyük yazı, giriş ve kayıt ekranları, ana ekrandaki simge; içeride Bugün, Gruplar, Hedefler ve hızlı ekleme.
- **Alt çubuk:** "Bugün" simgesi de sarkaç oldu (`components/Icon.tsx`). Son Release derlemesi iPhone 17 Pro Max ve iPhone SE simülatörlerinde (iOS 26.1) açık ve koyu temada, büyük yazıda denendi; `mobile/screenshots/ios/` altındaki `ritim-*` kareleri ve `overview.png` bu derlemeden yeniden alındı (2026-12-27).
- **iCloud uyarısı:** proje iCloud'a eşitlenen Masaüstü'nde. Disk dolunca macOS dosyaları diskten kaldırıyor; derleme yarıda kalabiliyor ve testler migration'ları boş okuyup `relation "public.profiles" does not exist` verebiliyor. Dosyalar inince düzeliyor (`find supabase packages mobile/src -flags +dataless -type f -exec cat {} + > /dev/null`). Kalıcı çözüm: projeyi eşitlenmeyen bir klasöre taşımak.
- **Denenmedi:** hareket azaltma ayarı cihazda (yalnızca testle), VoiceOver, Android, gerçek cihaz.

## Yeni arayüz: Ritim (2026-12-25, ADR-055)

- **Kimlik:** yeni logo (ertesi gün değişti, ADR-056), uygulama simgesi, açılış görselleri, palet, yazı (Barlow), simge seti, slogan. Tek kaynak `design/tokens/ritim.tokens.json`; Gelgit arşivde.
- **Bugün:** tempoya göre renk alan üst alan, dönemin her günü bir çubuk, altında dönem sonu grafiği.
- **Analiz:** gelirin nereye gittiği, plana göre durum, gün gün harcama, haftanın günleri, kategori payları.
- **Diğer ekranlar:** hedef basamakları, grup bakiye çubukları, bütçede "bugün" çizgisi, takvimde nakit çubuğu, kartsız listeler.
- **Motor:** `dailyRhythm`, `weekdayAverages` (yalnızca okuma; hesap kuralı değişmedi).
- **Simülatörde gezildi** (iPhone 17 Pro Max açık, koyu, büyük yazı; iPhone SE açık): kareler `mobile/screenshots/ios/ritim-*`. Bulunan ve düzeltilenler: tema başka sekmedeyken değişince durum çubuğunun okunmaması, büyük yazıda baş rakamın üstünde boşluk ve bölümlü seçimde eşit olmayan yazı boyları, grafikte "Bugün" etiketinin yeri, iki farklı eksi işareti.
- **Yeni arayüzde denenmedi:** Android, gerçek cihaz, VoiceOver, SE'de koyu tema ve büyük yazı, `phase3-*` karelerindeki akışların tamamı (o kareler eski arayüzdür).

## Önceki turda eklenenler (ADR-049–054)

- **Gruplar:** davet, gider (dört bölüşüm yöntemi, çoklu ödeyen, elle kur), en az ödemeyle hesaplaşma ve onay, kendi payını deftere aktarma, üyeler, hareketler.
- **Planlama:** hedefler, harcama planı, borç ve alacaklar, finansal takvim, kart taksiti.
- **Geçmiş:** cüzdan, kategori, hazır dönem, borç ve grup süzgeçleri.
- **Güvenlik ve veri hakları:** uygulama kilidi, yerel hatırlatıcılar, veri indirme, hesap silme, yasal metinler, kayıtta koşul ve 18 yaş onayı.
- **Yayın:** eksik ayarla başlamayan mağaza derlemesi, iOS gizlilik bildirimi, `eas.json`, yasal sayfa üreticisi, CI iş akışı, mağaza metni.

## Kesin test sonuçları (2026-12-27)

| Komut | Geçti | Başarısız | Atlandı |
|---|---|---|---|
| Tasarım (`npm run test:design`) | 112 kontrast çifti, 10 test | 0 | 0 |
| Motor (`npm run test:engine`) | 173 | 0 | 0 |
| Mobil (`npm run test -w @tempo/mobile`) | 191 | 0 | 0 |
| Veritabanı, PGlite (`npm run test:db`) | 111 | 0 | 28 (gerçek sunucu ister) |
| Veritabanı, Postgres 16 (`npm run test:db:pg`) | 114 | 0 | 25 (HTTP) |
| Yerel Supabase, HTTP dahil (`npm run test:db:http`) | 139 | 0 | 0 |
| `npm run typecheck` · `npm run lint` | hatasız | | |
| `npx expo-doctor` | 20/20 | | |

CI dosyası yazıldı ama GitHub'da hiç çalışmadı (gönderim yapılmadı).

## Simülatör denetimi

iPhone 17, iOS 26.1 simülatörü, Release derlemesi, koyu tema, yerel sunucu, sentetik hesap (2026-12-24).

- **Gezildi:** kayıt ve giriş, Bugün, Yönet, bütçeler, borçlar, takvim, gruplar (gider ekleme, gider ayrıntısı, ödeşme, üyeler, geçmiş), hedefler, hatırlatıcı izni, uygulama kilidi ayarı, Ayarlar.
- **Düzeltildi, testli:** takvimde haftanın günü kayması, takvim ile Bugün arasındaki kuruş farkı, alan kişinin kendi kaydettiği ödeme için ikinci onay istenmesi.
- **Düzeltildi, simülatörde yeniden görülmedi:** "Geri" düğmesinin sesli adı, grup yenile simgesi, kayıt onayı etiketi, anahtarların dikey hizası. Kurulu derleme bu düzeltmelerden öncedir.
- **Henüz gezilmedi:** Verilerim (indirme, hesap silme), kart taksiti formu, geçmiş süzgeçleri, davetle katılma, yeni grup, bütçe ve borç düzenleme; yeni ekranlarda açık tema, iPhone SE ve büyük yazı. Yeni ekran görüntüsü ve video alınmadı.

## Bilinen sınırlamalar

- İlk sürümde bilerek yok (ADR-054): çevrimdışı kayıt, canlı güncelleme, push, Apple/Google ile giriş, fiş eki, otomatik kur, PDF/XLSX rapor.
- Grup ekranı açılınca ve elle yenilenince güncellenir.
- Davet bağlantısı uygulama yüklü değilse açılmaz; mesajdaki kod uygulamada elle yapıştırılır.
- Yabancı para gider ve gelir için raporlama kuru sorulmaz; "Kur eksik" gösterilir.
- Hatırlatıcılar en çok 90 gün ilerisini kurar; uygulama o süre açılmazsa yenisi kurulmaz.
- Uygulama kilidi arayüz korumasıdır. Kurtarma oturumu sunucuda ayırt edilmez (ADR-039).
- `npm audit --omit=dev`: 22 orta, 2 yüksek; değerlendirme [SECURITY.md](docs/SECURITY.md) sonunda.

## Depo

- Her şey yerel commit'lerde. GitHub'a gönderim ve `main`'e birleştirme **yapılmadı**.
- `mobile/ios`, `mobile/android`, `mobile/.env.local` ve `review/` git dışında. Kareler yalnızca sentetik veri içerir.
- `KURULUM.md` kullanıcının notudur; içindeki komutlar uygulanmadı.

---

## Arşiv: Faz 3 kanıtları (2026-12-08)

> O tarihteki durumu anlatır; güncel durum yukarıdadır.

### Kapanış kalite turu (2026-12-08)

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

### Uygulamada çalışan özellikler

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

### Kabul senaryoları (şartname §9)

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

### Simülatörde bulunup düzeltilenler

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

### Mimari (Faz 3)

- **Defter (ADR-040, ADR-041):** forward-only migration `20261206000000_phase3_personal_finance.sql`. `_validate_posting` her türün satır biçimini, para birimini, kategori türünü, arşiv durumunu, tutar ve tarih aralığını denetler; `post_transaction`, `correct_transaction` (ters kayıt + yeni kayıt tek işlem, idempotent), `create_wallet` (açılış bakiyesiyle), metin tutarlı okuma RPC'leri `wallet_balances`, `period_totals`, `list_transactions` (imleçle sayfalama), iki yönlü `convert_with_rate`; kaydedilmiş alanları, cüzdan para birimini ve kategori türünü koruyan tetikleyiciler. Eski migration'lar değişmedi; kalite turunda migration eklenmedi.
- **Mobil veri katmanı (ADR-042):** `mobile/src/data/` küçük tipli önbellek (`store.tsx`, kullanıcıya anahtarlı, yalnızca bellekte, bayat yanıt yazmaz), metin ↔ `BigInt` para sınırı (`money.ts`), ayrıştırıcılar ve RPC işlevleri (`finance.ts`), motor girdisi kurucusu (`cycleInput.ts`), analiz ve CSV (`analysis.ts`). İstemci kimlikleri form açılışında bir kez üretilir (`expo-crypto`); tekrar deneme çift kayıt oluşturmaz.
- **Ekranlar:** `(app)/setup`, `wallets/` (liste, yeni, ayrıntı), `plans/` (liste, gelir, sabit gider), `categories/`, `add` (kipli hızlı ekleme), `transaction/[id]`, `history`, `(tabs)/analysis`; Bugün yeniden yazıldı. Bileşenler: `components/finance` altında `AmountField`, `Keypad`, `TransactionForm`, `WalletForm`, `PlanForm`, `TransactionRow`, `TideChart`; `components/ui` altında `Segmented`, `Chip`, `Badge`, `Section`, `SwitchRow`.
- **Küçük ekran ve büyük yazı (ADR-047, ADR-048):** `useStackedLayout` (ölçek ≥ 1,3) satırları alt alta dizer; `Screen` `scrollToTopKey` alır; `DayPicker` esnek ızgara.
- **iOS yerelleştirme (ADR-048):** `CFBundleAllowMixedLocalizations` ve Expo `locales: { tr }` (`mobile/locales/tr.json`, yalnızca uygulama adı). Kullanıcı metinleri yine `src/i18n` kataloğundan; bu bir çeviri altyapısı değildir (ADR-028).
- **Kimlik (ADR-039):** kalıcı, kapalı hatalı kurtarma işareti; parçalı Keychain deposu UTF-8 bayt sınırında, iki kuşaklı ve kesintiye dayanıklı.
- **Bağımlılıklar:** Faz 3'te `expo-crypto`, `expo-file-system`, `expo-sharing` (Expo SDK 58 sürümleri, MIT); kalite turunda yeni bağımlılık yok. Expo Doctor 20/20.

# Değişiklik Günlüğü

Biçim [Keep a Changelog](https://keepachangelog.com/tr-TR/1.1.0/) esaslıdır; sürümler [Semantic Versioning](https://semver.org/lang/tr/) izler.

## [Yayımlanmamış]

### Logo, karşılama ve düğmeler (2026-12-26)

#### Değişti
- Logo: sarkaç gibi sallanan T (ADR-056). Uygulama simgesi, açılış görselleri, kilit ekranı ve README görseli yenilendi.
- Karşılama ekranı: dev logo, marka adı ve slogan. Logo açılışta salınır; parmakla tutulup bırakılabilir ve zemin salınıma göre renk değiştirir.
- Düğmeler hap biçiminde. Karşılamada "Kayıt ol" ile "Giriş yap" yan yanadır; giriş ve kayıt ekranlarında diğerine geçiş de düğmedir.
- "Hesap oluştur" her yerde "Kayıt ol" oldu.
- Alt çubuktaki "Bugün" simgesi yeni logonun çizgi hâli. `mobile/screenshots/ios/` kareleri yenilendi.

#### Kaldırıldı
- Karşılamadaki "Geliştirme sürümü" notu (sunucu bilgisi Ayarlar'da).

### Yeni arayüz — Ritim (2026-12-25)

#### Değişti
- Arayüz baştan yapıldı (ADR-055): yeni palet, yazı (Barlow, Barlow Condensed), logo, uygulama simgesi, açılış görselleri, simge seti ve slogan. Açık ve koyu tema.
- **Bugün:** tempoya göre renk değiştiren üst alan ve dönemin her günü için bir çubuk; altında bakiye grafiği.
- **Analiz:** gelirin nereye gittiği, plana göre durum, gün gün harcama ve haftanın günleri.
- **Hedefler:** kap çizimi yerine on basamak. **Gruplar:** üye başına bakiye çubuğu. **Bütçeler:** dönemin bugününü gösteren çizgi. **Takvim:** su dolgusu yerine ince nakit çubuğu.
- Kategorilerin simgesi var; listeler kartsız; sekme çubuğu alta oturur.

#### Eklendi
- Motor: `dailyRhythm` ve `weekdayAverages`.

#### Düzeltildi
- Tema, Bugün dışındaki bir sekmedeyken değişince durum çubuğu yazısı zeminle aynı tonda kalıyordu.
- Büyük yazı boyutunda Bugün'ün ana tutarı küçülüp üstünde boşluk bırakıyordu; bölümlü seçimdeki etiketler farklı boylara iniyordu.
- Eksi tutarlar her ekranda aynı eksi işaretiyle yazılır; silme düğmeleri tehlike renginde.

#### Kaldırıldı
- `TideChart`, `GoalVessel` ve kullanılmayan 18 metin anahtarı.

### Faz 4–8 — İlk sürüm kapsamı (2026-12-24)

#### Eklendi
- Gruplar: oluşturma, davet (72 saat, 10 kullanım, iptal), yer tutucu üye, dört bölüşüm yöntemi, çoklu ödeyen, elle kur, en az ödemeyle hesaplaşma ve onay, kendi payını kişisel deftere aktarma, hareketler, sahiplik devri.
- Hedefler, harcama planı (kategori sınırları), borç ve alacaklar, finansal takvim.
- Kart alışverişinde taksit; Geçmiş'te cüzdan, kategori, dönem, borç ve grup süzgeçleri.
- Uygulama kilidi ve yerel ödeme hatırlatıcıları (ADR-051).
- Verilerimi indir, hesabımı sil (ADR-050); kullanım koşulları ve KVKK aydınlatma metni, kayıtta koşul ve 18 yaş onayı (ADR-052, hukukçu incelemesi bekliyor).
- Yayın hazırlığı: mağaza derlemesi denetimi, iOS gizlilik bildirimi, `eas.json`, herkese açık yasal sayfa üreticisi, CI iş akışı, RELEASE_PLAN, STORE_LISTING (ADR-053).

#### Düzeltildi
- Veri indirme dosyasında hesabın e-posta adresi yoktu (gerçek HTTP testinde bulundu).
- `test:db:http`: Docker yeniden açılınca yarım kalan yığın toparlanır; e-posta şablonları Kong hazır olduktan sonra yüklenir.
- Grup üyesinin kişisel bütçe alanı diğer üyelerce okunabiliyordu; sütun yetkisi kapatıldı.

#### Değişti
- Expo SDK 58 yama sürümleri ve React Native 0.88.2.

### Faz 3 — Kapanış kalite turu (2026-12-08)

iPhone SE (3. nesil) simülatöründe (375×667 pt, iOS 26.1, tr-TR, Release derlemesi, yerel Supabase) açık ve koyu temada, %200 yazı boyutunda kalite turu. Küçük ekran, %200 yazı, iOS'ta elle parola sıfırlama, oturum kalıcılığı ve çıkış, hesaplar arası yalıtım doğrulandı. **Faz 3 yine tamamlandı olarak işaretlenmedi:** VoiceOver simülatörde yok (gerçek cihaz gerekir); Android çalıştırılamadı (Android SDK, emülatör, Android Studio ve JDK 17 yok); barındırılan Supabase ve CI yok. Faz 4 başlamadı. Ayrıntı ADR-048 ve PROJECT_STATUS.

Test sonuçları (hepsi yeniden çalıştırıldı):
- `npm test`: tasarım 100 kontrast çifti + 10/10 · motor 163/163 · mobil 131/131 (21 dosya) · DB (PGlite) 90 geçti, 23 atlandı.
- `npm run test:db:pg` (Postgres 16.14): 93 geçti, 20 atlandı (HTTP). `npm run test:db:http` (yerel yığın): 113/113.
- `npm run typecheck`, `npm run lint`: çıkış 0. `npx expo-doctor`: 20/20.

#### Düzeltildi (ADR-048)
- Gün seçici hücreleri SE'de 41 pt'ydi ve ızgaranın sağında boşluk kalıyordu; yedişerli satır ve esnek hücrelerle ≈44 pt.
- Onboarding'in 2. adımı önceki kaydırma konumunda açılıyordu; kurulumda sabit gider eklenince "Eklenenler" listesi ekran dışında kalıyordu. `Screen` `scrollToTopKey` ile adım ya da form değişince başa kayar.
- Sayı ile "gün" arasında bölünmez boşluk (dönem aralığı, Analiz dönem gezgini).
- iOS sistem metinleri Türkçe cihazda İngilizceydi: `CFBundleAllowMixedLocalizations` ve Expo `locales: { tr }` (`mobile/locales/tr.json`). Sayı klavyesinin üstündeki "Done" yerine katalogdaki "Bitti" (`inputAccessoryViewButtonLabel`).
- Plan formunda gün uyarısı plana özgü (`plan.form.dayRequired`); önce "Önce maaş gününü seç." çıkıyordu.
- Hızlı eklemede büyük tutarda etki satırı etiketi kelime ortasından bölünüyordu.
- Silme açıklamasında Türkçe tırnak.
- Bugün grafiğinin tablo alternatifinde sütunlar SE'de bitişiyordu; %200'de eksen etiketleri üst üste biniyordu.
- %200 yazıda "Cüzdanlar" düğmesi, son kayıt ve Geçmiş satırları, cüzdan satırı ve rozeti, Analiz kategori ve bütçe satırları bölünüyor, kesiliyor ya da etiketini kaybediyordu; büyük yazıda alt alta dizilir.
- Düzenleme kaydedilirken form kapanmadan bir an "zaten düzeltildi" uyarısı görünüyordu; ekran açılışta düzenlenebilir bulduğu kaydı hatırlar.
- `test:db:pg` hazırlığı TCP üzerinden sorulur; Postgres imajının ilk kurulumdaki geçici sunucusu yüzünden ara sıra bağlantı kopuyordu.

#### Eklendi
- Testler (mobil +14): `dayPicker` (2), `appConfig` (3), `screen` (+1), `i18n` (+2), `textField` (+2), `ledgerFlows` (+4); `financeFlows` gün uyarısı denetimi.
- 34 SE karesi (`mobile/screenshots/ios/phase3-se-*`, düzeltme öncesi 6 kare dahil) ve SE demo videosu (46,8 sn, git dışında).
- Belgeler: ADR-048; PROJECT_STATUS, TEST_PLAN, ROADMAP, CLAUDE.md güncellendi.

### Faz 3 — Kişisel finans (2026-12-05)

Faz 3 uygulandı ama **tamamlandı olarak işaretlenmedi**: küçük ekran, VoiceOver ve iOS'ta elle parola sıfırlama denenmedi, Geçmiş süzgeçleri kısmi, Android çalıştırılmadı (ayrıntı PROJECT_STATUS). Faz 4 başlamadı. Tüm doğrulamalar yalnızca bu makinede ve **yerel** Supabase yığınında yapıldı.

Test sonuçları (hepsi yeniden çalıştırıldı):
- `npm test`: tasarım 100 kontrast çifti + 10/10 · motor 163/163 · mobil 117/117 · DB (PGlite) 90 geçti, 23 atlandı.
- `npm run test:db:pg` (Postgres 16.14): 93 geçti, 20 atlandı (HTTP). `npm run test:db:http` (yerel yığın): 113/113, HTTP 20.
- `npm run typecheck`, `npm run lint`: çıkış 0. `npx expo-doctor`: 20/20.

#### Eklendi
- **Defter migration'ı** `20261206000000_phase3_personal_finance.sql` (eski migration'lar değişmedi): türe göre anlamsal doğrulama (`_validate_posting`), `correct_transaction` (ters kayıt + yeni kayıt tek işlemde, idempotent, `PT409` çakışma), `create_wallet` (açılış bakiyesiyle), metin tutarlı okuma RPC'leri `wallet_balances`, `period_totals`, `list_transactions` (imleçle sayfalama, arama), iki yönlü `convert_with_rate`; kaydedilmiş alanları, cüzdan para birimini ve kategori türünü koruyan tetikleyiciler; plan, tutar ve tarih kısıtları (ADR-040, ADR-041).
- **Mobil veri katmanı** (`mobile/src/data`): kullanıcıya anahtarlı küçük önbellek, bayat yanıt koruması, metin ↔ `BigInt` para sınırı, ayrıştırıcılar, motor girdisi kurucusu; istemci kimlikleri form açılışında bir kez üretilir, tekrar deneme çift kayıt oluşturmaz (ADR-042).
- **Kurulum:** gelir → sabit giderler → cüzdan, her adım atlanabilir; tarihi geçmiş plan oluşumları için "henüz gerçekleşmedi / bakiyeme yansıdı" uzlaştırması; sıfır açılış kayıt üretmez (ADR-043).
- **Cüzdanlar:** nakit, banka, dijital cüzdan, birikim, kredi kartı, diğer; yeniden adlandırma, arşivleme ve geri alma (bakiyesi sıfır olmayan arşivlenmez), para birimine göre ayrı toplamlar. Kredi kartında borç negatif açılıştır, limit nakit sayılmaz, kesim ve son ödeme günü birlikte girilir.
- **Planlar:** gelir kaynakları ve sabit giderler (kira, aidat, fatura, abonelik, kredi, taksit, sigorta, diğer; taksit yalnızca plan türüdür, kart taksitlendirmesi yok); plan para yatırmaz, bağlı kayıtla bir kez karşılanır.
- **Hızlı ekleme** (+ sekmesi): gider, gelir, transfer, iade; tuş takımı, sık kullanılan kategoriler, cüzdan, tarih, not; kaydetmeden önce `simulatePurchase` etki önizlemesi. Farklı para birimli transferde elle kur (yön, kur, gözlem anı, isteğe bağlı etiket); kart borcu ödemesi gider sayılmaz (ADR-044).
- **Kayıt ayrıntısı, düzenleme ve silme:** düzenleme `correct_transaction` ile tek işlem; silme onaydan sonra yalnızca ters kayıt (aslıyla aynı tarih). Düzeltilmiş kayıt yenisine götürür.
- **Geçmiş:** arama, tür süzgeci, cüzdan/kategori/dönem süzgeçleri (cüzdan ayrıntısından ve Analiz'den), 50'şer sayfalama, düzeltme izleri isteğe bağlı.
- **Kategoriler:** özel kategori ekleme, ad ve harcama sınıfı düzenleme, arşivleme ve geri alma; kullanılmış kategori silinmez.
- **Bugün:** motordan (`evaluateCycle`) günlük tutar, gerçek seriden gelgit grafiği ve tablosu, plan ve "bu hızla" tahminleri, plana göre durum, "Bu dönem" özeti, son kayıtlar, en çok harcanan kategoriler, "Bu dönem neden bu kadar?" dökümü; başka para birimindeki cüzdanlar ve eksik bilgiler açıkça söylenir.
- **Analiz sekmesi:** dönem toplamları, faturalar, harcama dağılımı, kategori payları (en büyük kalanla tam %100,00), kayıtlara iniş, önceki 12 dönem; CSV paylaşımı (UTF-8 BOM, noktalı virgül, virgüllü ondalık, formül enjeksiyonuna karşı koruma, yalnızca geçerli kayıtlar) (ADR-045).
- **Testler:** `phase3-ledger.test.ts` (26; PGlite, Postgres 16 ve yerel Supabase), `phase3-http.test.ts` (3; mobil veri katmanı gerçek PostgREST'e karşı, ADR-046), kurtarma e-postası HTTP testleri (2); mobilde 68 yeni test (`data`, `store`, `cycleInput`, `amountInput`, `financeFlows`, `ledgerFlows`, `analysis`, `textScale`).
- **Bağımlılıklar:** `expo-crypto`, `expo-file-system`, `expo-sharing` (Expo SDK 58, MIT).
- **Belgeler:** ADR-039 – ADR-047; PROJECT_STATUS, TEST_PLAN, ACCOUNTING_RULES, DATABASE_SCHEMA, SECURITY, ROADMAP, README ve PRODUCT_BACKLOG güncellendi.

#### Düzeltildi (ön denetim, şartname §3)
- Parola kurtarma: `cancelRecovery()` yerel çıkış hatasını yutuyor ve kurtarma durumunu yine kapatıyordu; durum yalnızca bellekteydi ve doğrulanmış kurtarma oturumu yeniden açılışta uygulamaya geçebiliyordu. Kurtarma işareti artık güvenli depoda, kod doğrulamadan önce yazılır; okunamazsa kurtarma sürüyor sayılır; vazgeçiş yalnızca yerel oturum gerçekten silinince tamamlanır (ADR-039).
- Parçalı güvenli depo: parçalar UTF-8 bayt sınırında (1800), iki kuşaklı yazma ve tek yazmalı işaretçiyle kesintiye dayanıklı; artık parçalar temizlenir (ADR-039).
- `post_transaction` yalnızca dengeyi denetliyordu: gelir kategorisine gider, arşivli cüzdana kayıt, aynı cüzdana transfer gibi dengeli ama anlamsız kayıtlar artık reddediliyor (ADR-040).
- Ters kayıt aslıyla aynı tarihi taşır; geçmiş dönem özetleri kaymaz (Faz 1 testleri bu kurala güncellendi).
- SQL'de ters yön kur dönüşümü eksikti (ADR-038'de ertelenmişti); `convert_with_rate` motorla eşleşiyor (ADR-041).

#### Düzeltildi (iOS Simulator doğrulamasında)
- Hızlı eklemede etki kartı tuş takımının üstündeydi; ilk rakamla büyüyünce tuşlar kaydı ve 1000 yerine 1888 girildi. Kart tuş takımının altına taşındı.
- Yerel başlıklı ekranlarda (Yeni cüzdan) odaklı alan klavyenin altında kalıyordu: `Screen` artık `automaticallyAdjustKeyboardInsets` kullanıyor.
- `AmountField`: `inputMode` iOS'ta eksisiz klavye açtığı için negatif bakiye girilemiyordu; kaldırıldı.
- Büyük yazı boyutunda satır etiketi ve tutar satır ortasından bölünüyordu, sekme etiketleri taşıyordu, "Transfer" kesiliyordu: satırlar 1,3 ölçekten itibaren alt alta dizilir, sekme etiketi 1,2 ile sınırlı, bölümlü seçim etiketi küçülerek sığar (`textScale.test.tsx`).
- Bugün dökümünün satırları toplanınca "Serbest" tutarını vermiyordu; bugünkü harcama ve ayrılan tutar satırları eklendi, eşitlik testli (ADR-047).

#### Doğrulandı (iPhone 17 Simulator, iOS 26.1, Release derleme, yerel Supabase)
- Kurulum ve uzlaştırma → Bugün → hızlı ekleme (etki önizlemesi kaydettikten sonra Bugün'le aynı) → düzenleme → silme (veritabanında aynı tarihli ters kayıt) → Geçmiş ve düzeltme izleri → transfer → Analiz ve kategori inişi → CSV paylaşım sayfası; açık ve koyu tema; büyük yazı boyutu; klavye.
- 25 yeni kare `mobile/screenshots/ios/phase3-*` altında; 82,8 saniyelik demo videosu `review/` altında (git dışında).
- Denenmedi: küçük ekran (iPhone SE simülatörüne erişim izni verilmedi), VoiceOver, parola sıfırlamanın elle yürütülmesi. Android çalıştırılmadı.

### Faz 2.1 — Mobil uygulama temelinin tamamlanması (2026-12-04)

Faz 3 başlamadı. Tüm doğrulamalar yalnızca bu makinede ve **yerel** Supabase yığınında yapıldı; barındırılan Supabase projesi yok (ADR-008 onay bekliyor). Android çalıştırılmadı.

Test sonuçları (hepsi yeniden çalıştırıldı):
- `npm test`: tasarım 100 kontrast çifti + 10/10 · motor 163/163 · mobil 49/49 · DB (PGlite) 64 geçti, 18 atlandı.
- `npm run test:db:pg` (Postgres 16): 67 geçti, 15 atlandı (HTTP). `npm run test:db:http` (yerel yığın, Mailpit dahil): 82/82, HTTP 15.
- `npm run typecheck`, `npm run lint`: çıkış 0.

#### Eklendi
- **Gezinme mimarisi:** `(auth)`, `(onboarding)`, `(app)` rota grupları; kök düzende saf `routeGroup()` işlevine bağlı `Stack.Protected` korumaları; Bugün sekmesi ve yüzen sekme çubuğu (Analiz, Hızlı ekle, Gruplar, Hedefler devre dışı); Ayarlar yığını (ADR-037).
- **Kimlik doğrulama:** kayıt (ad, e-posta, en az 8 karakter parola), giriş, onaylı çıkış, 6 haneli e-posta koduyla parola sıfırlama (ADR-036). GoTrue ve PostgREST hataları Türkçe anahtara çevrilir.
- **Güvenli oturum:** `@supabase/supabase-js` istemcisi, oturum Keychain/Keystore'da parçalı depoda (`expo-secure-store`, yalnızca bu cihaz), öndeyken belirteç yenileme. Yapılandırmada secret/service role anahtarı varsa istemci kurulmaz.
- **Onboarding:** iki adım. Dil (Türkçe; diğer diller V2 rozetiyle devre dışı), bölge, saat dilimi ve para birimi cihazdan önerilir; maaş günü ızgarası, hafta sonu kuralı ve motordan hesaplanan dönem önizlemesi. `complete_onboarding` RPC ile tek işlemde kayıt (ADR-035).
- **Bugün:** tarih, selamlama, motorun maaş dönemi kartı (maaşa kalan gün, dönem aralığı, dönem günü). Harcanabilir tutar gösterilmez; neden ve ne zaman geleceğini anlatan boş durum var.
- **Ayarlar:** profil, Görünüm, Dil ve bölge, Maaş günü, erişilebilirlik (sistemi izler), çıkış, sürüm ve sunucu bilgisi.
- **Gelgit bileşenleri:** `Button`, `TextField`, `Banner`, `RowList`/`Row`, `Screen`, `LoadingView`/`EmptyState`/`ErrorView`, `ProgressBar`, `IconButton`, `PhaseBadge`, `RadioRow`, `DayPicker`, `PickerSheet`, `Icon`, `TabBar`, `CycleHero`.
- **Veritabanı:** migration `20261205000000_phase2_profile_onboarding.sql` (`profiles.region`, `profiles.onboarded_at`, saat dilimi doğrulama tetikleyicisi, `complete_onboarding`). `supabase/templates/recovery.html` (Türkçe kod e-postası).
- **Araçlar:** `npm run env:local -w @tempo/mobile` yerel yığından `mobile/.env.local` yazar (yalnızca URL ve publishable anahtar). `.nvmrc`.
- **Testler:** `onboarding.test.ts`, `engine-sql-parity.test.ts`, 3 HTTP testi (OTP sıfırlama Mailpit üzerinden, onboarding RPC, zayıf parola), mobilde 35 yeni test (akışlar `expo-router/testing-library` ve sahte Supabase istemcisiyle), `docs-consistency.test.ts`.
- **Belgeler:** `docs/PRODUCT_BACKLOG.md` (yalnızca belge: merkezî kur API'si, tarihsel kurlar, altı dil, seyahat bütçeleri, fiş OCR, Tax Free tahmini, tanıtım videoları, MCP doğrulaması). ADR-035 – ADR-038.

#### Düzeltildi (Faz 2 inceleme bulguları)
- `fx.ts`: zaman damgaları saniye ve kesirle katı ayrıştırılıyor; geçersiz saat/dakika/saniye, takvimde olmayan gün, geçersiz ofset ve `-00:00` reddediliyor; farklı ofsetlerde doğru kronolojik sıra; kayıt anından sonra gözlenmiş kur reddediliyor (9 regresyon testi).
- Görünüm tercihi cihaza yazılamazsa uygulama çökmüyor: tema bu oturumda uygulanıyor ve kullanıcı uyarılıyor (2 regresyon testi).
- Node en düşük sürümü bağımlılık kesişimine göre `^22.13.0 || ^24.3.0 || >=26.0.0`; README, PROJECT_STATUS ve MCP_SETUP tutarlı (7 test).
- Motor ↔ SQL: motordaki `voided` alanı kaldırıldı; ters kayıt kuralları sunucuyla aynı (4 test); yuvarlama, bölüşüm ve kur dönüşümü SQL ile karşılaştırmalı test ediliyor.

#### Düzeltildi (iOS Simulator doğrulamasında)
- `TextField`: parola göster/gizle düğmesi parolayı hiç göstermiyordu; çağıranın `secureTextEntry` değeri prop yayılımıyla hesaplanan değerin üzerine yazılıyordu. Yayılım sırası düzeltildi (`textField.test.tsx`, 3 test).
- `Screen`: başlıksız ekranlarda (onboarding, kimlik ekranları) kaydırılan içerik saydam durum çubuğunun altına giriyordu. Üst güvenli alan kaydırma alanının dışına alındı (`screen.test.tsx`, 2 test; eski kodla başarısız olduğu doğrulandı).
- Saat dilimi etiketi IANA kimliğinden türetildiği için "Istanbul" (noktasız I) görünüyordu. Sık kullanılan saat dilimleri katalogda Türkçe adıyla (`tz.*`: İstanbul, Londra, Zürih…); listede bunlar başta, İstanbul ilk. Ayarlar'daki Dil ve bölge özeti de kimlik yerine adı gösteriyor ("İstanbul · TRY"; `flows.test.tsx` iddiası).
- Para birimi seçici sunucunun ISO kodu sırasıyla geliyordu. Artık Türk lirası başta, adı olanlar Türk alfabesine göre, adı olmayanlar koda göre sonda.
- Seçici araması Türkçe I/İ ve ı/i farkında takılmıyor ("Isv" → İsviçre frangı). Üç düzeltme `preferences.test.ts` (6 test) ile korunuyor; testler eski kodla başarısız oldu.

#### Doğrulandı (iPhone 17 Simulator, iOS 26.1, Release derleme, yerel Supabase)
- Kayıt (doğrulama hataları dahil) → onboarding (maaş günü 15 ve 31; ay sonu kaydırması motorla) → Bugün; Ayarlar'da tercihlerin kaydı (veritabanında doğrulandı), görünüm ve maaş günü; onaylı çıkış; giriş ve parola göster/gizle; uygulama yeniden açıldığında oturumun geri gelmesi; `onboarded_at` boşken onboarding'e yönlendirme.
- 26 yeni ya da yenilenmiş kare (açık ve koyu) ve `overview.png`, `mobile/screenshots/ios/` altında; saat dilimi ve para birimi seçicilerinin kareleri düzeltmeden sonra çekildi.
- Simülatörde denenmedi: parola sıfırlama (HTTP testi Mailpit üzerinden ve jest akış testiyle doğrulandı), VoiceOver, %200 yazı boyutu. Android çalıştırılmadı.

#### Değişti
- `supabase/config.jsonc` (yalnızca yerel): en az parola uzunluğu 8, `email_sent` hız sınırı 30, kurtarma e-postası şablonu. HTTP test betiği Mailpit'i de başlatıyor.
- `mobile/app.config.ts`: `expo-secure-store` ve `expo-localization` eklentileri; iOS ATS yalnızca yerel ağ istisnası.
- Eski ana ekran (`src/app/index.tsx`) ve testi kaldırıldı; Görünüm ekranı `(app)/settings/appearance` altına taşındı.
- `mobile/screenshots/ios/`: eski ana ekran ve soğuk açılış kareleri kaldırıldı (ekran artık yok); Görünüm kareleri korundu.


### İnceleme hazırlığı (2026-12-04)

Kod ve ürün davranışı değişmedi; Faz 3 başlamadı. Bu bölüm kullanıcının kapsamlı incelemesi için hazırlanan paketi kaydeder.

Test sonuçları (hepsi yeniden çalıştırıldı):
- `npm test`: tasarım 100 kontrast çifti + 3/3 · motor 150/150 · mobil 14/14 · DB (PGlite) 53 geçti, 15 atlandı.
- `npm run test:db:pg`: 56 geçti, 12 atlandı. `npm run test:db:http`: 68/68.
- `npm run typecheck`, `npm run lint`: çıkış 0. `expo-doctor` 20/20.

#### Eklendi
- `mobile/screenshots/ios/`: ekran kareleri yenilendi. İki ekran, Sistem modunda cihaz açık ve koyu iken çekildi; ayrıca sabit Açık ve Koyu modları cihazın tersi temadayken. Toplam 8 kare, `overview.png` özeti ve iki soğuk açılış dizisi.
- Demo videosu `review/tempo-demo-ios.mp4`: 61,5 sn, Türkçe altyazılı 10 adım; uygulamadaki tüm işlevleri gösterir.
- İnceleme ZIP'i `review/tempo-review-2026-12-04.zip`: kaynak, belgeler ve video. Bağımlılıklar, üretilmiş native klasörler, önbellekler ve gizli dosyalar hariç; temiz kopyada doğrulandı (ADR-034).
- README: "Running the mobile demo locally" bölümü ve güncel test sonuçları.

#### Değişti
- `README.md` ve `assets/testing.svg` güncel test sayılarını ve mobil temelin durumunu gösteriyor. Eski sayılar 113/27/140 idi.
- `PROJECT_STATUS.md` inceleme özetiyle yeniden düzenlendi: kesin sonuçlar, çalışan özellikler, sınırlamalar, kalan sorunlar, gizli bilgi denetimi.
- `.gitignore`: `review/` eklendi.

#### Kaldırıldı
- `appearance-system-device-light.png` ve `appearance-system-device-dark.png`. Yerlerini `appearance-light.png` ve `appearance-dark.png` aldı.

#### Doğrulandı
- Gizli bilgi taraması: izlenen dosyalar, 30 commit'in tüm farkları ve izlenmeyen dosyalar. Anahtar, token ya da `.env` bulunmadı.

### Faz 2 başlangıcı — Supabase HTTP doğrulaması ve mobil temel (2026-12-04)

Son durum:
- `npm test`: tasarım 100 kontrast çifti + 3 test · motor 150/150 · mobil 14/14 · DB (PGlite) 53 geçti, 15 atlandı.
- `npm run test:db:pg` (Postgres 16.14): 56 geçti, 12 atlandı (HTTP).
- `npm run test:db:http` (yerel Supabase yığını): 68/68, HTTP 12 dahil.
- `npm run typecheck` ve `npm run lint`: çıkış 0. `expo-doctor` 20/20.
- iOS Simulator'da yerel Release derlemesi açıldı.

#### Eklendi
- **Supabase HTTP testleri gerçek yığında (AUDIT A7):**
  - `npm run test:db:http` (`supabase/tools/test-supabase-http.mjs`) yalnızca Postgres, GoTrue, PostgREST ve Kong'u başlatır.
  - Başlatma süre sınırlıdır; migration'lar veri silinmeden uygulanır; anahtarlar ekrana yazılmaz (ADR-033).
  - `http.test.ts` 6 testten 12'ye çıktı. Yeni kapsam: parolayla giriş ve yanlış parola, imzası bozuk JWT, anon RPC reddi, grup üyeleri arasında kişisel veri yalıtımı (cüzdan, gelir kaynağı, hedef, işlem, bütçe, profil), dışarıdakinin grup verisini görememesi, davet özetinin okunamaması, iptal edilen davetin kabul edilememesi, yönetici olmayanın davet açamaması.
- **Mobil temel (`mobile/`, ADR-032):**
  - Expo SDK 58.1.1, React Native 0.88.1, Expo Router 58, TypeScript 6 strict.
  - `mobile/tools/generate-theme.mjs`, token dosyasından `tokens.generated.ts` üretir; güncelliği `npm test` denetler.
  - `useTheme()`, `ThemeProvider`, gezinme ve durum çubuğu seçenekleri token'lardan gelir.
  - Görünüm tercihi `system | light | dark`: `expo-sqlite/kv-store` ile eşzamanlı ve kalıcı; ilk çizimden önce uygulanır; yerel yüzeylere `Appearance.setColorScheme` ile yansır.
  - Nunito ve Onest yazı yüzleri; açılış ekranı yazılar yüklenene kadar kalır.
  - Anahtarlı Türkçe katalog ve tipli `t()`.
  - Ekranlar: ana ekran (marka ve ayarlar) ile Ayarlar › Görünüm. Ürün özelliği eklenmedi.
  - ESLint tasarım kuralları: ham hex, `rgb()`/`hsl()` ve `left`/`right` gibi yön bağımlı stiller yasak.
  - jest-expo + RNTL: 14 test.
- `design/tools/render-app-icons.mjs`: marka SVG'lerinden simge, açılış ve Android uyarlanabilir simge PNG'leri.
- Kök betikler `lint` ve `test:db:http`. Kök `overrides` React'i tek kopyaya (19.3.0) sabitler.
- `mobile/screenshots/ios/`: yerel uygulamanın 8 simülatör karesi, iki soğuk açılış dizisi dahil (inceleme hazırlığında yenilendi).

#### Düzeltildi
Simülatörde bulunan iki hata düzeltildi; ikisi de jest'te görünmüyordu:
- Ana ekrandaki Görünüm satırı dikey diziliyor ve iç boşluğunu kaybediyordu. Nedeni: `Link asChild`, `Pressable`'ın işlev biçimli stilini düşürüyordu. Çözüm `router.push`; `home.test.tsx` korur.
- Cihaz koyu, tercih açıkken geri dönüşte ana ekranın durum çubuğu yazısı beyaz kalıyordu. Çözüm: stil her ekran için native-stack `statusBarStyle` ile veriliyor; `navigation.test.ts` korur.

#### Bilinen sınırlar
- iOS'un yerel açılış görseli cihaz temasını izler (platform sınırı). Uygulama içeriğinin ilk karesi kayıtlı tercihle çizilir.
- Android, VoiceOver sırası ve %200 yazı boyutu yerel uygulamada denenmedi.
- `npm audit`: Expo CLI ve Jest araç zincirinde 20 orta düzey uyarı (`minimatch`/`glob`). `--force` Expo'yu 52'ye indireceği için uygulanmadı (ARCHITECTURE §12).

### Faz 1 devamı — Gelgit, bütünlük denetimi, i18n ve kur temelleri (2026-12-04)

Taban (oturum başı): `npm test` → motor 10 dosya / 113 test, DB 2 dosya / 27 test, hepsi geçti; typecheck çıkış 0.
Son durum:
- `npm test` → tasarım 100 kontrast çifti + 2 test; motor 13 dosya / 150 test; DB 6 dosya / 53 geçti, 9 atlandı (gerçek sunucu gerektirenler).
- `npm run test:db:pg` (Postgres 16.14) → 56 geçti, 6 atlandı (HTTP).
- typecheck çıkış 0.

#### Eklendi
- **Tasarım (Gelgit seçildi):**
  - `design/tokens/gelgit.tokens.json`: açık ve koyu anlamsal token'lar, tek kaynak;
  - `docs/DESIGN_SYSTEM.md`, `docs/BRAND_GUIDELINES.md`;
  - `design/tools/check-tokens.mjs`: 100 kontrast çifti, WCAG AA;
  - `design/preview/`: 12 ekran, 38 ekranlık envanter, tema seçici, sözde yerelleştirme ve RTL;
  - `design/tools/capture-screens.mjs`: 27 tarayıcı karesi;
  - iOS Simulator'da Safari ile 11 kare;
  - `design/brand/`: logo ve ikon SVG'leri.
- **Motor:**
  - `cycleSeries` (günlük dönem serisi);
  - `fx.ts`: kur kaydı, ters yön, eskime, eksik kur, kaydedilmiş ve gösterge değer, tarihî değişmezlik; 14 test;
  - ISO 4217 kaydı;
  - denetim regresyon testleri.
- **Veritabanı:**
  - ileriye dönük migration `20261204000000_phase1_integrity.sql`: para birimi tablosu, RPC'ye özel defter, sunucuda bölüşüm, `request_hash` idempotency, `scheduled_on`, BCP 47 `locale`;
  - `privileges.test.ts` (6 test);
  - `concurrency.test.ts` (3 test, gerçek sunucu);
  - `http.test.ts` (6 test, Supabase yığını);
  - `npm run test:db:pg`: geçici Docker Postgres 16;
  - `supabase/config.jsonc` (CLI yerel ayarları, sır yok).
- **Belgeler:**
  - `docs/AUDIT_2026-12.md`;
  - ADR-024…031;
  - Faz 2 hazırlık listesi (PROJECT_STATUS).

#### Değiştirildi
- DB test düzeneği iki arka uçlu oldu: PGlite ve `TEMPO_DB_URL` ile gerçek Postgres. Supabase'in varsayılan yetkileri taklit ediliyor (ADR-031).
- `pg` ve `@types/pg` geliştirme bağımlılığı olarak eklendi.
- ADR-019 kapandı; ADR-015 ve ADR-027 güncellendi.
- ROADMAP, FEATURE_MATRIX, REQUIREMENTS, SCREEN_INVENTORY, ARCHITECTURE, FINANCIAL_ENGINE, DATABASE_SCHEMA, SECURITY, TEST_PLAN, DESIGN_DIRECTIONS ve MCP_SETUP güncellendi.

#### Düzeltildi
- AUDIT A1–A6. Yüksek önemdekiler:
  - doğrudan defter yazımı;
  - ters kayıt doğrulaması;
  - grup paylarının kaydırılabilmesi.

### Faz 0 ve Faz 1 başlangıcı

#### Eklendi
- **Proje belgeleri (Türkçe):** ürün vizyonu, pazar araştırması, gereksinimler, özellik matrisi, kullanıcı akışları, ekran envanteri, mimari, veritabanı şeması, finans motoru, muhasebe kuralları, ortak harcamalar, güvenlik, gizlilik, MCP kurulumu, yol haritası, test planı, tasarım yönleri.
- **Finans motoru** `@tempo/financial-engine`:
  - Tam sayı küçük birimle para hesabı.
  - Dönem ve harcama havuzu; günlük ve haftalık harcama alanı; tempo ve dönem sonu tahmini.
  - Kategori bütçesi, satın alma simülasyonu, birikim hedefleri, borçlar.
  - Grup bakiyeleri, borç sadeleştirme ve finansal takvim.
  - 113 test; değişmez (property) testleri ve prototip senaryosu dahil.
- **Veritabanı:** ilk şema migration'ı (RLS politikaları, tetikleyiciler, RPC'ler) ve PGlite üzerinde 27 test.
- **Tasarım:** üç tasarım yönü (Pusula, Metronom, Gelgit); her biri bir marka panosu ve beş ekran prototipinden oluşuyor.
- **Araç:** `design/tools/check-font-glyphs.mjs` ile fontlarda ₺ ve Türkçe karakter denetimi.
- **Kararlar:** ADR-001…023.

#### Değiştirildi
- ADR-016: yazı tipi adayları ₺ denetimine göre güncellendi. JetBrains Mono, Sora ve Figtree çıkarıldı; yerlerine Reddit Mono, Nunito ve Onest geldi.

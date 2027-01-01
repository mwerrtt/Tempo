# Kararlar (ADR)

> Biçim: Bağlam → Karar → Gerekçe → Değerlendirilen alternatifler. Durum: **Kabul** · **Önerildi** (onay/spike bekliyor) · **Değiştirildi**.
> Yeni bağımlılık, şema değişikliği veya tasarım kararı eklenirken buraya yazılır.

## ADR-001 — Expo SDK 58 + React Native yeni mimari + Expo Router · Kabul
- **Bağlam:** iOS öncelikli, Android uyumlu, tek kod tabanı; derin bağlantı ve alt sayfa ağırlıklı navigasyon.
- **Karar:** Expo SDK 58 (RN 0.88, React 19.3, yalnızca yeni mimari), Expo Router, EAS Build. Yerel klasörler (CNG) depoya girmez.
- **Gerekçe:** Dosya tabanlı yönlendirme ile Universal Link eşlemesi doğal; EAS ile Xcode olmadan bulut derlemesi de mümkün.
- **Alternatifler:** Yalın RN CLI (bakım yükü), Flutter (TS motorunu paylaşamaz).

## ADR-002 — TypeScript 6.0 · Kabul
- **Karar:** Expo şablonunun sabitlediği `~6.0.3`. TS 7.0 (Go tabanlı) mevcut olsa da Expo araç zinciri desteği doğrulanınca geçilecek.

## ADR-003 — npm workspaces monorepo · Kabul
- **Karar:** `packages/*` (motor), ileride `mobile/`. Ek araç (Nx/Turbo) yok.
- **Gerekçe:** İki-üç paket için gereksiz bağımlılık eklememe kuralı.

## ADR-004 — Para: tam sayı küçük birim · Kabul
- **Karar:** `Minor = number` (güvenli tamsayı denetimli), ara çarpımlar `BigInt`; dönüşümde half-even; bölüşümde en büyük kalan yöntemi; DB'de `bigint`.
- **Alternatifler:** decimal.js (bağımlılık, yavaş), `numeric` her yerde (JS tarafında yine dönüşüm sorunu).

## ADR-005 — Dengeli çift taraflı defter · Kabul
- **Karar:** Her işlem ≥ 2 satır, para birimi başına toplam 0; düzeltme = ters kayıt; idempotent kayıt.
- **Gerekçe:** Transfer, kart ödemesi, borç ve grup payı gibi "gelir/gider olmayan" hareketleri yapısal olarak doğru ayırır; tutarsızlık commit anında yakalanır.
- **Alternatifler:** Tek tablo + `type` sütunu (çift sayım ve bakiye kayması riski).

## ADR-006 — Bütçe dönemi ve havuz formülü · Kabul
- **Karar:** Dönem maaş gününden maaş gününe (gün kırpma + hafta sonu kaydırma) veya sabit uzunluk. Havuz = planlanan gelir − etkin yükümlülükler − ayrılan birikim. `budget_periods` tablosu yok; dönem ayarlardan hesaplanır.
- **Gerekçe:** Tek doğruluk kaynağı; ayar değişince geçmiş dönem kayıtlarının eskimesi sorunu yok.

## ADR-007 — Tempo eşikleri · Kabul
- **Karar:** geride < 0,85 ≤ planda ≤ 1,10 < hızlı ≤ 1,30 < risk; gürültü bandı 1 günlük tutar; ilk 3 gün risk yumuşatılır; toparlanma günlüğü orijinalin %50'sinin altına inerse risk. Kullanıcı ayarlayabilir.
- **Gerekçe:** Suçlamayan, gürültüye duyarsız, somut düzeltme planı veren model (şartname §10).

## ADR-008 — Supabase, AB bölgesi, ücretsiz katman · Önerildi (onay gerekli)
- **Karar:** Postgres + Auth + Storage + Realtime + Edge Functions. Proje oluşturma kullanıcı onayıyla yapılacak.
- **Not:** KVKK md. 9 yurt dışı aktarım için standart sözleşme + Kurul bildirimi gerekir (PRIVACY.md K4).

## ADR-009 — Çevrimdışı öncelikli: SQLite + outbox · Önerildi (spike)
- **Karar:** expo-sqlite yerel kopya, outbox ile RPC'ye idempotent gönderim, `updated_at` imleciyle çekme.
- **Spike:** PowerSync (hazır senkron, ücretli katman olasılığı) ve Drizzle ORM (tipli yerel şema) Faz 2'de ölçülecek.

## ADR-010 — Çoklu tablo yazmaları RPC ile, dengeler ertelenmiş tetikleyiciyle · Kabul
- **Bağlam:** PostgREST her isteği tek işlemde çalıştırır; işlem başlığı ve satırları ayrı isteklerle yazılamaz.
- **Karar:** `post_transaction`, `save_group_expense` vb. RPC'ler; denge ve toplam denetimleri `DEFERRABLE INITIALLY DEFERRED` kısıt tetikleyicileri.

## ADR-011 — Davet token'ları yalnızca özetle saklanır · Kabul
- **Karar:** 244 bit rastgele token, `sha256` özeti, süre ≤ 30 gün, kullanım 1–50, iptal; geçersiz tüm durumlar için tek tip hata.

## ADR-012 — Navigasyon: Bugün · Analiz · + · Gruplar · Hedefler · Kabul (gözden geçirilecek)
- **Karar:** Şartnamedeki 5 sekme korunur; takvim ana ekranın "yaklaşanlar" bölümünden ve kısayoldan açılır.
- **Yeniden değerlendirme:** Kullanım verisinde takvim sık açılıyorsa Analiz ile yer değiştirir.

## ADR-013 — Grup giderinde döviz: oransal bölüşüm dönüştürülmüş toplama yeniden uygulanır · Kabul
- **Bağlam:** 100,00 € üç kişiye eşit bölününce 33,34/33,33/33,33; bu kuruş farkını kurla çarpmak eşit bölüşümü bozuyordu (1.375,27 / 1.374,86).
- **Karar:** Eşit/yüzde/pay bölüşümleri dönüştürülmüş toplam üzerinde yeniden hesaplanır; tutar bölüşümü oransal dağıtılır. Test: 4.125 ₺ → 1.375'er.

## ADR-014 — Yer tutucu üye ve hesap silmede grup geçmişinin korunması · Kabul
- **Karar:** `group_members.user_id` boş olabilir; hesap silinince üyelik yer tutucuya dönüşür, bakiye ve geçmiş bozulmaz. Kişisel veriler kaskadla silinir.

## ADR-015 — DB testleri PGlite ile · Kabul
- **Bağlam (2026-12-03):** Docker çalışmıyordu; Supabase CLI yerel yığını kurulamadı.
- **Karar:** Gerçek Postgres 17 (WASM) üzerinde Supabase rolleri ve `auth.uid()` taklidiyle RLS testleri. Faz 2'de aynı testler gerçek Supabase'e karşı da çalıştırılacak.
- **Güncelleme (2026-12-04):** PGlite varsayılan arka uç olarak kaldı. Aynı testler artık gerçek Postgres 16'da da çalışıyor (ADR-031).

## ADR-016 — Yazı tipleri: OFL lisanslı açık fontlar · Kabul
- **Bağlam:** Adobe Fonts lisansı mobil uygulamaya gömmeye izin vermez.
- **Karar:** Google Fonts üzerinden açık lisanslı fontlar. Türkçe glif (ğ, ş, ı, İ, ç, ö, ü, ₺) desteği zorunlu ölçüttür ve `node design/tools/check-font-glyphs.mjs` ile doğrulanır. Tasarım yönlerinde kullanılanlar: Pusula — Schibsted Grotesk; Metronom — Archivo (geniş) + Reddit Mono; Gelgit — Nunito + Onest. Hepsi ölçütü geçti.
- **Değişiklik (2026-12-04):** JetBrains Mono, Sora ve Figtree'de ₺ (U+20BA) bulunmadığı doğrulandı ve hiçbiri kullanılmadı. Önceki aday listesi (Bricolage Grotesque, Space Grotesk, Instrument Sans vb.) geçersiz; Instrument Sans'ta da ₺ yok. Ayrıntı: [DESIGN_DIRECTIONS.md §5](docs/DESIGN_DIRECTIONS.md).
- **Not:** React Native değişken eksenleri (`fontStretch`) desteklemez; Archivo seçilirse geniş kesitler statik dosya olarak paketlenir. Seçilen yönün lisans dosyaları Faz 2'de pakete eklenir.

## ADR-017 — Bildirim stratejisi · Kabul
- **Karar:** Zamanlanabilir olaylar yerel bildirim (finansal veri sunucuya gitmez); yalnızca grup olayları push.

## ADR-018 — İstemci durum yönetimi · Önerildi
- **Karar:** TanStack Query (sunucu durumu), Zustand (UI durumu), React Hook Form + Zod (formlar). Faz 2'de iskeletle doğrulanacak.

## ADR-019 — `mobile/` iskeleti tasarım yönü seçilene kadar ertelendi · Kapandı (2026-12-04)
- **Gerekçe:** Tasarım sistemi olmadan kurulan bileşen katmanı yeniden yazılırdı (çalışma kuralı 22). Bu sürede tasarımdan bağımsız iş (motor, şema, testler, belgeler) tamamlandı.
- **Kapanış:** Ürün sahibi Gelgit'i (C) seçti; bkz. ADR-025. Pusula (A) ve Metronom (B) arşiv olarak [DESIGN_DIRECTIONS.md](docs/DESIGN_DIRECTIONS.md) içinde kalır. `mobile/` iskeleti Faz 2 giriş kapısına bağlıdır (ROADMAP).

## ADR-020 — Oturum saklama · Önerildi
- **Karar:** AES anahtarı SecureStore'da, şifreli Supabase oturumu AsyncStorage'da (SecureStore 2 KB sınırı).

## ADR-021 — Sosyal giriş · Kabul
- **Karar:** Google girişi sunulursa Apple ile giriş de sunulur (App Store 4.8). Yapılandırması tamamlanmayan yöntem arayüzde gösterilmez.

## ADR-022 — Yapay zekâ ve finansal veri · Kabul
- **Karar:** Finansal veri üçüncü taraf yapay zekâya gönderilmez; OCR/doğal dil önce cihaz üstü. Bulut seçeneği ayrı açık rıza ister.

## ADR-023 — Varsayılan kategoriler `system_key` ile · Kabul
- **Karar:** Varsayılan kategoriler adsız, anahtarla saklanır; arayüz i18n'den çevirir. Kullanıcı adı verirse o gösterilir. Sağlık ve araç bakımı varsayılan olarak tempo dışı (`pace_exempt`).

## ADR-024 — Para birimi kaydı: ISO 4217 List One, kesin üsler · Kabul
- **Bağlam:** `assertCurrency` yalnızca üç büyük harfi denetliyordu. Bilinmeyen kodlar geçiyor, hassasiyet sessizce 2 sayılıyordu (ISK, VND, CLP gibi 0 haneli paralar yanlış işleniyordu). Bkz. [AUDIT_2026-12.md](docs/AUDIT_2026-12.md) A1.
- **Karar:** Tek kaynak SIX'in yayımladığı ISO 4217 List One (2026-09-17). 155 aktif itibari para `active`; List Three'den 2015 sonrası kaldırılan 10 kod `historical` (yalnızca eski kayıtları okumak için). Fonlar, metaller, SDR, test ve "para birimi yok" kodları dışarıda. Motor (`currency.ts`) ve SQL (`public.currencies`) aynı satırları taşır; bir DB testi eşitliği denetler. Bilinmeyen kod `UNSUPPORTED_CURRENCY`, bozuk biçim `INVALID_CURRENCY`. Hassasiyet asla varsayılmaz.
- **Güncelleme yolu:** Liste değişince yeni motor sürümü + ileriye dönük migration. Eski migration düzenlenmez; geri çekilen kod `historical` olur, eski kayıtlar korunur.
- **Alternatifler:** `Intl.supportedValuesOf('currency')` (cihazın ICU sürümüne bağlı, fon kodlarını da içerir, üs bilgisi vermez); popüler para birimlerinin elle seçilmiş listesi (MKD gibi gereken kodları kaçırır).

## ADR-025 — Tasarım kimliği Gelgit; token dosyası tek kaynak · Yerini ADR-055 aldı
- **Bağlam:** Üç yön (Pusula, Metronom, Gelgit) hazırlandı; ürün sahibi 2026-12-04'te Gelgit'i seçti. Gelgit bir tasarım kimliğidir, ürün adı Tempo olarak kalır.
- **Karar:** Renk, yazı, ölçü ve hareket değerlerinin tek kaynağı `design/tokens/gelgit.tokens.json`. Açık ve koyu tema aynı rol adlarını taşır; ekranlar ham hex kullanmaz. `design/tools/check-tokens.mjs` 100 ön plan/arka plan çiftini (iki tema × 50) WCAG eşiklerine göre `npm test` içinde denetler. Önizlemenin `tokens.css` dosyası bu JSON'dan üretilir.
- **Gerekçe:** Tek kaynak, Faz 2'de tema ve yerel bileşenlerin tasarımdan sapmasını önler; kontrast regresyonu test olarak yakalanır.
- **Alternatifler:** Figma değişkenleri (Figma bağlantısı doğrulanmadı ve kaynak dosya yok); yalnızca belge içinde renk tablosu (denetlenemez).

## ADR-026 — Görünüm tercihi: system | light | dark · Kabul
- **Karar:** Varsayılan `system`; seçim cihazda kalıcı saklanır ve ilk çizimden önce uygulanır (yanıp sönme yok). `system` açıkken cihaz değişikliğine anında uyulur. Durum çubuğu, klavye, alt sayfa, seçiciler ve grafikler temaya uyar. Hesapla eşitleme V2.
- **Kanıt:** Bağımsız önizlemede çalışır (localStorage anahtarı `tempo.appearance`); iOS Simulator Safari'sinde sistem görünümüne canlı uyduğu ve seçimin yeniden yüklemede korunduğu görüldü. Yerel uygulamada Faz 2 kabul ölçütüdür (DESIGN_SYSTEM §2).

## ADR-027 — Defter yalnızca RPC ile; grup payları sunucuda türetilir; içerik özetli idempotency · Kabul
- **Bağlam:** AUDIT A2–A4: istemci doğrudan defter satırı ekleyebiliyor, ters kaydı aslından farklı yazabiliyor, grup paylarını toplamı koruyarak kaydırabiliyor; aynı anahtarla farklı içerik sessizce "tekrar" sayılıyordu.
- **Karar:** `authenticated` rolünün `transactions`/`transaction_entries` üzerindeki INSERT ve `voided_at` UPDATE yetkisi kaldırıldı. Yazma yalnızca `security definer`, `search_path=''` RPC'lerle; kimlik oturumdan alınır. Ters kayıt aslının aynası olmalıdır. Grup gideri payları ve kur dönüşümü sunucuda motorla aynı yöntemle (half-even, en büyük kalan) türetilir; istemci değeri eşleşmezse reddedilir. İdempotency anahtarı içerik özetiyle eşleşir; farklı içerik PT409.
- **Sınır:** PGlite gerçek Supabase değildir. Eşzamanlılık ve Supabase varsayılan yetkileri gerçek Postgres 16'da (ADR-031), HTTP katmanı yerel Supabase yığınında doğrulandı (ADR-033); barındırılan proje hâlâ açık kapıdır (AUDIT A7). İstemci service-role anahtarı kullanmaz; RLS gevşetilmedi.

## ADR-028 — Uluslararasılaştırma: BCP 47, altı hedef dil, ayrı yerel ayarlar · Kabul
- **Bağlam:** İlk yayın Türkçe. Ürün sahibi, toplam (ana dil + ikinci dil) konuşan sayısına göre en yaygın beş dili hedefliyor. Planlama kaynağı Ethnologue 2026; sıralama yayından önce yeniden doğrulanacak.
- **Karar:**
  - Hedef: `tr` (uygulanan ilk katalog), `en`, `zh-Hans`, `hi`, `es`, `ar`. Bu bir yol haritası hedefidir; çeviri V2 uluslararası sürümündedir.
  - Kimlikler BCP 47: dil (2–3 harf), isteğe bağlı yazı (`Hans`), isteğe bağlı bölge (2 harf veya 3 rakam: `es-419`). `profiles.locale` kısıtı ileriye dönük migration ile buna genişletildi.
  - Dil, bölge, saat dilimi ve varsayılan para birimi **ayrı** ayarlardır. Dilden para birimi çıkarılmaz.
  - Faz 2: anahtarlı çeviri kataloğu; motor içgörü ve hataları kod + parametre döndürür, metni arayüz kurar. Sayı, tarih, çoğul ve rakam sistemi `Intl` (Hermes'te doğrulanacak) ile; para hesabı asla float değildir. Mevcut deterministik `formatMinor` yalnızca tr-TR test ve ekran görüntüsü kararlılığı içindir.
  - Yerleşim `start`/`end` mantıksal özelliklerle; yön bildiren simgeler RTL'de aynalanır. Yazıya özgü yedek fontlar (Arapça, Devanagari, Basitleştirilmiş Çince) Faz 2'de glif denetimiyle seçilir.
- **Gizlilik:** Gerçek kullanıcı finans verisi çeviri veya yapay zekâ hizmetine gönderilmez (ADR-022).
- **Alternatifler:** Yalnızca `xx-YY` biçimi (`zh-Hans`'ı kapsamaz); dil başına sabit para birimi (yanlış varsayım).

## ADR-029 — Kur: anlık kayıt, kaydedilmiş ve gösterge değer ayrımı · Kabul
- **Karar:**
  - Her dönüşüm bir **kur kaydı** taşır: yön (1 `base` = `rate` `quote`), en çok 12 ondalıklı kur, gözlem zamanı (ISO 8601, ofsetli), kaynak (`manual` / `provider` / `official`) ve atıf etiketi. Motor: `fx.ts`.
  - **Kaydedilmiş değer** (`bookConversion`): kayıt anında bir kez hesaplanır, kurla birlikte saklanır ve sonradan değişmez. Kur değişince geçmiş kayıt yeniden yazılmaz.
  - **Gösterge değer** (`valueHoldings`): raporlama para biriminde güncel değerleme. Önce her para birimi kendi içinde kesin toplanır, sonra bir kez çevrilir. Kur yoksa toplam `null` olur ve eksik para birimi listelenir; eski kur (eşik aşımı) işaretlenir. Çapraz kur uydurulmaz. Farklı para birimleri ham toplanmaz (`sumSameCurrency` → `CURRENCY_MISMATCH`).
  - Ters yön aynı kayıtla, yuvarlanmış ters kur üretmeden tek bölmeyle hesaplanır.
  - Raporlama para birimi cüzdan, gider, grup, borç, hedef ve dil ayarlarından bağımsızdır; ilk sürümde varsayılan TRY, seçim Faz 3'te açılır. Grup kendi para biriminde hesaplaşır; üyenin kişisel para birimi grubu etkilemez.
  - Bu oturumda canlı kur sağlayıcısı veya ücretli API yok. Faz 6–7'de lisanslı kaynaklar karşılaştırılır (MKD kapsamı, güncelleme sıklığı, oran sınırları, önbellek, atıf, yedek). Planlama kuru ile işlem yapılabilir kotasyon ayrı kavramlardır; Tempo para transferi yapmaz.
- **Test:** `test/fx.test.ts` (14 test): TRY/USD/EUR/MKD, JPY/KRW, KWD/BHD, desteklenmeyen kod, half-even, ters yön, eskime, eksik kur, tarihî değişmezlik, çok para birimli gezi.

## ADR-030 — Taahhüt örnekleri planlanan tarihle anahtarlanır · Kabul
- **Bağlam:** AUDIT A5b: `commitment_instances` anahtarı `(commitment_id, due_on)` idi; iş günü kaydırması iki ödemeyi aynı güne düşürünce biri kayboluyor, tatil takvimi değişince ödenmiş örnek yeniden "ödenmemiş" görünüyordu.
- **Karar:** Anahtar `(commitment_id, scheduled_on)`. `due_on` kaydırılmış tarihtir ve görüntüleme/sıralama içindir. Motor `occurrenceDetails` her ödeme için `{ scheduledOn, dueOn }` döner.

## ADR-031 — DB testleri için gerçek Postgres arka ucu ve Supabase varsayılan yetkilerinin taklidi · Kabul
- **Bağlam:**
  - AUDIT A7: PGlite tek bağlantılıdır ve gerçek eşzamanlılığı sınayamaz.
  - Taslak, Supabase'in yeni nesneleri API rollerine açan varsayılan yetkilerini içermiyordu. Bu yüzden `revoke` unutan bir migration PGlite'ta görünmezdi.
  - Supabase CLI yığını bu ortamda başlatılamadı: çıktı vermeden takıldı.
- **Karar:**
  - Test düzeneği iki arka uçlu oldu. Varsayılan arka uç, her dosya için yeni bir PGlite örneğidir. `TEMPO_DB_URL` verilirse gerçek bir Postgres sunucusu kullanılır; bu sunucu ya Supabase CLI yığınıdır ya da boş bir Postgres'tir (`TEMPO_DB_BOOTSTRAP=plain`, `global-setup.ts`).
  - `pg` ve `@types/pg` yalnızca geliştirme bağımlılığı olarak eklendi; mobil uygulamaya girmez. Seçilme nedeni: Node'un fiilî standardı olması, yerel derleme gerektirmemesi ve MIT lisansı.
  - `int8` ve `date` ayrıştırması PGlite ile aynı yapıldı; böylece aynı beklentiler iki arka uçta da geçer.
  - `npm run test:db:pg` geçici bir `postgres:16-alpine` kapsayıcısı açar ve testten sonra kaldırır. Kapsayıcı yalnızca 127.0.0.1'e bağlanır ve veriyi tmpfs'te tutar. Bulut yok, gerçek veri yok.
  - Taslak, Supabase'in `alter default privileges` davranışını taklit eder. `privileges.test.ts` katalog üzerinden RLS'i, rol yetkilerini, RPC izin listesini ve `search_path` sabitlemesini denetler.
- **Sınır:** Boş Postgres, GoTrue'yu, PostgREST'i ve Supabase'in gerçek `auth` şemasını içermez. `http.test.ts` yalnızca Supabase yığınıyla çalışır; yerel yığındaki doğrulama ADR-033'te.
- **Alternatifler:**
  - `postgres` (porsager) paketi: API'si farklı, düzenekle eşleme maliyeti daha yüksek.
  - pgTAP: Supabase yığını gerektirir.
  - Taklitsiz PGlite ile devam etmek: eşzamanlılığı ve unutulan `revoke`'u yakalamaz.

## ADR-032 — Mobil temel: tema modülü üretimi, eşzamanlı görünüm tercihi, anahtarlı Türkçe katalog · Kabul
- **Bağlam:** Faz 2'nin ilk işi `mobile/` iskeleti ve Gelgit token'larının koda aktarılmasıdır (ROADMAP). ADR-026 ilk karenin doğru temayla çizilmesini, DESIGN_SYSTEM §2 ham hex yasağını ve yerel yüzeylerin temaya uymasını şart koşar.
- **Karar:**
  - `mobile/` bir npm çalışma alanıdır: Expo SDK 58.1.1, React Native 0.88.1, Expo Router 58 (`src/app`), TypeScript strict ve `noUncheckedIndexedAccess`. Sürümler `npx expo install` ile seçildi; `expo-doctor` 20 denetimin 20'sinden geçti.
  - **Tema:** `mobile/tools/generate-theme.mjs`, `design/tokens/gelgit.tokens.json` dosyasından `src/theme/tokens.generated.ts` dosyasını üretir. Güncellik `npm test` içinde denetlenir (`design/tools/theme-module.test.ts`). Ekranlar renge, yazıya ve ölçüye yalnızca `useTheme()` ile erişir. ESLint kuralı ham hex/rgb değerlerini ve `left`/`right`/`marginLeft` gibi yön bağımlı stilleri yasaklar.
  - **Görünüm tercihi:** `expo-sqlite/kv-store` ile eşzamanlı okunur ve yazılır (anahtar `tempo.appearance`, önizlemeyle aynı). Kök modül yüklenirken, ilk çizimden önce okunur ve `Appearance.setColorScheme` ile yerel yüzeylere uygulanır; `system` için geçersiz kılma kaldırılır (`unspecified`). Kök zemin `expo-system-ui` ile temaya ayarlanır. Açılış ekranının açık ve koyu renkleri `app.config.ts` içinde token dosyasından okunur.
  - **Yazı yüzleri:** `@expo-google-fonts/nunito` ve `@expo-google-fonts/onest` (OFL) çalışma zamanında yüklenir; açılış ekranı yükleme bitene kadar kalır. Token'ların kullandığı her yüzün yüklenmesi tip düzeyinde zorunludur.
  - **Metin:** Kullanıcı metni anahtarlı `tr` kataloğundan küçük, tipli bir `t()` ile gelir (parametre `{ad}`). i18next ile FormatJS arasındaki seçim, çoğul ve Hermes `Intl` denemesine kadar ertelendi (ADR-028); düz anahtarlı katalog ikisine de taşınabilir.
  - **Tek React kopyası:** Kök `package.json` içinde `overrides` ile React 19.3.0'a sabitlendi (Expo SDK 58'in istediği sürüm). İki kopya, testlerde hook hatasına yol açıyordu ve Metro paketinde de aynı sorunu çıkarırdı.
  - **Simgeler:** `design/tools/render-app-icons.mjs` marka SVG'lerinden simge, açılış ve Android uyarlanabilir simge PNG'lerini üretir. Şablonun Expo simgeleri kaldırıldı.
  - **Kimlik:** Yerel geliştirme paket kimliği `dev.local.tempo`. Mağaza kimliği Apple ve Google hesapları açılınca belirlenir (Faz 7).
  - **Gezinme ve durum çubuğu:** Yığın seçenekleri ve gezinme renkleri `src/theme/navigation.ts` içinde token'lardan üretilir ve testlidir. Durum çubuğu stili her ekran için native-stack `statusBarStyle` seçeneğiyle verilir. iOS'ta `UIViewControllerBasedStatusBarAppearance` açık olduğundan genel `StatusBar` bileşeni geri dönüşte geçersiz kalıyordu (simülatörde görüldü). Satır bağlantıları `Link asChild` yerine `router.push` kullanır, çünkü Slot `Pressable`'ın işlev biçimli `style` değerini düşürüyordu (simülatörde görüldü, `home.test.tsx` korur).
- **Alternatifler:**
  - AsyncStorage: asenkron olduğu için açılış ekranının arkasında beklemek gerekirdi ve ek paket olurdu; expo-sqlite yerel veri katmanı için zaten planlı (ARCHITECTURE §1).
  - MMKV: ek yerel modül.
  - Yazı yüzlerini derlemede gömmek (expo-font yapılandırma eklentisi): iOS'ta yüz adları PostScript adına göre değişir; açılış süresi ölçülünce yeniden değerlendirilecek.
  - NativeWind veya benzeri stil katmanı: token'lar zaten tipli; ek derleme katmanı gerekmiyor.
- **Sınır:**
  - Android'de çalıştırılmadı (Android Studio yok). VoiceOver sırası ve %200 yazı boyutu yerel uygulamada henüz denenmedi.
  - iOS'un yerel açılış görseli uygulama kodundan önce çizilir ve cihaz temasını izler. Cihaz açık, tercih koyu iken açık açılış görseli yaklaşık 50 ms görünür (iOS geçiş animasyonu sırasında, karartılmış). Uygulama içeriğinin ilk karesi kayıtlı tercihle çizilir; ekran kaydıyla doğrulandı (PROJECT_STATUS.md). Platform sınırıdır; açılış görseli iki temada da nötr tutularak azaltılabilir.

## ADR-033 — Supabase HTTP testleri yerel yığında, süre sınırlı başlatma · Kabul
- **Bağlam:** AUDIT A7. `supabase start` (CLI 3.5.0) önceki denemede imaj çekmeye geçmeden takıldı; 2026-12-04'te aynı ortamda çalıştı. Kesin iç neden bilinmiyor (teşhis AUDIT A7'de).
- **Karar:**
  - `npm run test:db:http` (`supabase/tools/test-supabase-http.mjs`) yalnızca Postgres, GoTrue, PostgREST ve Kong servislerini başlatır; diğerleri `-x` ile dışarıda kalır.
  - Başlatma süre sınırlıdır (varsayılan 15 dk, `SUPABASE_START_TIMEOUT_MS`). Sınır aşılırsa süreç durdurulur ve teşhis adımları yazılır.
  - Bekleyen migration'lar `supabase migration up` ile veri silinmeden uygulanır; `supabase db reset` otomatik çalışmaz.
  - `supabase status` değerleri yalnızca test sürecinin ortamına verilir; anahtarlar ekrana ya da dosyaya yazılmaz. Service role anahtarı testlere verilmez.
  - Betik yığını kendisi başlattıysa sonda durdurur; veri hacmi korunur. Zaten çalışan yığına dokunmaz.
- **Alternatifler:** CLI'nin önerdiği deneysel yerel yığın (`experimental.stack`) daha hafif ama `supabase/config.jsonc` içindeki sabit portların kaldırılmasını gerektirir. Şimdilik uygulanmadı; ihtiyaç olursa ayrı kararla.

## ADR-034 — İnceleme paketi: kaynak ZIP'i ve demo videosu depo dışında · Kabul
- **Bağlam:** Faz 3'ten önce kullanıcı projeyi kapsamlı inceleyecek ve GitHub'a kendisi gönderecek (2026-12-04). İnceleme için kaynak arşivi, ekran görüntüleri ve kısa bir demo videosu istendi.
- **Karar:**
  - Arşiv `git ls-files -co --exclude-standard` listesinden kurulur, yani izlenen dosyalar ve git dışı bırakılmamış yeni dosyalar girer. `.gitignore` kapsamındaki her şey (bağımlılıklar, `mobile/ios`, `mobile/android`, `.expo`, önbellekler, `.env`, anahtar dosyaları, `supabase/.temp`) böylece kendiliğinden dışarıda kalır. İzlenmeyen kullanıcı notları (ör. `KURULUM.md`) adıyla ayrıca çıkarılır.
  - ZIP ve demo videosu `review/` altında durur; `review/` git dışında. Video ikili bir inceleme çıktısıdır; her yenilemede depo geçmişini büyütmemesi için commit edilmez. Video ZIP'in içinde `review-media/` altında da bulunur.
  - Ekran görüntüleri (`mobile/screenshots/ios/`) depoda kalır: küçükler ve belgeler onlara başvurur.
  - Arşiv, açıldığı temiz klasörde `npm ci`, `npm test` ve `npm run typecheck` ile doğrulanmadan teslim edilmez.
- **Alternatifler:** `git archive HEAD`, commit edilmemiş inceleme belgelerini dışarıda bırakırdı. Videoyu Git LFS ile tutmak ek hizmet ve yapılandırma gerektirir.

## ADR-035 — Profil tercihleri ve onboarding tek RPC ile; `onboarded_at` sunucuda · Kabul
- **Bağlam:** Faz 2.1. Onboarding dil, bölge, saat dilimi, para birimi ve aylık maaş dönemini kaydeder. Yarım kayıt (tercih yazıldı, dönem yazılmadı) uygulamayı belirsiz durumda bırakırdı.
- **Karar:**
  - Migration `20261205000000_phase2_profile_onboarding.sql`: `profiles.region` (`char(2)`, `^[A-Z]{2}$`, varsayılan `TR`) ve `profiles.onboarded_at`. Saat dilimi `pg_timezone_names` ile tetikleyicide doğrulanır (22023). Para birimi mevcut tetikleyiciyle ISO 4217 `active` listesine bağlı.
  - `complete_onboarding(locale, region, timezone, currency, payday, payday_adjust)` tek işlemde profili ve `budget_settings`'i yazar; `onboarded_at = coalesce(onboarded_at, now())`. SECURITY DEFINER yalnızca `onboarded_at` sütununa istemci yetkisi vermemek için; her ifade `require_user()` ile kendi satırıyla sınırlı.
  - Sonraki değişiklikler (Ayarlar) mevcut sütun yetkileriyle doğrudan `update` eder; `region` için sütun yetkisi eklendi. `onboarded_at` istemciden yazılamaz (42501, testli).
  - `locale` arayüz dilidir ve V2-i18n'e kadar `tr-TR` kalır; `region` biçim bölgesini ayrı tutar (ADR-028).
- **Doğrulama:** `supabase/tests/onboarding.test.ts` (PGlite ve Postgres 16), HTTP testi yerel yığında. Yetki kataloğu testi yeni RPC'yi listeler.

## ADR-036 — Parola sıfırlama 6 haneli e-posta koduyla (derin bağlantısız) · Kabul
- **Bağlam:** Bağlantılı sıfırlama, uygulamaya dönen bir derin bağlantı ya da web sayfası ister; ikisi de henüz yok (alan adı, Universal Links ve Apple hesabı Faz 7–8).
- **Karar:** `resetPasswordForEmail` → kullanıcı e-postadaki kodu yazar → `verifyOtp({ type: 'recovery' })` → `updateUser({ password })`. E-posta şablonu `supabase/templates/recovery.html` yalnızca `{{ .Token }}` içerir, bağlantı içermez. Kod doğrulanınca oturum açılır ama `recoveryPending` bayrağı yeni parola kaydedilene kadar kullanıcıyı kimlik ekranlarında tutar; "Vazgeç" yerel oturumu kapatır.
  - Sunucu, e-postanın kayıtlı olup olmadığını söylemez; uygulama her durumda kod adımına geçer.
  - Yerelde e-postalar Mailpit'e düşer (`http://127.0.0.1:54324`); HTTP testi kodu Mailpit API'sinden okur. `email_sent` hız sınırı yalnızca yerel config'de 30'a çıkarıldı.
- **Sınır:** Barındırılan projede SMTP ve şablon ayrıca yapılandırılmalı (ADR-008 onayı sonrası). ~~Uygulama kod doğrulandıktan sonra kapatılırsa bayrak kalıcı değildir.~~ Faz 3'te kapatıldı: işaret kalıcıdır (ADR-039).

## ADR-037 — Mobil kimlik doğrulama: Keychain'de parçalı oturum, korumalı rota grupları · Kabul
- **Bağlam:** Faz 2.1 "güvenli oturum saklama, kimlik durumu yönetimi, korumalı rotalar".
- **Karar:**
  - **İstemci:** `@supabase/supabase-js`, tek istemci `src/lib/supabase.ts`. Yapılandırma derlemede `EXPO_PUBLIC_SUPABASE_URL` ve `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` ile gömülür (`.env.example` ile aynı adlar). `src/config.ts` secret/service role anahtarı (`sb_secret_…` ya da `role: service_role` JWT) görürse istemciyi hiç kurmaz ve açıklayıcı hata ekranı gösterir. Düz HTTP yalnızca yerel ana bilgisayar için; iOS ATS'de yalnızca `NSAllowsLocalNetworking`.
  - **Oturum deposu:** `expo-secure-store` (iOS Keychain, Android Keystore), `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`: belirteçler yedekten başka cihaza taşınmaz. Değer 1800 karakterlik parçalara bölünür (SecureStore 2048 bayt uyarısı); eksik parça "oturum yok" sayılır. AsyncStorage kullanılmaz.
  - **Yenileme:** `autoRefreshToken` açık; AppState öndeyken `startAutoRefresh`, arka planda `stopAutoRefresh`. `detectSessionInUrl` kapalı (derin bağlantı yok, ADR-036).
  - **Rotalar:** `src/app/(auth)`, `(onboarding)`, `(app)`. Kök düzen `Stack.Protected` korumalarını saf `routeGroup()` işlevinden alır (testli): oturum yok / kurtarma sürüyor / profil yükleniyor → `auth`; `onboarded_at` boş → `onboarding`; aksi → `app`; profil okunamadı → yeniden dene ve çıkış sunan hata ekranı. Açılış ekranı ilk oturum ve profil hazır olana dek kalır.
  - **Hesap verisi** kullanıcı kimliğiyle anahtarlanır; çıkışta ve kullanıcı değişince eski profil hiçbir karede görünmez. İstekler sıra numarasıyla yarış koşuluna karşı korunur.
  - **Çıkış:** Sunucu oturumu kapatamazsa (ağ yok) yerel oturum da korunur ve kullanıcıya söylenir; geçerli yenileme belirteci sessizce bırakılmaz.
  - **Hatalar:** GoTrue `error_code` ve PostgREST SQLSTATE değerleri Türkçe anahtara çevrilir (`src/auth/errors.ts`); sunucu mesajı gösterilmez.
  - **Parola:** En az 8 karakter; istemcide ve yerel `minimum_password_length`'te aynı.
- **Alternatifler:** AsyncStorage + şifreleme anahtarı SecureStore'da (Supabase belgesindeki LargeSecureStore): ek paket ve iki depo. Tek bir `useEffect` yönlendirmesi: korumalı rotalar ekranların bir kare görünmesini engeller ve derin bağlantıda daha güvenli.
- **Sınır:** Biyometrik kilit yok (ayrı karar). Barındırılan Supabase'de denenmedi; yalnızca yerel yığın. Android'de çalıştırılmadı.

## ADR-038 — Faz 2.1 inceleme düzeltmeleri: kur zaman damgası, motor ↔ SQL farkları, Node sürümü · Kabul
- **Kur zaman damgası:** `fx.ts` ISO 8601 anını katı ayrıştırır: saniye ve en çok 6 hane kesir (Postgres `timestamptz` biçimi), takvimde olmayan gün, saat > 23, dakika/saniye > 59, ofset dakikası > 59, −12:00…+14:00 dışı ofset ve `-00:00` reddedilir. Karşılaştırma mikrosaniye `bigint` ile yapılır; farklı ofsetler doğru sıralanır, eşit anlarda listede sonra gelen kazanır. Kayıt anından sonra gözlenmiş kur (`observedAt > bookedAt`) reddedilir. Dakikaya yuvarlama nedeniyle saniyeleri kaybolan eski davranış düzeltildi.
- **Motor ↔ SQL:** Motordaki `voided` alanı kaldırıldı; SQL'de karşılığı yoktu (defter yalnızca ters kayıtla düzeltilir). Motorun ters kayıt kuralları `post_transaction` ile aynı hale getirildi: asıl kayıt var, asıl kayıt ters kayıt değil, tür aynı, daha önce ters çevrilmemiş, satırlar ayna. `div_round_half_even`, `allocate_minor` ve `convert_minor` motorla rastgele (tohumlu) karşılaştırmalı testlerle eşlendi (`engine-sql-parity.test.ts`).
- **Ertelenen:** SQL'de ters yönlü kur dönüşümü yok; çağıran SQL kodu ve kur tablosu henüz olmadığından Faz 3'te kur tablosuyla birlikte eklenecek (PRODUCT_BACKLOG B1).
- **Node:** En düşük sürüm bağımlılıkların `engines` kesişimi: `^22.13.0 || ^24.3.0 || >=26.0.0` (23 ve 25 hariç). Kök `package.json`, `.nvmrc` (24), README, PROJECT_STATUS ve MCP_SETUP aynı; `design/tools/docs-consistency.test.ts` tutarlılığı korur.
- **Tema tercihi yazma hatası:** `writeAppearancePreference` artık fırlatmaz, başarıyı döndürür. Hata olursa tema bu oturumda yine uygulanır ve Görünüm ekranı kaydedilemediğini söyler (testli).

## ADR-039 — Kalıcı parola kurtarma durumu ve parçalı depoda kesintiye dayanıklılık · Kabul
- **Bağlam:** Faz 3 ön denetimi. `cancelRecovery()` `signOut({ scope: 'local' })` hatasını yutuyor ve başarısızlıkta da `recoveryPending` bayrağını kapatıyordu. Bayrak yalnızca bellekteydi; doğrulanmış kurtarma oturumu Keychain'de yeniden açılışa kalıyor ve kullanıcı parolasını belirlemeden uygulamaya geçebiliyordu. Parçalı depo karakter sayısıyla bölüyor (UTF-8 bayt değil), yarıda kalan değiştirmede eski sayaç yeni ve eski parçaları karıştırabiliyordu.
- **Karar:**
  - Kurtarma işareti (`tempo.recovery-pending`) oturumla aynı güvenli depoda, kod doğrulamadan **önce** yazılır; yazılamazsa kod denenmez. Parola kaydedilince ya da yerel oturum gerçekten silinince kaldırılır. Okunamazsa "kurtarma sürüyor" sayılır (kapalı hata). Oturum yoksa (kod doğrulanmadan kapanma) işaret temizlenir; parolayla giriş ve kayıt bayat işareti siler.
  - `AuthProvider` işaret okunmadan oturum olaylarını dinlemez; durum `loading` kalır, kurtarma oturumu bir kare bile uygulamaya geçmez.
  - Vazgeçiş yalnızca yerel oturum silinirse tamamlanır; silinemezse hata Türkçe gösterilir, ekran kalır, yeniden denenir.
  - Kimlik yığını kurtarma sürerken yalnızca parola sıfırlama ekranını açık tutar (`Stack.Protected`); yönlendirme bileşeni kullanılmaz (yığındaki ekran yeniden çizildikçe formu sıfırlıyordu).
  - Parçalı depo: en çok 1800 **UTF-8 bayt** parça, kod noktası bölünmez. İki kuşak (`a`/`b`); işaretçi (`.n` = `a:3`) tüm parçalar yazıldıktan sonra tek yazmayla değişir. Silme önce işaretçiyi kaldırır, parçaları sondan başa siler; artıklar sonraki yazma/silmede yoklanarak temizlenir. Eski biçim okunur ve ilk yazmada taşınır.
- **Sınır:** Bu bir istemci akış korumasıdır, sunucu sınırı değildir. Kurtarma kodu GoTrue'da normal bir oturum açar; sunucu, JWT `amr` iddiası dışında bu oturumu ayırt etmez. RLS'te `amr` ile kurtarma oturumlarını kısıtlamak PRODUCT_BACKLOG'da.
- **Test:** `secureStorage.test.ts` (10), `flows.test.tsx` kurtarma senaryoları (iptal başarısız/başarılı, yeniden açılış, Keychain hatası, bayat işaret); HTTP: kurtarma şablonu konusu ve gövdesi, yerelde e-posta doğrulamasının kapalı olduğu.

## ADR-040 — Defterde türe göre anlamsal doğrulama, aynı tarihli ters kayıt ve atomik düzeltme · Kabul
- **Bağlam:** `post_transaction` yalnızca dengeyi ve sahipliği denetliyordu; gelir kategorisine gider, eşit tutarlı cüzdan–özsermaye "gideri", arşivli cüzdana kayıt ya da aynı cüzdana transfer kabul ediliyordu. Düzenleme iki ayrı çağrıydı (ters kayıt + yeni kayıt); arada kesinti yarım düzeltme bırakabilirdi.
- **Karar (migration `20261206000000_phase3_personal_finance.sql`, eski dosyalar değişmedi):**
  - Her türün satır biçimi sabit: gelir (cüzdan +, gelir kategorisi −), gider (cüzdan −, gider kategorisi +), iade (cüzdan +, gider kategorisi −), transfer (iki farklı cüzdan; farklı para biriminde iki `fx` satırı ve elle kur kaydı), açılış/düzeltme (cüzdan + özsermaye), borç türleri (cüzdan + karşı taraf). Kur kaydı yoksa tek para birimi.
  - Arşivli cüzdan ve kategori yeni kayıt almaz. **Ters kayıtlar bu denetimden muaftır**: yalnızca aslını aynalar, yeni hesap getiremez; arşivlenmiş kategorideki eski bir hatayı silmek için geri yükleme gerekmez.
  - Tutar küçük birimde, sıfırdan farklı tamsayı (metin ya da JSON sayısı), en çok ±9007199254740991 (satır kısıtı da var). Tarih 1990-01-01 ile kullanıcının yerel bugünü + 1 gün (saat kayması payı) arasında.
  - Ters kayıt aslıyla aynı tarihi taşır: hatalı kayıt kendi döneminde netleşir, geçmiş dönem özetleri doğru kalır. İade ayrı türdür ve kendi tarihindedir. (Faz 1 testleri bu kurala güncellendi.)
  - `correct_transaction(original, reversal_id, replacement?)`: ters kaydı sunucu üretir, yenisi `replaces_id` ile bağlanır; tek işlem, idempotent (aynı kimliklerle tekrar `duplicate`), başka cihaz önce düzelttiyse `PT409`. `replaces_id` yalnızca bu yoldan yazılır.
  - Cüzdan başına tek geçerli açılış bakiyesi; değişiklik düzeltmeyle. Plan örneği (`income_source_id`/`commitment_id` + `planned_on`) yalnızca bir geçerli kayıtla kapanır; tür ve para birimi planla aynı olmalı.
  - Kaydedilmiş alanlar (tür, tarih, bağlar, kur kaydı, raporlama tutarı, istek özeti) tetikleyiciyle değişmez; yalnızca açıklama ve etiketler düzenlenir.
  - Kayıt varken cüzdan para birimi ve borç/varlık türü değişmez. Sistem kategorisi silinmez (arşivlenir); kayıt varken kategori türü değişmez; kullanılmış kategori yabancı anahtarla silinemez.
- **Test:** `phase3-ledger.test.ts` (26) PGlite, Postgres 16 ve yerel Supabase'de.

## ADR-041 — Okuma RPC'lerinde metin tutar; elle kur kaydı ve SQL ters yön dönüşümü · Kabul
- **Bağlam:** PostgREST `bigint` değerini JSON sayısı olarak yazar. Tek satır tutarı güvenli aralıkta sınırlı olsa da bakiye ve dönem toplamları 2^53'ü aşabilir; JavaScript sayısı bunu sessizce yuvarlar.
- **Karar:**
  - `wallet_balances()`, `period_totals(from, to)` ve `list_transactions(...)` tutarları kanonik ondalık metin döndürür (`'-120000'`). İstemci metni `BigInt` ile okur, güvenli aralık dışını reddeder; yazarken de tutarı metin gönderir. Ham `BigInt` `JSON.stringify`'a verilmez.
  - Okuma RPC'leri `SECURITY INVOKER`dır (RLS geçerli). Geçmiş `(occurred_on, created_at, id)` azalan sırada imleçle sayfalanır; aynı işlemde oluşan kayıtlar `id` ile ayrışır. Arama açıklamada `ILIKE` (joker karakterler kaçırılır) ve istemcinin yerel adlarla eşlediği kategori kimlikleriyle yapılır (sistem kategorilerinin adı sunucuda yoktur, ADR-023).
  - Farklı para birimli transfer elle girilen kurla kaydedilir: yön (`fx_base`/`fx_quote`), en çok 12 ondalıklı kur, gözlem anı, kaynak `manual`, isteğe bağlı etiket. Sunucu hedef tutarı `convert_with_rate` ile yeniden hesaplar ve istemcinin tutarıyla birebir eşleşmesini ister. Bir bacak raporlama para birimindeyse `reporting_amount` saklanır; değilse boş kalır ve ekran "kur eksik" der. Dış kur API'si yok.
  - `convert_with_rate` iki yönü de kapsar; ters yön yuvarlanmış ters kur üretmeden tek bölmeyle hesaplanır ve motor `convertWithSnapshot` ile eşleşir (ADR-038'de ertelenen boşluk kapandı).

## ADR-042 — Mobil veri katmanı: küçük tipli önbellek, metin para sınırı, motor girdisi kurucusu · Kabul
- **Bağlam:** Faz 3 ekranları sunucu verisini (cüzdan, kategori, plan, defter) okur ve yazar. Yükleniyor/boş/hata/yeniden dene/yenile durumları, bayat yanıt koruması ve kullanıcıya özel önbellek gerekir. TanStack Query gibi bir bağımlılık bu üç davranış için fazla geniştir ve önbelleği kullanıcı değişiminde güvenle atmak yine elle yapılmalıdır.
- **Karar:**
  - `mobile/src/data/store.tsx`: anahtarlı kaynak önbelleği (`ResourceCache`). Her kaynakta yalnızca en son isteğin yanıtı yazılır; önbellek atıldıktan sonra gelen yanıt yazılmaz. Hata önceki veriyi korur (yenileme hatası ayrı bildirilir), ilk yüklemede hata durumu verir. Yazmalardan sonra anahtar önekleri geçersiz kılınır; yalnızca izlenen kaynaklar yeniden okunur. `FinanceProvider` oturumdaki kullanıcı kimliğiyle anahtarlanır: kullanıcı değişince tüm önbellek yeniden kurulur.
  - `mobile/src/data/money.ts`: sunucu tutarı metinden `BigInt` ile okunur, güvenli tamsayı dışı ve ondalık reddedilir; yazarken metin gönderilir (ADR-041).
  - `mobile/src/data/finance.ts`: ayrıştırıcılar, okuma/yazma işlevleri; işlem taslağı motorun kural denetimli kurucularıyla (`expenseTx`, `incomeTx`, `refundTx`, `transferTx`) deftere çevrilir, aynı kurallar sunucuda da denetlenir.
  - İstemci kimlikleri `expo-crypto` `randomUUID` ile üretilir (MIT, Expo SDK 58 sürümü). Form açıldığında bir kez üretilir; tekrar denemeler aynı kimlikle gider, sunucu çift kayıt oluşturmaz.
  - `mobile/src/data/cycleInput.ts`: defter + cüzdan + planlardan `CycleInput`. Ters kayıt çiftleri çıkarılır; plan oluşumu (`plan:planned_on`) bağlı etkin işlemle karşılanır ve iki kez sayılmaz (erken yatan maaş için dönem başından 10 gün önceye bakılır); bağlı gider motorda oluşum kimliğiyle eşleşir. Harcanabilir nakit = raporlama para birimindeki harcanabilir cüzdanlar + kart bakiyeleri (borç negatif); kart limiti, birikim cüzdanı ve başka para birimi katılmaz. Hiç nakit cüzdanı yoksa nakit bilinmiyor sayılır: motor tahmin ve grafik üretmez.
- **Test:** `data.test.ts`, `store.test.tsx`, `cycleInput.test.ts` (30.000/12.000/3.000 kabul senaryosu dahil).

## ADR-043 — Atlanabilir kurulum, plan kuralları ve açılış uzlaştırması · Kabul
- **Bağlam:** Faz 3 §5. Kullanıcı gelir, sabit gider ve cüzdan bilgisini istediği sırayla, istediği kadar girmeli; plan nakit değildir, ama dönem içinde tarihi geçmiş bir maaş ya da kira hem planda hem bakiyede iki kez sayılmamalıdır.
- **Karar:**
  - Kurulum üç adımdır (gelir → sabit giderler → cüzdan), her adım atlanabilir; atlanan adım Bugün'deki kurulum çağrısından ya da Yönet satırlarından sonra tamamlanır. Hiç cüzdan ve plan yokken Bugün para tutarı göstermez.
  - Plan para yatırmaz. Bir plan oluşumu (`plan:planned_on`) yalnızca bir geçerli bağlı kayıtla karşılanır (sunucuda 23505). Bağsız gelir alınmış sayılır; bağsız plan "beklenen" kalır.
  - Bu dönemde tarihi geçmiş oluşumlar için cüzdan adımında "henüz gerçekleşmedi / bakiyeme yansıdı" sorulur. Yansıdı denenler cüzdanla birlikte bağlı kayıt olarak yazılır; açılış bakiyesi, kullanıcının yazdığı güncel bakiyeyi tutturacak farkı alır. Sıfır açılış kayıt üretmez.
  - Kart borcu negatif açılıştır; limit nakit değildir. Kesim ve son ödeme günü birlikte girilir ya da ikisi de boş kalır. Bakiyesi sıfır olmayan cüzdan arşivlenmez; kayıt varken para birimi değişmez (sunucu tetikleyicisi de denetler).
  - Kimlikler form açılışında bir kez üretilir; ağ hatasından sonra tekrar deneme aynı kimliklerle gider.
- **Test:** `financeFlows.test.tsx` (kurulum, atlama, tekrar deneme, kredi kartı), `cycleInput.test.ts`, `phase3-ledger.test.ts`.

## ADR-044 — Hızlı ekleme, düzenleme = ters kayıt + yeni kayıt, tek kayıt okuma ve elle kur yönü · Kabul
- **Hızlı ekleme:** + sekmesi bir rotadır; dokunuş varsayılan gezinmeyi durdurur ve `/add` kipli ekranını açar. Tutar tuş takımıyla girilir; düzenleme metni biçimsizdir (`keypadText`: 15000 kuruş → "150"), biçimli metin tuşlarla düzenlenemezdi. Kategoriler bu dönemdeki kullanım sıklığına göre ilk 7, kalanı aranabilir listede.
- **Etki önizlemesi:** Yalnızca bugün tarihli, raporlama para birimindeki kısıtsız cüzdandan yapılan yeni gider için ve nakit biliniyorsa `simulatePurchase` ile gösterilir; diğer durumlarda neden gösterilmediği yazılır. Ekrandaki "önce → sonra" kaydedildikten sonra Bugün'ün gösterdiği rakamla aynıdır (testli).
- **Düzeltme:** Düzenleme `correct_transaction` ile tek işlemdir (ters kayıt + `replaces_id` bağlı yeni kayıt); silme onaydan sonra yalnızca ters kayıttır. Düzeltilmiş ya da ters kayıt satırı düzenlenmez. Kaydetme ayrıntıya döner: eski kayıt "Düzenlendi" der ve güncel kayda götürür. Geçmiş düzeltme izlerini varsayılan gizler, istenince gösterir.
- **Tek kayıt okuma:** Yeni migration yazmamak için `transactions` başlığından (RLS) yalnızca `occurred_on` okunur, kayıt o günün metin tutarlı `list_transactions` sonucundan alınır (`fetchTransaction`).
- **Kur yönü:** Kur "1 yabancı para = x raporlama para birimi" olarak sorulur (taban yabancı para). Düzenlemede aynı para çifti korunuyorsa kaydedilmiş yön korunur. Gözlem anı kur girildiği anda sabitlenir; tekrar deneme aynı yükü gönderir. Etiket isteğe bağlıdır, kişisel bilgi yazılmaması istenir. Dış kur API'si yok.

## ADR-045 — Analiz, dönem özeti ve CSV biçimi · Kabul
- **Hesap:** Analiz ve Bugün'ün "Bu dönem" bölümü aynı saf işlevden gelir (`data/analysis.ts`, `analyzePeriod`): motorun `plan` ve `breakdown` çıktıları ile aynı girdinin harcama kayıtları; formüller önizleme verisiyle aynı. Faturaya bağlı harcama faturalarda, kalanı harcamada sayılır. Elde kalan = gelen gelir − ödenen faturalar − harcama (transfer ve kart ödemesi yok). Kategori payları onbinde birimle `allocate` (en büyük kalan) ile tam %100,00 eder; iadesi harcamasını aşan kategori paya katılmaz, ayrıca yazılır. Birikim satırı birikim planları (Faz 4) gelene kadar gösterilmez.
- **Dönemler:** Önceki 12 döneme geri gidilir; geçmiş dönem son günü "bugün" sayılarak değerlendirilir, kalan bütçe, beklenen gelir ve grafik gösterilmez. Kategoriye dokunmak Geçmiş'i dönem ve kategori süzgeciyle açar; süzgeçler kaldırılabilir.
- **CSV:** UTF-8 BOM, noktalı virgül ayırıcı, virgüllü ondalık (binlik ayırıcı yok, para biriminin tüm basamakları), ISO tarih, CRLF; Türkçe hesap tablosunda çift tıkla doğru sütunlara açılır. Yalnızca geçerli kayıtlar yazılır (düzeltme izleri yok), böylece tutar sütunu toplanınca doğru sonuç verir. Kullanıcı metni hücreleri tırnaklanır; `=`, `+`, `-`, `@` (önünde boşluk olsa da, tam genişlik biçimleri dahil), sekme ve satır başıyla başlayan hücrelerin başına kesme işareti eklenir (OWASP CSV injection). Dosya adı yalnızca tarih aralığıdır. Dosya önbellekte oluşturulur, paylaşım sayfası kapanınca silinir; oturum, anahtar ya da e-posta yazılmaz.
- **Bağımlılık:** `expo-file-system` (yeni `File`/`Paths` API) ve `expo-sharing`, ikisi de Expo SDK 58 sürümü, MIT. `expo-sharing` yapılandırma eklentisi eklenmedi: yalnızca başka uygulamadan paylaşım almayı (iOS paylaşım uzantısı, uygulama grubu) açar, dışa paylaşım için gerekmez.
- **Test:** `analysis.test.ts` (7), `ledgerFlows.test.tsx` analiz ve CSV senaryoları.

## ADR-046 — Faz 3 uçtan uca testi mobil veri katmanıyla, gerçek HTTP üzerinden · Kabul
- **Bağlam:** Kabul §9 rakamların yerel Supabase'te uçtan uca doğrulanmasını ister. SQL testleri RPC'leri doğrudan çağırır; ekranın kullandığı istemci kodu (`mobile/src/data`) ise yalnızca birim testinde sahte istemciyle sınanıyordu.
- **Karar:** `supabase/tests/phase3-http.test.ts`, GoTrue'da sentetik e-postayla kayıt olur ve mobil uygulamanın kendi işlevlerini (`completeOnboarding`, `createWallet`, `saveIncomeSource`, `saveCommitment`, `postDraft`, `correctTransaction`, `fetchAllInRange`, `buildCycleContext`) gerçek PostgREST'e karşı çalıştırır; sonra `evaluateCycle` çıktısını defterle karşılaştırır. Kapsam: 30.000 gelir / 12.000 kira / 3.000 harcama, tekrar denemede çift kayıt yok, geçersiz düzeltme tümden geri alınır, düzenleme ters kayıt + yeni kayıt, kart borcu ödemesi gider değil, elle kur kaydı tercih değişince değişmez, başka kullanıcı göremez/yazamaz/düzeltemez. Service role kullanılmaz; ortam değişkenleri yoksa atlanır (`npm run test:db:http` verir).
- **Sonuç:** Vitest, mobil kaynakları React Native'e dokunmadan içe aktarabildiği için ek araç gerekmedi; `mobile/src/data` saf TypeScript ve `@supabase/supabase-js` dışında bağımlılık almaz kuralı bununla korunur.

## ADR-047 — Büyük yazı boyutu, sekme etiketi sınırı, Bugün dökümü ve tutar girişinin sabit konumu · Kabul
- **Bağlam:** iPhone 17 Simulator'da erişilebilirlik yazı boyutunda (`accessibility-large`) üç sorun görüldü: satır etiketi ile tutar yan yana sıkışıp "Harcanabil/ir", "₺5.000,0/0" diye satır ortasından bölünüyordu; sekme etiketleri taşıyordu; Bugün'deki "Bu dönem neden bu kadar?" dökümünün satırları toplandığında altındaki "Serbest" tutarını vermiyordu (bugünkü harcama ve birikim/diğer ödemeler satırı yoktu). Ayrıca hızlı eklemede etki kartı tuş takımının üstündeydi; ilk rakamla kart büyüyünce tuşlar parmağın altından kaydı ve 1000 yerine 1888 girildi.
- **Karar:**
  - `theme/textScale.ts`: yazı ölçeği 1,3 ve üstündeyken (iOS'un erişilebilirlik dışı en büyük boyutu ≈1,35 ve erişilebilirlik boyutları) satır değeri etiketin altına, tam genişlikte iner (`Row`), Bugün'deki iki tahmin kartı alt alta dizilir. Ekran okuyucu için satır tek öğe olarak kalır.
  - Sekme etiketi `maxFontSizeMultiplier` 1,2 ile sınırlanır: sekme çubuğu sabit yükseklikte bir gezinme öğesidir; iOS'un kendi sekme çubuğu da etiketi büyütmez, uzun basışta büyük önizleme gösterir. Simgeler ve ekran okuyucu etiketi değişmez.
  - Döküm motorun çıktılarından türetilir (`cashBreakdown`): nakit + beklenen gelir − kalan faturalar − ayrılan (birikim ve diğer yükümlülükler) + bugünkü harcama = serbest (`cashCapacityAfterToday + spentToday`). Sıfır olan "ayrılan" ve "bugünkü harcama" satırları gizlenir. Eşitlik testlidir.
  - Etki kartı tuş takımının altına taşındı; tuş takımının üstündeki öğelerin yüksekliği tutar girildikçe değişmez (tutar tek satıra sığdırılır).
  - `AmountField`: `inputMode` kaldırıldı; iOS'ta `keyboardType`'ı geçersiz kılıp negatif bakiye girilecek alanlarda eksi işareti olmayan klavye açıyordu.
  - `Screen`: `KeyboardAvoidingView` yerine ScrollView'un iOS'a özgü `automaticallyAdjustKeyboardInsets` ayarı. KeyboardAvoidingView konumunu üst öğeye göre ölçtüğünden yerel başlıklı ekranlarda başlık yüksekliği kadar eksik boşluk bırakıyor, odaklanan alan (Yeni cüzdan → bakiye) klavyenin altında kalıyordu. Android'de önceki davranış da kaçınma yapmıyordu (`behavior` tanımsızdı); orada pencere yeniden boyutlanır.
  - Bölümlü seçim etiketleri (`Segmented`) kesilmez, tek satırda küçülerek sığar ("Transfer" büyük yazıda "Tra…" oluyordu).
- **Test:** `textScale.test.tsx` (eşik, satır dizilimi, bölümlü seçim), `analysis.test.ts` (döküm eşitliği), `ledgerFlows.test.tsx` (döküm satırları ve sekme etiketi sınırı). Klavye ve tuş takımı davranışı iPhone 17 Simulator'da Release derlemesinde doğrulandı.

## ADR-048 — Küçük ekran ve %200 yazı denetimi: esnek ızgara, büyük yazıda alt alta satırlar, adım değişince başa kaydırma, iOS'ta Türkçe sistem metinleri · Kabul
- **Bağlam:** Faz 3 kapanış denetimi iPhone SE (3. nesil) simülatöründe yapıldı: 375×667 pt, iOS 26.1, tr-TR, açık ve koyu tema; büyük yazı için `accessibility-extra-extra-extra-large` (uygulama sınırı `textScaling.max` = 2,0, yani %200). Jest düzeni ölçmediği için bu sorunların hiçbiri testlerde görünmüyordu.
- **Karar:**
  - `DayPicker`: yüzde genişlik (%12,29) yerine yedişerli satırlar ve `flex: 1` hücreler. SE'de hücre 41 pt'den ≈44 pt'ye çıktı, ızgaranın sağındaki ≈23 pt boşluk kalktı; son satır görünmez, ekran okuyucudan gizli dolgu hücreleriyle tamamlanır.
  - `Screen` `scrollToTopKey` alır; değişince kaydırma animasyonsuz en üste döner. Onboarding adımı ve kurulumun adım/form anahtarı buna bağlı: 2. adım önceki kaydırma konumunda açılıp "Adım 2/2" başlığını, sabit gider eklendikten sonra yeni form "Eklenenler" listesini gizliyordu.
  - Büyük yazıda (`useStackedLayout`, ölçek ≥ 1,3) yan yana duran etiket ve tutarlar alt alta dizilir: son kayıt ve Geçmiş satırı (`TransactionRow`), cüzdan satırı, Analiz bütçe satırı (`PlanRow`) ve kategori satırı, Bugün'deki "Cüzdanlar / Geçmiş" düğmeleri. Önceden başlık "Çocuk o…" kadar kısalıyor, rozet "Harc/anab/ilir" ve düğme "Cüzdan/lar" diye bölünüyor, Analiz'de "Sabit ödemeler" etiketi sıfır genişliğe itilip hiç görünmüyordu.
  - Normal boyutta da etiketler `flex: 1` (taban 0) yerine doğal genişliğinde kalır (`flexGrow`/`flexShrink`), tutar sığmazsa alt satıra iner ve sağa yaslanır: hızlı ekleme etki satırı büyük tutarda "Bugü/n/kalan" diye bölünüyordu.
  - Gelgit grafiği: eksen etiketleri sığmayınca alt satıra geçer (%200'de üst üste biniyordu). Günlük değerler tablosu normal boyutta sütun aralığıyla ve tek satırda küçülen hücrelerle (SE'de Gerçek/Plan sütunları bitişiyordu), büyük yazıda her gün için başlıklı blok olarak gösterilir. Ekran okuyucu etiketi değişmedi.
  - Metin: sayı ile "gün" arasında bölünmez boşluk (`onboarding.cycle.range`, `analysis.current`); plan formunda gün uyarısı plana özgü (`plan.form.dayRequired`; önce onboarding'in "Önce maaş gününü seç." metni çıkıyordu); silme açıklamasında Türkçe tırnak.
  - iOS yerelleştirmesi: `CFBundleAllowMixedLocalizations` ve Expo `locales: { tr }` (`mobile/locales/tr.json`, yalnızca uygulama adı). Yalnızca İngilizce yerelleştirme bildiren uygulamada Türkçe cihazda bile UIKit yüzeyleri İngilizceydi; artık metin menüsü "Yapıştır / Seç / Tümünü Seç" (SE'de doğrulandı). Kullanıcı metinleri yine `src/i18n` kataloğundan gelir; bu, çeviri altyapısı değildir (ADR-028).
  - Sayı klavyesinin üstündeki düğme: React Native bu çubuğu kendi çeviri paketinden (`RCTLocalizedString`) etiketler ve pakette Türkçe yok; yerelleştirme ayarından sonra da "Done" kaldı. `TextField`, `returnKeyType="done"` olan alanlarda `inputAccessoryViewButtonLabel` olarak katalogdaki "Bitti"yi verir (çağıran kendi etiketini verebilir).
  - Düzenleme kaydedilince form kapanırken bir an "Bu kayıt zaten düzeltildi ya da silindi" uyarısı görünüyordu: kaydetme, ekran kapanmadan önce önbelleği yeniler ve asıl kayıt artık düzeltilmiş görünür. `add` ekranı açılışta düzenlenebilir bulduğu kaydı hatırlar ve ekran açık kaldıkça formu gösterir. İşaret efektte değil çizim sırasında ve koşullu konur (React'in "önceki çizimden bilgi saklama" kalıbı); `react-hooks/set-state-in-effect` kuralı efektte durum yazmayı reddediyor. Düzeltilmiş kayıt yeniden açılırsa uyarı yine çıkar; başka bir cihazdan düzeltilmiş kayda ikinci düzeltmeyi sunucu `PT409` ile reddeder. Demo kaydının kare kare incelenmesinde bulundu.
  - `test:db:pg` betiği hazırlığı TCP üzerinden sorar: Postgres imajının ilk kurulumda açıp kapattığı, yalnızca Unix soketinde dinleyen geçici sunucu soket üzerinden "hazır" görünüyor, ardından gelen sorgu yeniden başlatmanın arasına düşüyordu (makine derleme yükündeyken görüldü).
- **Bilerek değiştirilmeyenler:** bölümlü seçimde uzun etiketin küçülmesi (ADR-047), yerel başlık metninin büyümemesi (iOS davranışı), sekme etiketi sınırı 1,2.
- **Doğrulanamayan:** VoiceOver iOS Simulator'da yok; okuma sırası ve odak gerçek cihazda denenmedi. Erişilebilirlik etiketleri, rolleri ve durumları jest testlerinde iddia edilir.
- **Test:** `dayPicker.test.tsx` (2), `screen.test.tsx` (+1), `i18n.test.ts` (+2), `appConfig.test.ts` (3), `textField.test.tsx` (+2, "Bitti"), `ledgerFlows.test.tsx` "küçük ekran ve büyük yazı" (3) ve düzenleme sonrası uyarı (1; düzeltme olmadan düştüğü görüldü), `financeFlows.test.tsx` (gün uyarısı). Düzen SE'de Release derlemesinde açık/koyu ve %200 yazıda yeniden doğrulandı.

## ADR-049 — Kart taksiti dönemlere dağıtılır (2026-12-24)

- **Karar:** Kartla giderde 1–12 taksit seçilir. Defterde alışverişin tamamı kart borcudur; dönem hesabında ilk taksit alışveriş gününün harcaması, kalanlar vadelerinin düştüğü dönemin sabit gideridir. İlk vade, alışverişin girdiği ekstreden sonraki son ödeme günü olarak önerilir; kartın günleri yoksa bir ay sonrası.
- **Neden:** Tutarın tamamını ilk güne yazmak günlük tutarı yanlış düşürür; hiç yazmamak borcu gizler.
- **Test:** `plannerRules.test.ts`, `plannerFlows.test.tsx` (önizleme = kayıttan sonraki Bugün).

## ADR-050 — Veri indirme ve hesap silme RPC ile, Edge Function olmadan (2026-12-24)

- **Karar:** `export_my_data()` çağıranın yetkisiyle, `delete_my_account()` definer olarak çalışır. Silme, belirteçteki `amr` alanında son 10 dakikaya ait parola kanıtı ister; uygulama parolayı yeniden sorar. Kullanıcının grup payı "Eski üye" olarak kalır, sahiplik en uygun üyeye geçer, kimsenin görmediği grup silinir.
- **Neden:** Service role anahtarı taşıyan ek bir sunucu parçası gerekmiyor; silme tek işlemde biter ya da hiç olmaz.
- **Test:** `release.test.ts`, gerçek GoTrue ile `release-http.test.ts`. HTTP testi, indirme dosyasında e-posta olmadığını buldu; ayrı migration ile eklendi.

## ADR-051 — Uygulama kilidi ve hatırlatıcılar cihazda (2026-12-24)

- **Karar:** Kilit isteğe bağlıdır ve hesaba bağlı saklanır; 30 saniyelik tolerans vardır; açıp kapatmak kimlik ister; iOS'ta açık pencerelerin de üstünü örter. Hatırlatıcılar yerel bildirimdir: push yetkisi istenmez, kullanıcının seçtiği tek saatte gelir (sessiz saat ayarı gerekmez), tutar varsayılan gizlidir, en çok 60 bildirim ve 90 gün planlanır, çıkışta silinir.
- **Sınır:** 90 gün uygulama açılmazsa yeni bildirim kurulmaz; ekranda söylenir.

## ADR-052 — Yasal metinler, 18 yaş ve kabul kaydı (2026-12-24)

- **Karar:** Metinler belge oldukları için `tr.ts` yerine `src/legal/documents.ts` içinde, tarih sürümlüdür. Kayıtta yalnızca Kullanım Koşulları ve 18 yaş beyanı onaylanır; aydınlatma metni ayrı sunulur, rıza gibi onaylatılmaz. Sürümler sunucuda saklanır. Veri sorumlusunun bilgileri uydurulmaz: ortamdan gelir, eksikse geliştirme sürümü bunu açıkça söyler.
- **Durum:** Hukukçu incelemesi yapılmadı; uyumluluk iddia edilmez.

## ADR-053 — Mağaza derlemesi eksik ayarla başlamaz (2026-12-24)

- **Karar:** `TEMPO_RELEASE=1` derlemesi `mobile/release/requirements.js` kurallarından geçer: kimlik, HTTPS sunucu, sunucu yetkili olmayan anahtar, yayıncı bilgileri, herkese açık sayfa, incelenmiş metin sürümü. Bu sürümde yerel ağ izni kapanır. Android yedeği kapalı, gereksiz izinler engelli; iOS gizlilik bildirimi Expo/React Native paketlerinin gerekçelerini birleştirir.
- **Test:** `release.test.ts` (mobil), `expo config --type introspect`.

## ADR-054 — İlk sürüm kapsamı (2026-12-24)

- **Karar:** Çevrimdışı kayıt, realtime, push, Apple/Google ile giriş, fiş eki, otomatik kur ve gelişmiş raporlar ilk sürümde yok.
- **Neden:** Her biri ücretli hesap, dış hizmet ya da ayrı bir eşitleme tasarımı ister; yarım sunmak yerine arayüzde hiç gösterilmez. Grup ekranı açılınca ve elle yenilenince güncellenir.

## ADR-055 — Arayüz baştan: yeni tasarım yönü Ritim (2026-12-25)

- **Bağlam:** Ürün sahibi arayüzün, grafiklerin ve logonun baştan yapılmasını istedi. ADR-025'teki Gelgit kimliğinin yerini alır; tek token kaynağı, iki tema ve kontrast denetimi kuralları aynen sürer.
- **Karar:**
  - Fikir: her gün bir vuruş. Bugün ekranının üstü tempoya göre renk alan bir alandır (gök: planda, safran: hızlı, nar: bütçe yetmiyor) ve dönemin her günü bir çubuktur. Çubuk fikri arşivdeki Metronom yönünden gelir; palet, yazı ve yerleşim yenidir.
  - Token kaynağı `design/tokens/ritim.tokens.json` (60 rol, 112 kontrast çifti). Yazı: Barlow ve Barlow Condensed.
  - Logo: üç çubuktan oluşan T (2026-12-26'da değişti, ADR-056). Slogan: "Harcamanın temposunu tut."
  - Listeler kartsız; kart yalnızca grafik ve özet için. Sekme çubuğu yüzmez, alta oturur.
  - Grafikler `components/charts/` altında yeniden yazıldı; `TideChart` ve `GoalVessel` kaldırıldı. Takvimde su dolgusu yerine ince nakit çubuğu var.
  - Motora iki okuma işlevi eklendi: `dailyRhythm` ve `weekdayAverages`. İkisi de `evaluateCycle` toplamlarını günlere böler, yeni kural getirmez.
- **Neden:** Su eğrisi "param nereye iner" sorusunu gösteriyordu; ürünün asıl sorusu "hangi tempoda harcıyorum". Günlük çubuk bunu doğrudan çizer.
- **Alternatifler:** Gelgit'i yalnızca yeni renklerle tazelemek (istek baştan yapılmasıydı); Metronom'u olduğu gibi almak (fontu ₺ denetiminden geçmiyordu).
- **Test:** `rhythm.test.ts` (9), güncellenen mobil akış ve düzen testleri, `check-tokens.mjs`.

## ADR-056 — Logo, karşılama ekranı ve düğmeler (2026-12-26)

- **Bağlam:** Ürün sahibi karşılama ekranını, logoyu ve "Kayıt ol / Giriş yap" düğmelerini beğenmedi; güzel bir logonun sloganla birlikte öne çıktığı, yenilikçi bir ekran istedi.
- **Karar:**
  - Logo sarkaç gibi sallanan bir T'dir: üst çizgi askı, gövde kol, uçtaki daire para. Uygulama simgesi gök zeminlidir.
  - Karşılama ekranında logo dev boydadır ve hareketlidir (`SwingingMark`). Açılışta bir kez salınıp sakinleşir. Parmakla tutulur, çekilir ve bırakılır; salınımın genişliği zemini gökten safrana, sonra nar rengine çevirir. Renk geçişleri dardır; geniş geçişte gök ile safran arası hakiye dönüyordu. Slogandaki "tempoyu tut" böylece ekranda yapılabilir. Hareket azaltma açıksa kendiliğinden sallanmaz.
  - Düğmeler hap biçiminde ve 56 pt'dir. Karşılamada yan yanadır, ikisi de doludur (mürekkep ve beyaz). Giriş ve kayıt ekranlarında diğerine geçiş çerçeveli düğmedir. Eylemin adı her yerde "Kayıt ol"dur ("Hesap oluştur" kalktı).
  - Karşılamadaki "Geliştirme sürümü" notu kaldırıldı; sunucu bilgisi Ayarlar'da duruyor.
- **Neden:** Önceki işaret T'den çok "iTi" gibi okunuyordu ve çubukları bir şey anlatmıyordu. Sarkaç; ad, slogan ve üründeki tempo renklerini tek çizimde birleştirir.
- **Alternatifler:** Örnek bütçeyle çalışan bir karşılama (yazıldı ve denendi; markayı geri plana attığı için bırakıldı); marka adındaki T'yi sallamak (kol harflerin üstünden geçiyordu).
- **Test:** `swingingMark.test.tsx` (ölçü, tutma, hareket azaltma), `flows.test.tsx` karşılama testi.

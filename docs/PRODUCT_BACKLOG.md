# Ürün iş listesi (gelecek fikirler)

Bu dosya **yalnızca belgedir**. Buradaki maddelerin hiçbiri uygulanmadı ve bu oturumlarda uygulanmayacak. Her madde ilgili faza geldiğinde ayrı karar (DECISIONS.md) ve kullanıcı onayıyla ele alınır. Zamanlama [ROADMAP.md](ROADMAP.md) içindedir; buradaki "önerilen yer" yalnızca öneridir.

Ortak kurallar her madde için geçerlidir:

- Ücretli hizmet, hesap, abonelik ya da barındırılan altyapı **önce kullanıcı onayı** ister.
- Finansal veri üçüncü taraf yapay zekâya gönderilmez (ADR-022). Geliştirme ve testte yalnızca sentetik veri kullanılır.
- Yasal uyumluluk (vergi, KVKK/GDPR, mağaza kuralları) doğrulanmadan iddia edilmez.
- Bir MCP ya da API "çalışıyor" denmeden önce o fazda gerçekten denenir ([MCP_SETUP.md](MCP_SETUP.md)).

## B1 — Merkezî kur API'si ve zamanlanmış yenileme

- **Ne:** Kurları uygulama değil sunucu çeker. Zamanlanmış bir iş (ör. Supabase Edge Function + zamanlayıcı) güvenilir bir kaynaktan kurları alır, `fx_rates` benzeri bir tabloya kaynak, gözlem zamanı ve tazelik bilgisiyle yazar. İstemciler yalnızca bu tabloyu okur.
- **Neden:** Her cihazın ayrı ayrı dış API'ye gitmesi hem anahtar sızıntısı riski hem de tutarsız değerleme demektir. Motor tarafı hazır: `fx.ts` zaman damgası doğrulaması, tazelik sınıflaması ve kayıt anı kuru (ADR-029, Faz 2.1 düzeltmeleri).
- **Bağımlılık:** Barındırılan Supabase projesi (ADR-008, onay bekliyor). Kur sağlayıcının kullanım koşulları ve ücreti. SQL tarafında ters yön dönüşüm (`convert_minor` ters) bu işle birlikte gelir (DECISIONS: Faz 3'e ertelendi).
- **Açık sorular:** Sağlayıcı (merkez bankası verisi mi, ticari API mi), yenileme sıklığı, hafta sonu/tatil davranışı, kaynak kesintisinde gösterilecek "eski kur" uyarısı.
- **Önerilen yer:** Faz 3 sonu ya da Faz 4 (çok para birimli cüzdanlarla birlikte).

## B2 — Tarihsel işlem kurları ve güncel gösterge değerleme

- **Ne:** Her yabancı para işlemi, kaydedildiği andaki kurla saklanır (değişmez, muhasebe değeri). Raporlarda ayrıca "bugünkü kurla gösterge değer" ayrı etiketle gösterilir; ikisi asla karıştırılmaz.
- **Neden:** ADR-029 ayrımı (anlık kayıt / kaydedilmiş / gösterge) arayüze taşınmalı; kullanıcı "o gün ne ödedim" ile "bugün kaç eder" sorularını ayrı görebilmeli.
- **Bağımlılık:** B1. Motor: `bookConversion`, `valueHoldings` (mevcut, testli).
- **Önerilen yer:** Faz 4.

## B3 — Altı arayüz dili

- **Diller:** Türkçe (mevcut), İngilizce, Basitleştirilmiş Çince, Hintçe, İspanyolca, Arapça.
- **Ne:** Anahtarlı katalog (ADR-028) zaten var; diğer dillerin katalogları, çoğul kuralları, Arapça için RTL düzen ve Arapça-Hint rakamları, Devanagari ve Çince glif doğrulaması.
- **Kısıt:** Profesyonel çeviri ve anadili konuşan inceleyici. Çeviri hizmetine gerçek kullanıcı verisi gönderilmez. Seçilecek fontlar `check-font-glyphs.mjs` denetiminden geçmeli.
- **Bugünkü durum:** Ayarlar ve onboarding'de diğer diller "V2" rozetiyle devre dışı görünür; seçilemez.
- **Önerilen yer:** V2-i18n sürümü ([ROADMAP.md](ROADMAP.md)).

## B4 — Seyahat bütçeleri ve yabancı para harcamaları

- **Ne:** Tarih aralıklı seyahat bütçesi (ör. "Roma, 5 gün"), seyahat para biriminde harcama girişi, ana para birimine kayıt anı kuruyla çevrim, seyahat sonunda özet.
- **Bağımlılık:** B1, B2; Faz 3 cüzdan ve işlem ekranları; grup harcamaları (Faz 5) ile birlikte ortak seyahat senaryosu.
- **Önerilen yer:** Faz 6 ya da V2; ayrıca önceliklendirilir.

## B5 — Fiş tarama ve OCR

- **Ne:** Fiş fotoğrafından tutar, tarih, satıcı ve KDV alanlarının önerilmesi; kullanıcı onaylamadan kayıt oluşmaz.
- **Gizlilik:** Öncelik cihaz üstü OCR (iOS Vision, Android ML Kit). Fiş görüntüsü ya da metni üçüncü taraf yapay zekâya gönderilmez (ADR-022). Görüntünün saklanıp saklanmayacağı kullanıcı seçimi olmalı.
- **Önerilen yer:** V2+ (ROADMAP "Sonraki sürümler").

## B6 — Ülkeye özel Tax Free tahmini ve iade takibi

- **Ne:** Yurt dışı alışverişte ülkenin kurallarına göre olası KDV iadesinin **tahmini** ve iade başvurularının durum takibi (beklemede, onaylandı, ödendi).
- **Kısıt:** Kurallar ülkeye, eşiğe ve aracı şirkete göre değişir ve sık güncellenir. Uygulama yalnızca tahmin gösterir; kesinlik ya da yasal uygunluk iddia etmez. Kural verisi kaynağı ve güncelleme sorumluluğu ayrıca belirlenmeli.
- **Bağımlılık:** B4, B5.
- **Önerilen yer:** V2+; hukuki görüş sonrası.

## B7 — Diğer seyahat özellikleri

Her biri ayrı madde olarak önceliklendirilecek; tek pakette yapılmayacak. Adaylar: seyahat öncesi bütçe planlayıcı, günlük seyahat temposu (mevcut tempo hesabının seyahate uyarlanması), seyahat sonrası ortak harcama hesaplaşması (Faz 5 borç sadeleştirmesiyle), çevrimdışı giriş ve sonradan eşitleme.

## B8 — Profesyonel tanıtım videoları

- **Ne:** Mağaza ve tanıtım için videolar. Görüntüler **gerçek Tempo ekranlarından** (simülatör/cihaz kaydı, `mobile/screenshots/`) gelir; uygulamada olmayan bir özellik gösterilmez.
- **Araç adayları:** Google Flow / Veo (ara plan ve geçişler), seslendirme araçları, Adobe Premiere Pro ve uygun diğer Adobe araçları (ör. After Effects, Audition).
- **Kısıt:** Bu araçların çoğu ücretli ya da kredi harcar: kullanım öncesi onay. Ekranlarda yalnızca sentetik veri. Müzik ve ses lisansları belgelenir.
- **Önerilen yer:** Faz 8 (yayın hazırlığı).

## B9 — MCP ve API entegrasyonlarının doğrulanması

İlgili faz geldiğinde, o fazın kullanacağı her MCP sunucusu ve API gerçekten denenir ve sonuç [MCP_SETUP.md](MCP_SETUP.md)'ye yazılır (ör. Supabase MCP barındırılan projede, tasarım araçları görsel turda, video araçları Faz 8'de). Denenmemiş bağlantı "çalışıyor" diye belgelenmez.

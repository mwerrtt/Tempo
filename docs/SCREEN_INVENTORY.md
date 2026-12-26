# Ekran Envanteri

> Tür: **E** tam ekran · **S** alt sayfa (bottom sheet) · **M** modal · **Y** yığın (stack) içi ekran.
> Her ekran için dört durum zorunludur: yükleniyor (iskelet), hata (yeniden dene), boş (yönlendiren boş durum), başarı.
> Gereksiz ekran üretmemek için kısa işlemler alt sayfadır (şartname §19).

## Navigasyon

Alt sekme çubuğu (5 öğe): **Bugün** (ana ekran) · **Analiz** · **+** (Hızlı Ekle, ortada) · **Gruplar** · **Hedefler**.
Borçlar, takvim, cüzdanlar ve ayarlar: ana ekrandaki kısayollar + profil menüsü. Takvim ayrıca ana ekrandaki "yaklaşan ödemeler" bölümünden açılır.

> Değerlendirme: Takvim ana ekranın "yaklaşanlar" bölümüyle güçlü bağlı olduğu için sekme yerine ana ekrandan erişilir; kullanım verisi takvimin sık açıldığını gösterirse "Analiz" ile yer değiştirmesi değerlendirilecek (bkz. DECISIONS.md ADR-012).

## Uygulama durumu (2026-12-24)

Aşağıdaki tablo ilk tasarım envanteridir. Uygulamada farklı olanlar: onboarding 2 adım ve atlanabilir kurulum (#3); Apple/Google girişi yok (#4); senaryo simülasyonu ayrı ekran değil, hızlı eklemedeki etki önizlemesi (#31); bildirim merkezi yok, Hatırlatıcılar ayarı var (#32); takvim yalnızca ay görünümü (#18); taksitler kart ekranında değil, işlem ayrıntısında, Bugün'de ve takvimde (#16). Eklenen ekranlar: Verilerim, Hatırlatıcılar, yasal metinler, gruba katılma.

## Ekranlar

| # | Ekran | Tür | Amaç / içerik | Faz | Gelgit önizleme |
|---|---|---|---|---|---|
| 1 | Splash | E | Logo, oturum kontrolü | 2 | Tel çerçeve |
| 2 | Karşılama | E | Sallanan logo, slogan, "Kayıt ol", "Giriş yap" (ADR-056) | 2 | Tel çerçeve |
| 3 | Onboarding adımları | Y | Akış 1 (8 adım, her biri atlanabilir) | 2 | **Yüksek** · `onboarding` |
| 4 | Giriş | E | E-posta/şifre; yapılandırılmışsa Apple/Google | 2 | Tel çerçeve |
| 5 | Kayıt | E | E-posta, şifre, hitap | 2 | Tel çerçeve |
| 6 | Şifre sıfırlama | S | E-posta → bağlantı | 2 | Tel çerçeve |
| 7 | Kilit ekranı | M | Biyometrik doğrulama | 2 | Tel çerçeve |
| 8 | **Bugün (ana ekran)** | E | Bugün harcanabilir, tempo, gerçek nakit, dönem özeti, yaklaşanlar, hedef özeti, son işlemler, öneri | 3–4 | **Yüksek** · `today` + `balance` (alt sayfa) |
| 9 | **Hızlı Ekle** | S | Tutar, kategori çipleri, kaydet; genişletince tüm alanlar; gider/gelir/transfer geçişi | 3 | **Yüksek** · `quickadd` |
| 10 | Gelir ekle | S | Hızlı Ekle'nin gelir modu (gelir kaynağı eşleme) | 3 | Tel çerçeve |
| 11 | Transfer | S | Kaynak/hedef cüzdan, kur (farklı para birimi) | 3 | Tel çerçeve |
| 12 | İşlem geçmişi | Y | Arama, filtre (tarih, kategori, cüzdan, etiket), gruplu liste | 3 | Tel çerçeve |
| 13 | İşlem ayrıntısı | S | Tüm alanlar, ek, düzenle/sil, ters kayıt bağlantısı | 3 | Tel çerçeve |
| 14 | Kategoriler | Y | Liste, alt kategori, oluştur/düzenle/arşivle, sınıf (sabit/değişken/isteğe bağlı) | 3 | Tel çerçeve |
| 15 | Cüzdanlar | Y | Cüzdan listesi, bakiyeler, arşiv | 3 | **Yüksek** · `wallets` |
| 16 | Kredi kartları | Y | Limit, kullanılan, ekstre, son ödeme, taksit yükümlülükleri | 3 | Tel çerçeve |
| 17 | Harcama planı | Y | Dönem planı: gelir, yükümlülükler, birikim, serbest havuz; kategori bütçeleri; tempo eşikleri | 4 | Tel çerçeve |
| 18 | Finansal takvim | Y | Ay/hafta/gün görünümü, gerçek/planlı ayrımı, gün ayrıntısı (S) | 6 | **Yüksek** · `calendar` |
| 19 | Analiz | E | Dönem karşılaştırma, kategori dağılımı, nakit akışı, oranlar; grafikten işleme geçiş | 3 | **Yüksek** · `month` + `categories` |
| 20 | Borçlar ve alacaklar | Y | İki sekme (alacaklarım / borçlarım), durum rozetleri | 5 | **Yüksek** · `debts` |
| 21 | Borç ayrıntısı | Y | Geçmiş, taksitler, ödeme ekle (S), vade uzat (S), kapat | 5 | Tel çerçeve |
| 22 | Grup listesi | E | Gruplar, net bakiye özeti, arşiv | 5 | Tel çerçeve |
| 23 | Grup ayrıntısı | Y | Giderler, bakiyeler, etkinlik, bütçe, üyeler | 5 | **Yüksek** · `group` |
| 24 | Grup oluştur | S | Ad, tür, para birimi; isteğe bağlı alanlar genişletilir | 5 | Tel çerçeve |
| 25 | Grup daveti | M | Davet oluştur/paylaş/iptal; gelen davet onayı | 5 | Tel çerçeve |
| 26 | Grup gideri oluştur | S | Akış 5 | 5 | Tel çerçeve |
| 27 | Hesaplaşma | Y | Sadeleştirilmiş/ikili borçlar, ödeme kaydı, onay | 5 | Kısmi · `group` (sadeleştirilmiş transferler; ödeme kaydı/onay yok) |
| 28 | Hedefler | E | Hedef listesi, toplam gereksinim, kapasite uyarısı | 6 | **Yüksek** · `goals` |
| 29 | Hedef oluştur | S | Akış 8 | 6 | Tel çerçeve |
| 30 | Hedef ayrıntısı | Y | İlerleme, katkılar, olasılık, öneriler | 6 | Tel çerçeve |
| 31 | Senaryo simülasyonu | S | Akış 9 | 6 | Tel çerçeve |
| 32 | Bildirimler | Y | Bildirim merkezi + tercihler kısayolu | 6 | Tel çerçeve |
| 33 | Profil | Y | Hitap, para birimi, dönem ayarları | 2 | Tel çerçeve |
| 34 | Ayarlar | Y | Tema, bildirim tercihleri ve sessiz saatler, dil | 2 | **Yüksek** · `settings` (tema seçimi çalışır) |
| 35 | Güvenlik | Y | Biyometrik kilit, oturumlar, şifre değiştir | 2 | Tel çerçeve |
| 36 | Gizlilik | Y | Veri işleme özeti, izinler, analiz rızası | 7 | Tel çerçeve |
| 37 | Veri dışa aktarma | S | CSV/JSON indirme | 7 | Tel çerçeve |
| 38 | Hesap silme | M | Akış 11 | 7 | Tel çerçeve |

## Gelgit önizleme kapsamı (Faz 1, arşiv)

> Önizleme eski tasarım yönünü gösterir. Uygulamanın güncel tasarımı Ritim'dir (ADR-055).

Bağımsız önizleme: [design/preview/index.html](../design/preview/index.html) (çalıştırma ve parametreler: [DESIGN_SYSTEM.md §12](DESIGN_SYSTEM.md#12-arşiv-önizlemesi)). "Galeri"de tüm yüksek doğruluklu ekranlar açık ve koyu temada yan yana; "Envanter" görünümü bu tablonun 38 ekranını, yüksek doğruluklu olanları açılabilir, diğerlerini tel çerçeve olarak gösterir.

- **Yüksek doğruluk:** 10 ekran tam, 1 ekran kısmi (#27) + Bugün'e bağlı bakiye/döküm alt sayfası. Hepsi açık ve koyu temada, aynı sentetik veriyle.
- **Tel çerçeve:** kalan 27 ekran; Faz 2–7'de tasarlanacak. Önizlemede bunlara giden kontroller devre dışıdır ve "Faz N" etiketi taşır.
- Rakamlar motordan üretilir (`design/tools/preview-data.test.ts`); ekranda elle yazılmış tutar yoktur.
- Bilinen sınır: 320 pt genişlikte takvim hücreleri 38 pt (WCAG 2.5.8'in 24 px ölçütünü geçer, HIG'in 44 pt önerisini geçmez). Faz 2'de dar ekranda takvim hafta/liste görünümüne geçer.

## Bileşen düzeyinde notlar

- **Hızlı Ekle** tüm uygulamanın en kritik bileşenidir: tek elle kullanım, büyük tutar alanı, Türkçe sayı klavyesi (virgül ondalık).
- Ana ekranda "kart yığını" yerine tek bir **odak alanı** (bugün harcanabilir + tempo) ve altında ikincil bölümler.
- Boş durumlar yönlendirir: ör. "Henüz grup yok — bir tatil ya da ev gideri için grup kur."

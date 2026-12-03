# Ekran Envanteri

> Tür: **E** tam ekran · **S** alt sayfa (bottom sheet) · **M** modal · **Y** yığın (stack) içi ekran.
> Her ekran için dört durum zorunludur: yükleniyor (iskelet), hata (yeniden dene), boş (yönlendiren boş durum), başarı.
> Gereksiz ekran üretmemek için kısa işlemler alt sayfadır (şartname §19).

## Navigasyon

Alt sekme çubuğu (5 öğe): **Bugün** (ana ekran) · **Analiz** · **+** (Hızlı Ekle, ortada) · **Gruplar** · **Hedefler**.
Borçlar, takvim, cüzdanlar ve ayarlar: ana ekrandaki kısayollar + profil menüsü. Takvim ayrıca ana ekrandaki "yaklaşan ödemeler" bölümünden açılır.

> Değerlendirme: Takvim ana ekranın "yaklaşanlar" bölümüyle güçlü bağlı olduğu için sekme yerine ana ekrandan erişilir; kullanım verisi takvimin sık açıldığını gösterirse "Analiz" ile yer değiştirmesi değerlendirilecek (bkz. DECISIONS.md ADR-012).

## Ekranlar

| # | Ekran | Tür | Amaç / içerik | Faz |
|---|---|---|---|---|
| 1 | Splash | E | Logo, oturum kontrolü | 2 |
| 2 | Karşılama | E | Değer önerisi, "Başla", "Hesabım var" | 2 |
| 3 | Onboarding adımları | Y | Akış 1 (8 adım, her biri atlanabilir) | 2 |
| 4 | Giriş | E | E-posta/şifre; yapılandırılmışsa Apple/Google | 2 |
| 5 | Kayıt | E | E-posta, şifre, hitap | 2 |
| 6 | Şifre sıfırlama | S | E-posta → bağlantı | 2 |
| 7 | Kilit ekranı | M | Biyometrik doğrulama | 2 |
| 8 | **Bugün (ana ekran)** | E | Bugün harcanabilir, tempo, gerçek nakit, dönem özeti, yaklaşanlar, hedef özeti, son işlemler, öneri | 3–4 |
| 9 | **Hızlı Ekle** | S | Tutar, kategori çipleri, kaydet; genişletince tüm alanlar; gider/gelir/transfer geçişi | 3 |
| 10 | Gelir ekle | S | Hızlı Ekle'nin gelir modu (gelir kaynağı eşleme) | 3 |
| 11 | Transfer | S | Kaynak/hedef cüzdan, kur (farklı para birimi) | 3 |
| 12 | İşlem geçmişi | Y | Arama, filtre (tarih, kategori, cüzdan, etiket), gruplu liste | 3 |
| 13 | İşlem ayrıntısı | S | Tüm alanlar, ek, düzenle/sil, ters kayıt bağlantısı | 3 |
| 14 | Kategoriler | Y | Liste, alt kategori, oluştur/düzenle/arşivle, sınıf (sabit/değişken/isteğe bağlı) | 3 |
| 15 | Cüzdanlar | Y | Cüzdan listesi, bakiyeler, arşiv | 3 |
| 16 | Kredi kartları | Y | Limit, kullanılan, ekstre, son ödeme, taksit yükümlülükleri | 3 |
| 17 | Harcama planı | Y | Dönem planı: gelir, yükümlülükler, birikim, serbest havuz; kategori bütçeleri; tempo eşikleri | 4 |
| 18 | Finansal takvim | Y | Ay/hafta/gün görünümü, gerçek/planlı ayrımı, gün ayrıntısı (S) | 6 |
| 19 | Analiz | E | Dönem karşılaştırma, kategori dağılımı, nakit akışı, oranlar; grafikten işleme geçiş | 3 |
| 20 | Borçlar ve alacaklar | Y | İki sekme (alacaklarım / borçlarım), durum rozetleri | 5 |
| 21 | Borç ayrıntısı | Y | Geçmiş, taksitler, ödeme ekle (S), vade uzat (S), kapat | 5 |
| 22 | Grup listesi | E | Gruplar, net bakiye özeti, arşiv | 5 |
| 23 | Grup ayrıntısı | Y | Giderler, bakiyeler, etkinlik, bütçe, üyeler | 5 |
| 24 | Grup oluştur | S | Ad, tür, para birimi; isteğe bağlı alanlar genişletilir | 5 |
| 25 | Grup daveti | M | Davet oluştur/paylaş/iptal; gelen davet onayı | 5 |
| 26 | Grup gideri oluştur | S | Akış 5 | 5 |
| 27 | Hesaplaşma | Y | Sadeleştirilmiş/ikili borçlar, ödeme kaydı, onay | 5 |
| 28 | Hedefler | E | Hedef listesi, toplam gereksinim, kapasite uyarısı | 6 |
| 29 | Hedef oluştur | S | Akış 8 | 6 |
| 30 | Hedef ayrıntısı | Y | İlerleme, katkılar, olasılık, öneriler | 6 |
| 31 | Senaryo simülasyonu | S | Akış 9 | 6 |
| 32 | Bildirimler | Y | Bildirim merkezi + tercihler kısayolu | 6 |
| 33 | Profil | Y | Hitap, para birimi, dönem ayarları | 2 |
| 34 | Ayarlar | Y | Tema, bildirim tercihleri ve sessiz saatler, dil | 2 |
| 35 | Güvenlik | Y | Biyometrik kilit, oturumlar, şifre değiştir | 2 |
| 36 | Gizlilik | Y | Veri işleme özeti, izinler, analiz rızası | 7 |
| 37 | Veri dışa aktarma | S | CSV/JSON indirme | 7 |
| 38 | Hesap silme | M | Akış 11 | 7 |

## Bileşen düzeyinde notlar

- **Hızlı Ekle** tüm uygulamanın en kritik bileşenidir: tek elle kullanım, büyük tutar alanı, Türkçe sayı klavyesi (virgül ondalık).
- Ana ekranda "kart yığını" yerine tek bir **odak alanı** (bugün harcanabilir + tempo) ve altında ikincil bölümler.
- Boş durumlar yönlendirir: ör. "Henüz grup yok — bir tatil ya da ev gideri için grup kur."

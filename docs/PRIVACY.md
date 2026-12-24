# Gizlilik, KVKK ve GDPR

> **Önemli:** Bu belge hukuki görüş değildir ve uyumluluk iddiası içermez. Yayın öncesi bir KVKK/GDPR uzmanıyla doğrulanması gereken maddeleri listeler.

## 1. Veri envanteri

| Veri | Amaç | Kaynak | Saklama yeri | Hassasiyet |
|---|---|---|---|---|
| E-posta, kimlik doğrulama | Hesap | Kullanıcı | Supabase Auth | Kişisel veri |
| Hitap adı | Kişiselleştirme, grup içinde görünen ad | Kullanıcı | `profiles`, `group_members` | Kişisel veri |
| Gelir, harcama, bakiye, borç, hedef | Hizmetin kendisi | Kullanıcı | Postgres; cihazda yalnızca bellekte | Finansal veri (yüksek) |
| Borç ilişkisi kurulan kişi adları | Borç takibi | Kullanıcı (üçüncü kişiye ait) | `counterparties` | Üçüncü kişinin kişisel verisi |
| Grup giderleri | Ortak harcama | Grup üyeleri | Grup tabloları | Kişisel + finansal |
| Yasal metin sürümü ve zamanı | Kabulün kanıtı | Kayıt formu | `legal_acceptances` | Kişisel veri |
| Oturum teknik kayıtları (IP, cihaz türü) | Güvenlik | Otomatik | Supabase Auth | Kişisel veri |

Toplanmayanlar: konum, rehber, fotoğraf, reklam kimliği, kullanım analitiği, hata izleme servisi. Uygulamada bunlara dair kod ya da izin yoktur.

## 2. İlkeler (uygulamada)

- **Veri minimizasyonu:** profil e-posta tutmaz; grup üyeleri birbirinin kişisel verisini göremez.
- **Yapay zekâ:** finansal veri üçüncü taraf yapay zekâ servislerine gönderilmez. İleride eklenecek bir özellik bunu değiştirecekse önce ayrı ve açık onay gerekir.
- **Banka:** banka şifresi toplanmaz, doğrulanmamış banka entegrasyonu yoktur.
- **Bildirimler:** cihazda hazırlanır, sunucudan gönderilmez; tutar varsayılan olarak görünmez, borçta kişi adı hiç yazılmaz.
- **Uygulama kilidi:** biyometrik veri uygulamaya gelmez; yalnızca sonuç alınır.

## 3. KVKK (6698 sayılı Kanun) — doğrulanacak maddeler

| # | Madde | Durum |
|---|---|---|
| K1 | Veri sorumlusu kimliği (şirket/şahıs) belirlenmeli | Açık — ürün sahibine ait karar |
| K2 | Aydınlatma metni (md. 10): amaç, aktarım, toplama yöntemi, hukuki sebep, haklar | Yazıldı ve uygulamada (kayıtta ve Ayarlar'da); **hukukçu incelemesi bekliyor** |
| K3 | Hukuki sebep: sözleşmenin ifası (md. 5/2-c) çekirdek hizmet için. Analitik ve pazarlama yapılmadığından açık rıza istenmez; aydınlatma metni onay kutusuna bağlanmaz, ayrı sunulur | Uzman doğrulaması |
| K4 | **Yurt dışına aktarım (md. 9, 2024 değişikliği):** Sunucu Türkiye dışında olacak. Yeterlilik kararı yoksa standart sözleşme (Kurul'un ilan ettiği metin) imzalanıp **5 iş günü içinde Kurul'a bildirilmesi** gerekir | Kritik — yayın öncesi |
| K5 | VERBİS kaydı: 2025/1572 sayılı karara göre yıllık çalışan sayısı 50'den **ve** bilançosu 100 milyon TL'den az olan, ana faaliyeti özel nitelikli veri işlemek olmayanlar için istisna bildiriliyor (ikincil kaynaklardan okundu) | Hukukçu/mali müşavir doğrulayacak |
| K6 | İlgili kişi başvuruları (md. 11): erişim, düzeltme, silme, itiraz — 30 gün içinde yanıt | Uygulama içi veri indirme ve hesap silme var; diğer başvurular destek e-postasıyla |
| K7 | Veri güvenliği tedbirleri (md. 12) ve ihlal bildirimi (72 saat) | Teknik tedbirler SECURITY.md; ihlal prosedürü §7 |
| K8 | Üçüncü kişi verisi (borç kişileri, grup yer tutucu üyeler) | Metnin 8. bölümünde |
| K9 | Özel nitelikli veri yok (sağlık harcaması kategorisi sağlık verisi sayılır mı?) | Uzman görüşü alınmalı |

## 4. GDPR (AB kullanıcıları için) — doğrulanacak maddeler

| # | Madde | Durum |
|---|---|---|
| G1 | Hukuki dayanak (md. 6): sözleşme; analitik için rıza | Uzman doğrulaması |
| G2 | Haklar: erişim, taşınabilirlik (makine okunur dışa aktarma), silme, düzeltme | Uygulandı (JSON indirme, silme) |
| G3 | İşleyen sözleşmeleri (DPA): Supabase, seçilecek SMTP sağlayıcısı, kullanılırsa Expo EAS | İmzalanmalı |
| G4 | İşleme faaliyetleri kaydı (md. 30) | Yazılacak |
| G5 | Varsayılan olarak gizlilik (md. 25) | Tasarım ilkesi olarak uygulanıyor |
| G6 | Çocuklar: hedef yaş ve ebeveyn izni (öğrenci personası 18 yaş altını içerebilir) | Karar: 18+ (kayıtta beyan; ADR-052) |

## 5. Saklama politikası (öneri, onay bekliyor)

| Veri | Süre |
|---|---|
| Hesap ve finansal kayıtlar | Hesap aktif olduğu sürece |
| Hesap silme sonrası | Kişisel veriler hemen silinir; yedeklerden en geç 30 gün içinde düşer |
| Grup geçmişi (silinen üye) | Grup var olduğu sürece; ad "Eski üye" olur ve hesapla bağı koparılır; metinde belirtildi |
| Davet kayıtları | Grupla birlikte silinir; token'ın yalnızca özeti tutulur. Otomatik temizleme işi yok |

## 6. Mağaza gereksinimleri

Gizlilik etiketi ve Veri Güvenliği yanıtları: [STORE_LISTING.md](STORE_LISTING.md). Uygulama içinden hesap silme Ayarlar > Verilerim bölümünde (App Store 5.1.1(v)); Google'ın istediği web sayfası `npm run legal:build` ile üretilir.

## 7. Veri ihlali prosedürü (öneri)

1. **Durdur:** etkilenen anahtarları yenile, gerekirse API erişimini kapat, kayıtları sakla.
2. **Belirle:** hangi veri, kaç kişi, ne zaman, hâlâ sürüyor mu.
3. **Bildir:** öğrenildikten sonra en geç **72 saat** içinde Kişisel Verileri Koruma Kurulu'na; etkilenen kişilere makul olan en kısa sürede.
4. **Kaydet:** olay, etki ve alınan önlemler yazılı tutulur.

## 8. Kaynaklar

- [KVKK: Standart sözleşmeler](https://www.kvkk.gov.tr/Icerik/7929/Standart-Sozlesmeler) · [Bildirim modülü duyurusu](https://www.kvkk.gov.tr/Icerik/8043/Standart-Sozlesme-Bildirim-Modulu-Hakkinda-Kamuoyu-Duyurusu)
- VERBİS istisnası (ikincil): [alomaliye.com](https://www.alomaliye.com/2026/01/13/kisisel-verileri-koruma-kurulunun-2025-1572-sayili-kararinin-uygulama-esaslari/) · [CMS](https://cms.law/en/tur/legal-updates/expanded-verbis-exemptions-for-small-scale-data-controllers)
- [Apple: hesap silme, 5.1.1(v)](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/) · [Google Play: hesap silme](https://support.google.com/googleplay/android-developer/answer/13327111) · [Google Play: yeni kişisel hesaplarda test](https://support.google.com/googleplay/android-developer/answer/14151465)

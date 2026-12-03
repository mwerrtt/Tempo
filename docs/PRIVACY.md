# Gizlilik, KVKK ve GDPR

> **Önemli:** Bu belge hukuki görüş değildir ve uyumluluk iddiası içermez. Yayın öncesi bir KVKK/GDPR uzmanıyla doğrulanması gereken maddeleri listeler.

## 1. Veri envanteri

| Veri | Amaç | Kaynak | Saklama yeri | Hassasiyet |
|---|---|---|---|---|
| E-posta, kimlik doğrulama | Hesap | Kullanıcı / Apple / Google | Supabase Auth (AB) | Kişisel veri |
| Hitap adı | Kişiselleştirme, grup içinde görünen ad | Kullanıcı | `profiles`, `group_members` | Kişisel veri |
| Gelir, harcama, bakiye, borç, hedef | Hizmetin kendisi | Kullanıcı | Postgres (AB) + cihaz | Finansal veri (yüksek) |
| Borç ilişkisi kurulan kişi adları | Borç takibi | Kullanıcı (üçüncü kişiye ait) | `counterparties` | Üçüncü kişinin kişisel verisi |
| Grup giderleri | Ortak harcama | Grup üyeleri | Grup tabloları | Kişisel + finansal |
| Fiş fotoğrafı (isteğe bağlı) | Kanıt | Kullanıcı | Özel Storage kovası | Fotoğrafta ek kişisel veri olabilir |
| Konum (isteğe bağlı) | İşlem bağlamı | Cihaz, açık izinle | `transactions` (Faz 3'te karar) | Kişisel veri |
| Hata kayıtları | Kararlılık | Uygulama | Sentry (bölge seçimi doğrulanacak) | PII hariç tutulur |

## 2. İlkeler (uygulamada)

- **Veri minimizasyonu:** profil e-posta tutmaz; konum ve fotoğraf isteğe bağlı; grup üyeleri birbirinin kişisel verisini göremez.
- **Yapay zekâ:** finansal veri üçüncü taraf yapay zekâ servislerine gönderilmez. OCR ve doğal dil girişi önce cihaz üstü; bulut seçeneği yalnızca ayrı, açık rızayla ve hangi verinin gittiği gösterilerek.
- **Banka:** banka şifresi toplanmaz, doğrulanmamış banka entegrasyonu yoktur.
- **Bildirimler:** push içeriğinde tutarı gizleme seçeneği.

## 3. KVKK (6698 sayılı Kanun) — doğrulanacak maddeler

| # | Madde | Durum |
|---|---|---|
| K1 | Veri sorumlusu kimliği (şirket/şahıs) belirlenmeli | Açık — ürün sahibine ait karar |
| K2 | Aydınlatma metni (md. 10): amaç, aktarım, toplama yöntemi, hukuki sebep, haklar | Taslak Faz 8 |
| K3 | Hukuki sebep: sözleşmenin ifası (md. 5/2-c) çekirdek hizmet için; analitik ve pazarlama için açık rıza | Uzman doğrulaması |
| K4 | **Yurt dışına aktarım (md. 9, 2024 değişikliği):** Supabase AB sunucuları Türkiye dışında. Yeterlilik kararı yoksa standart sözleşme (Kurul'un ilan ettiği metin) imzalanıp **5 iş günü içinde Kurul'a bildirilmesi** gerekir | Kritik — yayın öncesi |
| K5 | VERBİS kaydı yükümlülüğü (eşiklere göre muafiyet olabilir) | Doğrulanacak |
| K6 | İlgili kişi başvuruları (md. 11): erişim, düzeltme, silme, itiraz — 30 gün içinde yanıt | Dışa aktarma ve silme özellikleri bunu destekler |
| K7 | Veri güvenliği tedbirleri (md. 12) ve ihlal bildirimi (72 saat) | Teknik tedbirler SECURITY.md; ihlal prosedürü yazılacak |
| K8 | Üçüncü kişi verisi (borç kişileri, grup yer tutucu üyeler) | Aydınlatma metninde ele alınmalı |
| K9 | Özel nitelikli veri yok (sağlık harcaması kategorisi sağlık verisi sayılır mı?) | Uzman görüşü alınmalı |

## 4. GDPR (AB kullanıcıları için) — doğrulanacak maddeler

| # | Madde | Durum |
|---|---|---|
| G1 | Hukuki dayanak (md. 6): sözleşme; analitik için rıza | Uzman doğrulaması |
| G2 | Haklar: erişim, taşınabilirlik (makine okunur dışa aktarma), silme, düzeltme | Özellikler planlı (Faz 7) |
| G3 | İşleyen sözleşmeleri (DPA): Supabase, Sentry, Expo | İmzalanmalı |
| G4 | İşleme faaliyetleri kaydı (md. 30) | Yazılacak |
| G5 | Varsayılan olarak gizlilik (md. 25) | Tasarım ilkesi olarak uygulanıyor |
| G6 | Çocuklar: hedef yaş ve ebeveyn izni (öğrenci personası 18 yaş altını içerebilir) | Karar gerekli; öneri: 18+ |

## 5. Saklama politikası (öneri, onay bekliyor)

| Veri | Süre |
|---|---|
| Hesap ve finansal kayıtlar | Hesap aktif olduğu sürece |
| Hesap silme sonrası | Kişisel veriler hemen silinir; yedeklerden en geç 30 gün içinde düşer |
| Grup geçmişi (silinen üye) | Grup var olduğu sürece; üye adı korunur (diğer üyelerin kayıt doğruluğu için), hesapla bağı koparılır — aydınlatma metninde belirtilmeli |
| Davet kayıtları | Süre bitiminden 90 gün sonra silinir (iş: Faz 7) |
| Hata kayıtları | 30 gün |

## 6. Mağaza gereksinimleri

- App Store gizlilik etiketleri ve Google Play Veri Güvenliği formu Faz 8'de bu envanterden doldurulacak.
- Hesap oluşturan uygulamalarda uygulama içinden hesap silme zorunlu (App Store 5.1.1(v)) — Akış 11.

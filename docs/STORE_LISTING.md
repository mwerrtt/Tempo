# Mağaza Bilgileri

> Uygulamanın 2026-12-24'teki hâline göre yazıldı. Bir özellik değişirse yanıtlar da güncellenmeli. Karakter sınırları mağaza formunda yeniden kontrol edilmeli.

## Metin (Türkçe)

- **Ad:** Tempo: Bütçe ve Ortak Gider
- **Alt başlık:** Maaştan maaşa harcama planı
- **Kısa açıklama (Play):** Bugün ne kadar harcayabileceğini gör, ortak giderleri kolayca paylaş.
- **Anahtar kelimeler:** bütçe,harcama,gider,gelir,maaş,birikim,borç,taksit,ortak,hesap,grup,fatura
- **Kategori:** Finans

**Açıklama**

Tempo, maaşından maaşına "bugün ne kadar harcayabilirim?" sorusunu yanıtlar. Gelirini, faturalarını ve harcamalarını sen yazarsın; Tempo kalan günlere göre günlük tutarını hesaplar.

- Günlük tutar: beklenen faturalar ve ayırdığın birikim düşülmüş hâliyle
- Hızlı kayıt: harcamayı kaydetmeden önce günlük tutarına etkisini gör
- Kart taksitleri: tutarın tamamı bir döneme yüklenmez
- Harcama planı: kategori sınırları ve uyarılar
- Birikim hedefleri, borç ve alacak takibi, finansal takvim
- Gruplar: eşit, tutar, yüzde ya da payla bölüşme; en az ödemeyle hesaplaşma
- Uygulama kilidi, ödeme hatırlatıcıları, verini indirme ve hesabını silme

Tempo bir banka ya da ödeme kuruluşu değildir: banka hesabına bağlanmaz, para göndermez, yatırım veya kredi tavsiyesi vermez. Reklam yoktur.

## App Store gizlilik etiketi

Hepsi: hesaba bağlı, izleme yok, amaç yalnızca **Uygulama İşlevselliği**. Gizlilik bildirimindeki (`app.config.ts`) liste ile aynıdır.

| Tür | Ne |
|---|---|
| İletişim bilgisi: e-posta, ad | Hesap ve gruptaki görünen ad |
| Finansal bilgi: diğer finansal bilgi | Kullanıcının yazdığı kayıtlar |
| Kullanıcı içeriği: diğer | Notlar, kategori ve grup adları |
| Tanımlayıcı: kullanıcı kimliği | Hesap kimliği |

## Google Play formları

- **Veri güvenliği:** yukarıdaki türler toplanır; aktarımda şifrelenir; kullanıcı silme isteyebilir; reklam ya da analiz için paylaşım yok. Hesap silme bağlantısı: yayımlanan `hesap-silme.html`.
- **Finansal özellikler beyanı:** doldurulmalı. Uygulama kredi, yatırım, ödeme ya da kripto hizmeti sunmaz; bütçe takibi yapar.
- **Hedef yaş:** 18 ve üzeri. **Reklam:** yok.

## Diğer yanıtlar

- **Şifreleme (App Store):** yalnızca işletim sisteminin standart şifrelemesi; `usesNonExemptEncryption: false`.
- **Yaş derecelendirmesi:** kumar, şiddet, sınırsız web erişimi yok. Grup üyeleri birbirine yalnızca gider açıklaması gösterir.
- **İnceleme notu:** "Tempo kullanıcının elle yazdığı kayıtlarla bütçe takibi yapar. Para transferi yoktur; 'ödeşme' yalnızca kayıttır. Hesap silme: Ayarlar > Verilerim."

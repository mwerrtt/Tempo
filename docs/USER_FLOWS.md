# Kullanıcı Akışları

> Her akış: tetikleyici → adımlar → sistem davranışı → durumlar (yükleniyor / hata / boş / başarı).
> Ekran adları [SCREEN_INVENTORY.md](SCREEN_INVENTORY.md) ile aynıdır.

## Akış 1 — İlk açılış ve onboarding

1. **Splash** → hesap yoksa **Karşılama** (tek cümlelik değer önerisi + "Başla").
2. **Kayıt**: e-posta (Apple/Google yalnızca yapılandırılmışsa görünür).
3. **Hitap adı** ("Sana nasıl seslenelim?") → **para birimi** (varsayılan TRY).
4. **Gelir türü**: maaşlı / serbest / öğrenci / düzensiz / şimdilik yok.
   - Maaşlı → maaş günü + tutar (dönem = maaş gününden maaş gününe).
   - Serbest/düzensiz → sabit uzunluklu dönem (30 gün) + "kesin" ve "tahmini" gelir ayrımı.
   - Gelir yok → yalnızca mevcut parayla bütçe (nakit sınırlı mod).
5. **Şu an ne kadar paran var?** (cüzdan oluşturur, açılış bakiyesi `opening_balance`).
6. **Düzenli ödemeler** (kira, aidat, faturalar): hazır çipler; tutar + gün. Atlanabilir.
7. **Borçlar ve hedefler** (isteğe bağlı, sonra da eklenebilir).
8. **Özet**: "Bugün ₺X harcayabilirsin" — motorun ilk sonucu, nasıl hesaplandığı tek dokunuşla açıklanır.

Durumlar: her adımda "Atla"; ağ yoksa veriler yerelde tutulur, hesap oluşturma bağlantı gelince tamamlanır.

## Akış 2 — Hızlı gider ekleme (en sık akış)

1. Sekme çubuğundaki **+** → **Hızlı Ekle** alt sayfası (klavye tutar alanında açık).
2. Tutar yazılır → son kullanılan 6 kategori çip olarak görünür → biri seçilir.
3. **Kaydet** (varsayılan cüzdan ve bugün). İsteğe bağlı: tarih/saat, cüzdan, not, etiket, fotoğraf, tekrar.
4. Sistem: istemci UUID + idempotency anahtarı üretir → yerel deftere yazar → outbox'a koyar → motor yeniden hesaplar.
5. Geri bildirim: hafif dokunsal titreşim + "Bugün kalan: ₺X" satırı güncellenir.

Hata: tutar ayrıştırılamazsa alan altında açıklama ("Örnek: 1.250,50"). Çevrimdışı: kayıt yerel, "senkron bekliyor" rozeti.

## Akış 3 — Gider düzenleme / silme

1. İşlem ayrıntısı → **Düzenle** → alanlar değişir → **Kaydet**.
2. Sistem: orijinali ters kayıtla kapatır, yeni kaydı yazar (geçmiş korunur, analizler doğru kalır).
3. Silme: onay sayfası → ters kayıt. Geri al (5 sn) desteklenir.

## Akış 4 — Grup oluşturma ve davet (uygulaması olmayan arkadaş dahil)

1. **Gruplar** → **Grup oluştur**: ad, tür, para birimi; isteğe bağlı açıklama, tarihler, bütçe, kapak.
2. **Davet et** → süre (varsayılan 72 saat) ve kullanım sayısı → paylaşım sayfası (`https://<davet alanı>/j/<token>`).
3. Arkadaş bağlantıya dokunur:
   - **Uygulama kurulu**: Universal Link / App Link uygulamayı açar → giriş yoksa önce giriş → **Grup daveti** ekranı (grup adı, davet eden) → "Katıl".
   - **Uygulama kurulu değil**: bağlantı web açılış sayfasını açar (grup adını göstermez; yalnızca "Bir gruba davet edildin") → mağaza → kurulum → ilk açılışta aynı bağlantıya tekrar dokunması istenir veya açılış sayfasındaki kısa kod girilir. Panodan otomatik okuma yapılmaz (gizlilik ve iOS pano uyarısı).
4. Sunucu: `accept_group_invite` token özetini doğrular (süre, iptal, kullanım). Geçersizse tek tip mesaj: "Bu davet geçersiz ya da süresi dolmuş."
5. Yönetici davetleri listeden iptal edebilir.

## Akış 5 — Grup gideri ekleme

1. Grup ayrıntısı → **Gider ekle**: tutar, açıklama, tarih, para birimi (grup para biriminden farklıysa kur alanı açılır, son kullanılan kur önerilir).
2. **Ödeyen**: varsayılan "Ben"; "Birden fazla kişi" ile tutarlar dağıtılır (toplam eşleşmeden kaydet pasif).
3. **Bölüşüm**: eşit (varsayılan, tüm üyeler) / seçili üyeler / yüzde / tutar / pay. Canlı önizleme: kişi başı tutarlar.
4. Kaydet → motor payları hesaplar → `save_group_expense` RPC (tek işlemde gider + ödeyenler + paylar).
5. Kişisel deftere yansıma (kullanıcının kendi cihazında): `group_share` işlemi — kendi payı kategori gideri, ödediği tutar cüzdandan çıkar, fark grup alacağı/borcu olur. Aynı gider kişisel gider olarak ikinci kez girilmez.
6. Çakışma: başka cihazda düzenlenmişse (PT409) → "Bu gider az önce değişti" sayfası: güncel hali göster, yeniden uygula / vazgeç.

## Akış 6 — Borç sadeleştirme ve ödeme onayı

1. Grup → **Hesaplaş**: sadeleştirilmiş öneri ("B → A ₺166,67") ve ikili görünüm geçişi.
2. Borçlu "Ödedim" der → `record_settlement` (beklemede). Bakiye henüz değişmez.
3. Alacaklı bildirim alır → "Aldım" (onay) / "Almadım" (ret) → `respond_to_settlement`.
4. Onayda her iki tarafın kişisel defterine `group_settlement` işlemi önerilir (cüzdan seçimiyle).

## Akış 7 — Borç verme ve geri ödeme

1. **Borçlar** → **Borç verdim**: kişi (özel rehber), tutar, tarih, vade, not.
2. Defter: `lend` — nakit azalır, alacak hesabı artar; gider sayılmaz.
3. Kısmi ödeme: `repayment_in` + `debt_events.payment`; kalan güncellenir. Fazla ödeme engellenir.
4. Vade geçerse "gecikmiş (N gün)" ve tek seferlik hatırlatma; uzatma vadeyi kaydırır.

## Akış 8 — Birikim hedefi

1. **Hedefler** → **Hedef oluştur**: ad, görsel (ikon/renk), hedef tutar, son tarih (isteğe bağlı), öncelik, aylık plan.
2. Motor: günlük/haftalık/aylık gereksinim; kapasite yetmiyorsa "Bu hedef ₺X/ay eksik" + öneriler (tarihi ertele, önceliği değiştir, tutarı düşür).
3. Katkı: "Kenara koydum" (ayrılmış) veya "Birikim hesabına aktardım" (transfer + katkı) ayrımı.

## Akış 9 — "Bunu alsam ne olur?" simülasyonu

1. Ana ekran veya hızlı ekle → **Simüle et**: tutar, nakit/kart, taksit.
2. Sonuç: günlük bütçe değişimi, dönem sonu tahmini, tempo durumu önce/sonra, zorunlu giderler karşılanıyor mu, hedef gecikmeleri, karar özeti (rahat / sıkışık / önerilmez).
3. Gerçek kayıt değişmez. "Planlı gider olarak ekle" ile takvime eklenebilir.

## Akış 10 — Çevrimdışı ve senkron

1. Ağ yokken kayıtlar yerel SQLite'a ve outbox'a yazılır; ekranlar yerel veriden çalışır.
2. Bağlantı gelince outbox sırayla gönderilir; her kayıt idempotent (aynı UUID/anahtar → `duplicate: true`).
3. Grup gideri çakışması → Akış 5 adım 6. Kişisel defterde çakışma olmaz (yalnızca ekleme + ters kayıt).
4. Durum: üst çubukta küçük senkron göstergesi; ayrıntıda bekleyen kayıt sayısı.

## Akış 11 — Hesap silme ve veri dışa aktarma

1. **Ayarlar → Gizlilik → Verilerimi indir**: JSON + CSV paketi (sunucu tarafı fonksiyon, imzalı ve süreli bağlantı).
2. **Hesabı sil**: etkileri açıklanır (kişisel veriler silinir; gruplarda adın "Eski üye" olarak kalır, bakiyeler korunur) → yeniden kimlik doğrulama → Edge Function (service role yalnızca sunucuda) `auth.users` kaydını siler → kaskad.

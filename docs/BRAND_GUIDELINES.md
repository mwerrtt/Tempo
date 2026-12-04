# Tempo Marka Rehberi · Gelgit

Durum: **Faz 1 kararı** (ADR-025). Görsel değerlerin tek kaynağı [`design/tokens/gelgit.tokens.json`](../design/tokens/gelgit.tokens.json) dosyasıdır; uygulama kuralları [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) belgesindedir. Bu belge markanın ne söylediğini ve nasıl göründüğünü anlatır.

## 1. Öz

- **Ad:** Tempo. Değişmez; çevrilmez, büyük harfle yazılmaz ("TEMPO" değil).
- **Slogan:** *Ay boyu akışını gör.* "Ay" hem gök cismi hem takvim ayıdır. Gelgiti ay yönetir, bütçeyi de maaştan maaşa geçen ay. Slogan çevrilirken bu çift anlam korunamazsa düz anlam tercih edilir ("See your flow, month by month."). Çeviri V2'de anadili konuşan bir çevirmenle yapılır, makine çevirisiyle yayınlanmaz.
- **Fikir:** Para bir su seviyesidir. Maaşla yükselir, harcamayla çekilir. Tempo kullanıcıya suyun nerede olduğunu ve bu hızla nereye ineceğini sakin bir dille gösterir.
- **Kişilik:** sakin, açık sözlü, yargılamayan. Bir finans koçu değil, iyi bir gelgit çizelgesi.

## 2. Ses ve üslup

| Yap | Yapma |
|---|---|
| Kullanıcıya "sen" diye hitap et. Kısa ve düz cümle kur. | Resmî "siz" ya da kurumsal dil kullanma. |
| Rakamı önce söyle, yorumu sonra yap: "Bugün ₺192,63 harcayabilirsin." | Ünlemle övme: "Harika gidiyorsun!" |
| Aşımı olgu olarak söyle: "Bu hızla dönem sonunda ₺1.240 açık var." | Suçlama ya da korkutma: "Dikkat! Paran bitiyor!" |
| Ne yapılabileceğini öner: "Günde ₺65 azaltırsan dengelenir." | Belirsiz öneri: "Harcamalarına dikkat et." |
| Tahmini tahmin diye yaz: "tahmini", "bu hızla". | Tahmini kesinmiş gibi yazma. |
| Gerekirse simge kullan; anlamı sözcük taşısın. | Emoji yağdırma. Arayüz metninde emoji yok. |

**Örnek metinler**

- Boş durum: "Henüz harcama yok. İlk harcamanı eklediğinde tempon burada görünür."
- Hata: "Kur bilgisi 3 gündür güncellenmedi. Tutarlar son bilinen kurla gösteriliyor." Sorunun ne olduğunu ve sonucunu söyler, teknik kod göstermez.
- Grup: "Bu hafta 2 kişiye toplam ₺340 borçlusun." Kimin geliri, kimin bakiyesi olduğu asla söylenmez (gizlilik kuralı).

Tüm kullanıcı metinleri anahtarla saklanır (`today.allowance.title` gibi); kodda Türkçe metin sabiti yazılmaz (ADR-023, ADR-028).

## 3. Logo

Ay (kayısı daire) ve iki dalgadan oluşan işaret. Kaynak dosyalar:

| Dosya | Kullanım |
|---|---|
| [`design/brand/tempo-mark-light.svg`](../design/brand/tempo-mark-light.svg) | Açık zemin (kum, köpük) |
| [`design/brand/tempo-mark-dark.svg`](../design/brand/tempo-mark-dark.svg) | Koyu zemin (gece denizi, derin deniz) |
| [`design/brand/app-icon-1024.svg`](../design/brand/app-icon-1024.svg) | Uygulama simgesi kaynağı (derin deniz kare). Köşe yuvarlatma işletim sistemine bırakılır. |

Kurallar:

- Ay her zaman sağ üstte, dalgaların üstünde durur. Dalga sayısı iki.
- En küçük boyut 20pt. Daha küçükte yalnızca ay ve bir dalga kullanılır (Faz 7'de çizilecek).
- Çevresinde işaret yüksekliğinin dörtte biri kadar boşluk bırakılır.
- Yasak: döndürmek, gölge ya da degrade eklemek, renkleri değiştirmek, dalgaları kesikli çizmek (kesikli çizgi "bu hızla" anlamına ayrılmıştır).
- Yazı işareti Nunito ExtraBold (800) ile "Tempo" biçiminde dizilir. Ayrı bir logotip çizimi yoktur.

Simgenin PNG dışa aktarımı Faz 2 başında yapıldı. `design/tools/render-app-icons.mjs`, bu SVG'lerden şu dosyaları üretir: 1024 px simge, açık ve koyu açılış işaretleri, Android uyarlanabilir simgenin ön katmanı (güvenli alan içinde %60) ve tek renk katmanı. Hepsi `mobile/assets/` altındadır; diğer boyutları Expo derlemede üretir. Mağaza incelemesi ve son boyut kontrolü Faz 7'nin işidir.

## 4. Renk kullanımı

- **Derin deniz** (`#0E4F4C`) markanın ana rengidir: hero kart, sekme çubuğu, uygulama simgesi.
- **Kayısı** (`#F29B6B`) yalnızca dolgu olarak kullanılır: birincil eylem ve + düğmesi. Üzerindeki metin `#0B3D3B`'dir. Kayısı açık zeminde metin rengi olarak kullanılmaz (kumda 1,79:1, köpükte 2,03:1).
- **Kil** (`#A44A24`) uyarı ve eksi tutar içindir, süs için kullanılmaz.
- **Lagün ve su tonları** yalnızca nakit miktarını gösterir.
- Bir ekranda kayısı en fazla iki yerde görünür; yoksa "birincil" anlamını yitirir.

Koyu tema bir renk tersine çevirme değildir. Gece denizi zemin ve ay ışığı metinle aynı sakinlik korunur, kayısı ise gün batımına (`#F5A97F`) döner.

## 5. Yazı

- **Nunito**: başlık ve rakamlar. Yuvarlak uçlar suyun yumuşaklığını taşır.
- **Onest**: gövde metni. Sade, Türkçe karakterleri tam.
- İki font da SIL Open Font License altındadır. Uygulamaya `@expo-google-fonts/nunito` ve `@expo-google-fonts/onest` paketleriyle girer; OFL metni bu paketlerde `LICENSE_FONT` dosyası olarak gelir. Yayından önce (Faz 7) uygulama içi açık kaynak lisansları ekranında gösterilmesi gerekir; bu adım yapılmadan lisans uyumu iddia edilmez.
- Tutar biçimi yerel ayardan gelir. Türkçe varsayılan: `₺1.234,56`; eksi tutar `−₺1.234,56`. Para birimi işareti ya da kodu her zaman yazılır; çıplak sayı tutar yerine kullanılmaz.

## 6. Görsel dil

- Çizimler düz renkli, kalın çizgili ve yuvarlak uçludur. İnsan figürü, fotoğraf ve stok görsel kullanılmaz.
- Su yalnızca bir anlam taşıdığında çizilir (bkz. DESIGN_SYSTEM §1).
- Kaçınılacaklar (proje kuralı):
  - jenerik yapay zekâ panoları;
  - mor/mavi degrade ve cam efekti (glassmorphism);
  - üst üste kart yığınları;
  - emoji bolluğu;
  - her yerde aynı köşe yarıçapı;
  - gereğinden büyük başlıklar.

## 7. Uluslararası kullanım (V2 hazırlığı)

- Ad ve logo her dilde aynıdır. Arapça arayüzde logo aynalanmaz; ay sağ üstte kalır.
- Slogan ve tüm metinler anadili konuşan çevirmenle uyarlanır. Kullanıcı verisi çeviri ya da yapay zekâ hizmetine gönderilmez (ADR-022).
- Hedef diller: `tr` (varsayılan), `en`, `zh-Hans`, `hi`, `es`, `ar`. Ayrıntı ADR-028'dedir.

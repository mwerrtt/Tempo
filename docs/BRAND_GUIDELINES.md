# Tempo Marka Rehberi · Ritim

Durum: **geçerli marka** (2026-12-25, [ADR-055](../DECISIONS.md)). Görsel değerlerin tek kaynağı [`design/tokens/ritim.tokens.json`](../design/tokens/ritim.tokens.json) dosyasıdır; uygulama kuralları [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) belgesindedir.

## 1. Öz

- **Ad:** Tempo. Değişmez; çevrilmez, büyük harfle yazılmaz ("TEMPO" değil).
- **Slogan:** *Harcamanın temposunu tut.* "Tempo tutmak" hem ritme eşlik etmek hem hızını kontrol etmektir. Çeviride bu çift anlam korunamazsa düz anlam tercih edilir ("Keep your spending in time."). Çeviri V2'de anadili konuşan bir çevirmenle yapılır.
- **Fikir:** Her gün bir vuruştur. Harcama günlük payın içinde kaldıkça ritim düzgündür; hızlanınca çubuklar yükselir ve ekranın rengi değişir.
- **Kişilik:** net, sakin, yargılamayan. Bir finans koçu değil, iyi bir metronom.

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

Sarkaç gibi sallanan bir **T**: üst çizgi askı, gövde sarkacın kolu, ucundaki daire paradır. Slogan burada görünür: sarkacı tutan kişi tempoyu tutar. Kaynak dosyalar:

| Dosya | Kullanım |
|---|---|
| [`design/brand/tempo-mark-light.svg`](../design/brand/tempo-mark-light.svg) | Açık zemin: T mürekkep, para safran |
| [`design/brand/tempo-mark-dark.svg`](../design/brand/tempo-mark-dark.svg) | Koyu zemin: T gök, para safran |
| [`design/brand/app-icon-1024.svg`](../design/brand/app-icon-1024.svg) | Uygulama simgesi: gök kare, mürekkep T, safran para. Köşe yuvarlatma işletim sistemine bırakılır. |

Kurallar:

- Kol 22° sağa eğiktir; açı ve oranlar değişmez, işaret aynalanmaz.
- İşaret yalnızca karşılama ekranında hareket eder (`SwingingMark`). Orada kol daha uzundur ve dikey durur; para, zemin safran ya da nar olunca beyazlaşır.
- En küçük boyut 20pt. Çevresinde işaret yüksekliğinin dörtte biri kadar boşluk bırakılır.
- Yasak: döndürmek, gölge ya da degrade eklemek, renkleri değiştirmek.
- Yazı işareti Barlow Condensed Bold ile "Tempo" biçiminde dizilir; ayrı bir logotip çizimi yoktur.

`node design/tools/render-app-icons.mjs` bu SVG'lerden `mobile/assets/` altındaki 1024 px simgeyi, açılış işaretlerini ve Android uyarlanabilir simge katmanlarını üretir.

## 4. Renk kullanımı

- **Patlıcan** (`#2A1733`) markanın mürekkebidir: metin, birincil düğme, logo, uygulama simgesi.
- **Gök** (`#A9DAF3`), **safran** (`#FFCF5C`) ve **nar** (`#FF9484`) yalnızca tempo anlamı taşır: planda, hızlı, bütçe yetmiyor. Süs için kullanılmaz; istisna logo ve karşılama ekranıdır.
- Bu üç renk açık zeminde metin rengi olmaz. Uyarı ve eksi tutar metni için `text.warning` ve `text.danger` kullanılır.
- Koyu tema renklerin tersi değildir: zemin koyu patlıcan olur, tempo alanı aynı kalır.

## 5. Yazı

- **Barlow Condensed**: rakam, başlık ve durum cümlesi. **Barlow**: gövde metni.
- İkisi de SIL Open Font License altındadır ve `@expo-google-fonts` paketleriyle gelir. Uygulama içi açık kaynak lisansları ekranı yazılmadan lisans uyumu iddia edilmez.
- Tutar biçimi yerel ayardan gelir. Türkçe varsayılan: `₺1.234,56`; eksi tutar `−₺1.234,56`. Para birimi her zaman yazılır.

## 6. Görsel dil

- Ana motif çubuktur ve veri taşır. Çubuk yalnızca karşılama ekranında süs olarak kullanılır: sarkaç geçtikçe altındaki gün çubukları uzar.
- Simgeler çizgisel, yuvarlak uçlu ve tek renktir. İnsan figürü, fotoğraf ve stok görsel yok.
- Kaçınılacaklar (proje kuralı): jenerik yapay zekâ panoları; mor/mavi degrade ve cam efekti; üst üste kart yığınları; emoji bolluğu; her yerde aynı köşe yarıçapı; gereğinden büyük başlıklar.

## 7. Uluslararası kullanım (V2 hazırlığı)

- Ad ve logo her dilde aynıdır. Arapça arayüzde logo aynalanmaz.
- Slogan ve tüm metinler anadili konuşan çevirmenle uyarlanır. Kullanıcı verisi çeviri ya da yapay zekâ hizmetine gönderilmez (ADR-022).
- Hedef diller: `tr` (varsayılan), `en`, `zh-Hans`, `hi`, `es`, `ar`. Ayrıntı ADR-028'dedir.

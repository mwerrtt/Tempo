# Ürün Vizyonu

## Vizyon

**Tempo, insanların parasıyla bundan sonra ne yapabileceğini her gün tek bakışta gösteren finansal yaşam uygulamasıdır.**

Diğer uygulamalar geçmişi raporlar. Tempo bugünü ve yakın geleceği planlar. "Bugün ne kadar harcayabilirim?", "Bu tempoyla ay sonunu nasıl getiririm?", "Kim bana borçlu?" gibi soruları tek ekranda yanıtlar.

## Ürün ilkeleri

1. **Kontrol hissi, suçluluk değil.** Tempo uyarırken her zaman somut ve ulaşılabilir bir düzeltme planı sunar. Küçümseyen, yargılayan ya da sürekli bildirim gönderen bir dil kullanılmaz.
2. **Önce doğruluk.** Görünen her rakam deterministik, test edilmiş bir motordan gelir. Gerçek durum ile tahmin her zaman görsel olarak ayrılır.
3. **Üç saniyede kayıt.** Gider eklemek en sık yapılan eylemdir; en az dokunuşla tamamlanır.
4. **Mahremiyet varsayılandır.** Grup üyeleri birbirinin gelirini, bakiyesini, özel harcamasını ya da hedefini asla göremez. Finansal veri üçüncü taraf yapay zekâ servislerine gönderilmez.
5. **Bankasız da tam değer.** Banka bağlantısı gerekmez. Manuel kayıt çekici ve hızlı olmalıdır.
6. **Kendi verine erişim ücretli olmaz.** Premium hiçbir zaman kullanıcının kendi kayıtlarını kilitlemez.

## Hedef kullanıcılar

| Persona | Bağlam | Temel ihtiyaç |
|---|---|---|
| **Elif, 21, öğrenci** | Burs + yarı zamanlı iş, düzensiz küçük gelirler, ev arkadaşlarıyla ortak giderler | Ay sonunu getirmek, ev giderlerini adil bölüşmek |
| **Can, 29, maaşlı** | Ayın 22'sinde maaş, kira + aidat + faturalar, taksitli alışverişler, motosiklet hedefi | Günlük harcama sınırı, taksit yükünü görmek, hedefe ne zaman ulaşacağını bilmek |
| **Selin, 34, serbest çalışan** | Düzensiz ve kısmen dövizli gelir, vergi ve sigorta ödemeleri | Gelir gelmeden harcamayı planlamak, "kötü ay" senaryosu |
| **Deniz & Ece, çift** | Ortak kira ve market, ayrı kişisel bütçeler | Ortak harcamayı kişisel bütçeye çift kayıt olmadan yansıtmak |
| **Arkadaş grubu** | Tatil (ör. Üsküp gezisi), çoklu ödeyen, çoklu döviz | Kim kime ne kadar borçlu, en az transferle kapatmak |

> Persona isimleri yalnızca örnektir; uygulamada hiçbir isim sabit kodlanmaz.

## Değer önerisi

| Soru | Tempo'nun cevabı |
|---|---|
| Bugün ne kadar harcayabilirim? | **Günlük harcanabilir tutar**: dönem planına göre hesaplanır, nakit durumuyla güvenlik kontrolünden geçer |
| Planımın gerisinde miyim? | **Harcama Temposu**: planlanan ve gerçek harcama hızını karşılaştırır, beş durumdan birini gösterir |
| Ay sonunda ne kalacak? | **Dönem sonu projeksiyonu**: gerçek bakiye + kesin beklenen gelir − kalan yükümlülükler − tahmini harcama |
| Bu alışveriş beni nasıl etkiler? | **Senaryo simülatörü**: kayıtları değiştirmeden etkiyi gösterir |
| Kim bana borçlu? | **Borç/alacak** ve **grup bakiyeleri** tek yerde |

## Başarı ölçütleri (Faz 8 sonrası izlenecek)

| Ölçüt | Hedef (ilk 6 ay) |
|---|---|
| Hızlı gider ekleme süresi (açılıştan kayda) | < 5 sn (medyan) |
| D7 / D30 elde tutma | ≥ %35 / ≥ %20 |
| Planı (gelir + yükümlülük) tanımlanmış aktif kullanıcı oranı | ≥ %60 |
| Haftada ≥ 4 gün uygulamayı açan kullanıcı oranı | ≥ %30 |
| Finans motorunda bilinen hesaplama hatası | 0 |

## Kapsam dışı (bilinçli kararlar)

- Para tutma, transfer etme, ödeme yapma (Tempo bir ödeme kuruluşu değildir).
- Banka şifresi toplama, yetkisiz ekran kazıma ile banka bağlantısı.
- Yatırım tavsiyesi.
- Finansal verinin reklam veya üçüncü taraf analitiği için kullanılması.

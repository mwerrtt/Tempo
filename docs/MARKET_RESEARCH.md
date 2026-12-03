# Pazar ve Rakip Araştırması

> Kapsam: 2026-12-03 itibarıyla masa başı araştırma (web aramaları + ürün bilgisi). Her rakip için "uygulamalı inceleme" Faz 1'de gerçek cihazda yapılmalıdır; aşağıdaki gözlemler o incelemeyle doğrulanacaktır.

## 1. Özet bulgular

1. **Tasarım kalitesi ödeniyor.** 2026 değerlendirmelerinde Copilot Money "tasarıma önem veren Apple kullanıcıları için en iyi" ve "en cilalı arayüz" olarak öne çıkıyor; fiyatı yaklaşık 13 $/ay veya 95 $/yıl. Kullanıcılar güzel ve güven veren bir finans arayüzü için para ödemeye hazır.
2. **"Bugün ne kadar harcayabilirim?" sorusu hâlâ boşluk.** Bu soruya en yakın cevap Quicken Simplifi'nin harcama planı ve günlük limitleri. YNAB manuel kontrolde güçlü ama bütüncül modellemede zayıf. Hiçbir rakip planlanan ve gerçek harcama hızını (pace) ana deneyimin merkezine koymuyor. **Tempo'nun asıl farkı burada.**
3. **Türkiye'de ortak harcama pazarında yabancı bir oyuncu önde.** Sensor Tower'ın 2025 Türkiye verilerinde Splitwise iOS finans kategorisinde üst sıralarda. Pro abonelik Türkiye App Store'da ₺19,99–₺1.299,99 aralığında. Yerli GiderimVar gibi uygulamalar listeye giriyor ama kişisel finans ile ortak harcamayı birleştiren güçlü bir yerli ürün görünmüyor.
4. **Türkiye'ye özgü davranışlar rakiplerde yok:** kredi kartı taksitleri, aidat, yüksek enflasyon ortamında aydan aya fiyat değişimi, döviz/altın birikimi, maaşın ayın belirli gününde yatması, nakit kullanımının hâlâ yaygın olması.

## 2. Rakip analizi

| Ürün | Güçlü yanı (öğrenilecek) | Zayıf yanı / kaçınılacak | Tempo'ya çıkarım |
|---|---|---|---|
| **Copilot Money** | Cilalı iOS tasarımı, hızlı kategorizasyon, "inceleme kuyruğu" (yeni işlemleri onaylama akışı) | Banka bağlantısına bağımlı (ABD odaklı), ücretli | Tekrarlayan işlemleri "onay kuyruğu" ile sunma fikri; tasarımda tutarlılık |
| **Monzo** | Pots (amaçlı kumbaralar), maaşın önceden günlere bölünmesi, sade bildirim dili | Banka olduğu için bakiyeyi doğrudan bilir; Tempo bilemez | Kumbara benzeri hedef ayırma (earmark); sıcak ve kısa bildirim dili |
| **Revolut** | Süper uygulama, çoklu döviz, harcama analitiği | Kalabalık ve reklam/upsell yoğun ana ekran | Çoklu döviz modelini al, kalabalığı alma |
| **Splitwise** | Kim kime borçlu, borç sadeleştirme, gruplar | Kişisel bütçeyle bağı yok, aynı harcama iki kez girilir; ücretsiz sürümde günlük giriş kısıtları | Grup harcamasındaki **kendi payının** kişisel bütçeye otomatik yansıması (çift kayıt olmadan) |
| **YNAB** | Sıfır tabanlı bütçe ("her liraya görev ver"), yüksek bağlılık, eğitim içeriği | Öğrenme eğrisi dik, ücretli, terminoloji yorucu | Planlama disiplinini görünmez kıl: kullanıcı terminoloji öğrenmeden aynı faydayı alsın |
| **Quicken Simplifi** | Harcama planı, günlük limit, gerçek zamanlı güncelleme | Masaüstü mirası, tasarım sıradan | "Günlük harcanabilir" kavramının çalıştığının kanıtı |
| **Things 3** | Tipografi, boşluk kullanımı, tek dokunuşla ekleme ("Magic Plus") | — | Hızlı ekleme butonu ve sheet tasarımı için referans |
| **Linear** | Yoğun ama sakin arayüz, mikro etkileşimler, hız | Masaüstü odaklı | Hareket ve tutarlılık disiplini |
| **Apple Wallet** | Kart yığını metaforu, fiziksel his | — | Cüzdan/hesap ekranı için kart metaforu (ölçülü) |
| **Apple Health** | "Öne çıkanlar" özetleri, trend dili ("geçen haftaya göre daha fazla") | — | Analitikte sayı yerine anlam: "Bu ay kahve harcaman geçen aydan %18 az" |
| **Cleo** | Kişilikli, eğlenceli AI sohbet dili | "Roast" tonu suçluluk ve küçümseme riski taşır | Ton: eğlenceli ama asla küçümseyici değil (bkz. spesifikasyon §10) |
| **Dime** | Açık kaynak, minimal iOS gider takibi, numpad ile hızlı giriş | Sınırlı planlama | Numpad öncelikli hızlı giriş |
| **Money Manager (Realbyte)** | Takvim görünümü, çift taraflı hesap mantığı, Türkiye'de bilinirlik | Eski görünüm, reklamlar | Takvim görünümü beklentisi var; çift taraflı mantık doğru yaklaşım |

## 3. Türkiye'ye özgü gereksinimler (ürün önerileri)

| Gereksinim | Neden | Öneri |
|---|---|---|
| **Kredi kartı taksitleri** | Türkiye'de taksitli alışveriş çok yaygın | Taksitli alımın gelecek dönemlere yayılan yükümlülükleri motor ve takvimde birinci sınıf vatandaş olsun |
| **Aidat, fatura, kira** | Sabit ve tarihli ödemeler | Varsayılan kategoriler ve tekrarlayan şablonlar |
| **Enflasyon** | Aynı sepet aydan aya pahalanıyor | Analitikte aydan aya değişimi gösterirken "fiyat etkisi" uyarısı (Faz 6+ değerlendirme) |
| **Döviz ve altın birikimi** | Yaygın tasarruf aracı | Döviz hesabı + **birim bazlı varlık** (gram altın) önerisi; kur kaynağı doğrulanana kadar manuel kur girişi |
| **Nakit kullanımı** | Hâlâ yaygın | Nakit cüzdan varsayılan olarak gelsin |
| **Maaş günü** | Çoğunlukla ayın sabit bir günü; hafta sonuna denk gelirse kayabilir | Dönem tanımı maaş gününe göre, hafta sonu kaydırma seçeneği |
| **Biçimlendirme** | `₺1.234,56`, `03.12.2026`, Pazartesi hafta başı | `tr-TR` yerel ayarı varsayılan |

## 4. Konumlandırma

> **Diğer uygulamalar paranın nereye gittiğini gösterir; Tempo bundan sonra parayla ne yapabileceğini gösterir.**

- **Kategori:** Kişisel finans + sosyal finans (ortak harcamalar), banka bağlantısı gerektirmeyen.
- **Rakip alternatif:** Excel/Notlar + Splitwise + banka uygulaması üçlüsü.
- **Farklılaştırıcı:** Harcama Temposu (planlanan ve gerçek harcama hızı), çift kaydı önleyen kişisel–grup entegrasyonu, Türkiye'ye özgü finans alışkanlıkları.

## 5. Tasarım referansı araştırması (Faz 1'de genişletilecek)

- **Mobbin, Dribbble, Behance:** Faz 1'de "finance pace", "safe to spend", "split expense" aramalarıyla moodboard çıkarılacak ve `design/research/` altına notlar eklenecek. Bu oturumda görsel kaynak toplanmadı; üç yön özgün olarak geliştirildi (bkz. `docs/DESIGN_DIRECTIONS.md`).
- **Kaçınılacak kalıplar (spesifikasyon §4):** mor-mavi gradyanlar, kart yığınları, aşırı cam efekti, dekoratif grafikler.

## Kaynaklar

- [Origin — 7 Best Personal Finance Management Tools for 2026](https://useorigin.com/resources/blog/7-best-personal-finance-management-tools-for-2026-expert-review)
- [Pink Crow — The best budgeting apps of 2026](https://pinkcrow.net/development/the-best-budgeting-apps-of-2026/)
- [Lazarev — Best fintech apps](https://www.lazarev.agency/articles/best-fintech-apps)
- [Sensor Tower — 2025 Q4 iOS Top 5 Personal Finance, Türkiye](https://sensortower.com/blog/2025-q4-ios-top-5-personal-finance-budgeting-and-planning-units-tr-63e363f0e1714cfff1979caa)
- [Sensor Tower — 2025 Q3 Unified Top 5, Türkiye](https://sensortower.com/blog/2025-q3-unified-top-5-personal%20finance%20budgeting%20and%20planning-revenue-tr-63e363f0e1714cfff1979caa)
- [Splitwise — App Store Türkiye](https://apps.apple.com/tr/app/splitwise/id458023433)
- [AlternativeTo — Splitwise alternatifleri](https://alternativeto.net/software/splitwise/)

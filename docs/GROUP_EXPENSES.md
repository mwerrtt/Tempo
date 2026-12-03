# Ortak Harcamalar ve Gruplar

> Motor: `packages/financial-engine/src/groups.ts` · Veritabanı: grup tabloları ve RPC'ler · Testler: `test/groups.test.ts`, `test/invariants.test.ts`, `supabase/tests/groups.test.ts`.

## 1. Kavramlar

- **Üye (member):** gruba özgü kimlik (`group_members.id`). Uygulaması olmayan kişiler için **yer tutucu üye** (user_id boş) eklenebilir; hesabı silinen üye de yer tutucuya dönüşür, böylece bakiyeler bozulmaz.
- **Ödenen (paid):** üyenin cebinden çıkan. **Pay (share):** üyenin tüketimi. **Bakiye:** Σ ödenen − Σ pay + gönderilen onaylı ödeme − alınan onaylı ödeme. Pozitif = alacaklı.
- Grubun tüm bakiyeleri toplamı **her zaman 0**'dır (motor ve 500 rastgele vakalık değişmez testi).

## 2. Bölüşüm yöntemleri

| Yöntem | Girdi | Kural |
|---|---|---|
| Eşit | Seçili üyeler | `allocate(toplam, [1,1,…])`; artan kuruş üye sırasına göre ilk üyelere |
| Yüzde | Baz puan (toplam 10.000) | 10.000 değilse hata |
| Tutar | Üye başı tutar | Toplam tutara eşit olmalı |
| Pay | Pay sayısı (ör. gece sayısı) | Oransal `allocate` |

Şartname örneği: 24.000 ₺ gider, A 15.000 ve B 9.000 ödedi, kişi başı 12.000 → **B, A'ya 3.000 ₺** öder (test).

## 3. Çoklu para birimi

- Gider kendi para biriminde girilir; **kur anlık görüntüsü** (`rate_to_group`) gider kaydıyla saklanır.
- Dönüştürülmüş toplam bir kez yuvarlanır. Oransal bölüşümler (eşit/yüzde/pay) dönüştürülmüş toplama **yeniden uygulanır** (eşit bölüşüm eşit kalır); tutar bölüşümü oransal dağıtılır. Ödeyen tutarları oransal dağıtılır.
- Veritabanı, dönüştürülmüş toplamın kurla en fazla 1 küçük birim farklı olduğunu doğrular; tüm `amount_group` alanlarının toplamı tam eşit olmalıdır.
- Örnek: 100 € × 41,25 = 4.125 ₺; üç kişiye eşit → 1.375 ₺'şer.

## 4. Borç sadeleştirme

- Açgözlü eşleştirme: en büyük borçlu ↔ en büyük alacaklı; en fazla n−1 transfer; eşitlikte üye sırası (cihazlar arası aynı sonuç).
- İkili görünüm (`pairwiseDebts`) de sunulur: "kim kime, hangi giderden".
- Sadeleştirme yalnızca **öneridir**; gerçek bakiye onaylı ödemelerle değişir.

## 5. Ödeme (mutabakat) ve onay

1. Taraflardan biri (veya yer tutucu üye için yönetici) `record_settlement` ile kaydeder → `pending`.
2. Alıcı (yer tutucuysa yönetici) `respond_to_settlement` ile onaylar/reddeder.
3. Yalnızca `confirmed` ödemeler bakiyeye girer. Yanıtlanmış ödeme tekrar yanıtlanamaz (PT409).

## 6. Kişisel bütçeye yansıma

Kullanıcının kendi cihazında, kendi defterine `group_share` işlemi yazılır:

| Durum | Kategori (gider) | Cüzdan | Grup hesabı |
|---|---|---|---|
| 1.000 ₺ ödedim, payım 250 | +250 | −1.000 | +750 (alacak) |
| Hiç ödemedim, payım 250 | +250 | — | −250 (borç) |
| 1.000 ödedim, payım 0 | — | −1.000 | +1.000 |

Böylece kişisel gider yalnızca kendi payıdır; aynı gider ikinci kez kişisel gider olarak girilmez. Gruptan ödeme alınca `group_settlement` grup hesabını kapatır.
Grup hesabındaki kalıcı alacak, bütçede "beklenen alacak" gibi davranır: tahsil edilene kadar kullanılabilir nakde eklenmez.

## 7. Yetki ve gizlilik

| İşlem | Kim |
|---|---|
| Grup verisini görmek | Aktif üyeler (ayrılan üye göremez) |
| Gider eklemek | Her aktif üye |
| Gider düzenlemek/silmek | Oluşturan veya yönetici; doğru `version` ile |
| Davet oluşturmak/iptal etmek | Yönetici (sahip dahil) |
| Yer tutucu üye eklemek | Yönetici |
| Gruptan ayrılmak | Bakiyesi 0 olan üye; son sahip önce devretmeli |

Üyeler birbirlerinin kişisel tablolarını (cüzdan, işlem, hedef, borç, gelir, profil) **asla** göremez — RLS testleri bunu her tablo için doğrular.
Davet bağlantısı: 244 bit rastgelelik, yalnızca sha256 özeti saklanır, süre (1–720 saat), kullanım sınırı (1–50), iptal; tüm geçersiz durumlar için tek tip hata mesajı.

## 8. Eşzamanlılık ve çevrimdışı

- Gider düzenleme iyimser kilitle (`version`) yapılır; eski sürümle gelen düzenleme PT409 (HTTP 409) döner, istemci çözüm ekranı gösterir.
- Gider oluşturma istemci UUID'si ile idempotenttir.
- Gerçek zamanlı güncellemeler (Faz 5): Supabase Realtime, yalnızca üyesi olunan grup kanalları; RLS Realtime için de geçerlidir.

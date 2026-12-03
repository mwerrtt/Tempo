# Muhasebe Kuralları

> Uygulama: `packages/financial-engine/src/ledger.ts` (motor) ve `supabase/migrations/…_initial_schema.sql` (veritabanı).
> Testler: `test/ledger.test.ts`, `supabase/tests/personal.test.ts`.

## 1. Temel model: dengeli çift taraflı defter

Her işlem (transaction) en az iki kayıt satırından (entry) oluşur. Her para birimi için satırların toplamı **sıfırdır**.
İşaret kuralı: **borç (+), alacak (−)**. Varlık artışı ve gider artışı pozitif; gelir ve yükümlülük artışı negatif.

| Hesap türü | Anlamı | Pozitif bakiye |
|---|---|---|
| `wallet` | Nakit, banka, kart, birikim, dijital cüzdan | Elde para (kartta negatif bakiye = borç) |
| `category` | Gelir/gider kategorisi | Gider kategorisi: harcama · Gelir kategorisi: negatif |
| `counterparty` | Kişiye verilen/alınan borç | Alacak (bana borçlu) |
| `group` | Gruptaki net pozisyon | Gruptan alacağım |
| `equity` | Açılış bakiyesi, düzeltme | — |
| `fx` | Döviz dönüşüm ara hesabı | — |

## 2. İşlem türleri ve kayıtları

| Tür | Kayıtlar | Gelir/gider etkisi |
|---|---|---|
| `income` | cüzdan +X, gelir kategorisi −X | Gelir |
| `expense` | gider kategorisi +X, cüzdan −X | Gider |
| `transfer` | hedef cüzdan +X, kaynak cüzdan −X | **Yok** |
| `transfer` (döviz) | kaynak −A (TRY), fx +A (TRY), fx −B (EUR), hedef +B (EUR) | **Yok** |
| `lend` | kişi +X, cüzdan −X | **Yok** (nakit azalır, alacak doğar) |
| `borrow` | cüzdan +X, kişi −X | **Yok** (gelir değildir) |
| `repayment_in` | cüzdan +X, kişi −X | **Yok** (alacak nakde döner) |
| `repayment_out` | kişi +X, cüzdan −X | **Yok** |
| `refund` | cüzdan +X, gider kategorisi −X | Gideri azaltır (gelir değildir) |
| `opening_balance` | cüzdan +X, özkaynak −X | **Yok** |
| `adjustment` | cüzdan ±Δ, özkaynak ∓Δ | **Yok** (mutabakat farkı) |
| `group_share` | gider kategorisi +pay, cüzdan −ödenen, grup ±(ödenen−pay) | Yalnızca **kendi payı** gider |
| `group_settlement` | grup ±X, cüzdan ∓X | **Yok** |

## 3. Kritik kurallar

1. **Transfer gelir/gider değildir.** Kategori hesabına dokunmayan hiçbir işlem gelir/gider raporuna girmez.
2. **Kredi kartı:** harcama anında gider kaydedilir (kart cüzdanı negatife gider). Ekstre ödemesi banka → kart **transferidir**. Böylece aynı harcama iki kez sayılmaz.
3. **Taksitli alım:** toplam tutar tek gider olarak kaydedilir; bütçe motorunda `spread` politikasıyla ilk taksit alım döneminin harcaması, sonraki taksitler gelecek dönemlerin yükümlülüğüdür (`cashImpact: false`, nakit kart ekstresinde zaten sayılır). `upfront` politikası tamamını alım dönemine yazar.
4. **Verilen borç** nakitten düşer ama tüketim değildir; **alacaklar** tahsil edilene kadar kullanılabilir bakiyeye eklenmez.
5. **Borç geri ödemesi** gelir değildir; **alınan borç** gelir değildir.
6. **Grup gideri:** kişinin ödediği, kendi payı ve alacağı ayrı hesaplanır; yalnızca kendi payı gider kategorisine yazılır. Aynı gider kişisel gider olarak ikinci kez girilmez (`transactions.group_expense_id` bağı).
7. **Düzeltme = ters kayıt.** Kayıtlar değiştirilmez/silinmez; düzenleme orijinalin ters kaydı + yeni kayıttır. Bir işlemin en fazla bir ters kaydı olabilir (benzersiz indeks). İptal edilen (`voided_at`) işlemler hesaplamaya girmez.
8. **İdempotens:** aynı `id` veya `idempotency_key` ile ikinci gönderim yeni kayıt oluşturmaz (motor `postTransaction`, DB `post_transaction`).
9. **Para birimi:** cüzdan kaydı cüzdanın para biriminde olmalıdır (DB tetikleyicisi). Dönüşüm kuru işlemle birlikte anlık görüntü olarak saklanır; geçmiş işlemler güncel kurla yeniden değerlenmez.
10. **Yuvarlama:** tutarlar tam sayı küçük birimdir. Bölüşümler en büyük kalan yöntemiyle (`allocate`) yapılır; parçaların toplamı her zaman bütüne eşittir, artan kuruş deterministik olarak sıradaki ilk üyelere verilir. Dönüşümde varsayılan yuvarlama bankacı yuvarlamasıdır (half-even).

## 4. Bütçe tarafı (dönem) kuralları

- **Yükümlülüğe bağlı harcama** (ör. kira ödemesi `commitmentId` ile) serbest harcamadan düşülmez; havuzdan zaten ayrılmıştır. Planlanandan fazla ödenirse yalnızca fark havuzu küçültür.
- **Atlanan yükümlülük** parasını havuza geri verir.
- **Birikim** planlanan ile yapılan katkının büyüğü kadar ayrılır; fazla birikim havuzu küçültür, iki kez düşülmez.
- **Planlanmamış zorunlu gider** (sabit sınıflı ama bağlantısız, ya da `paceExempt`) havuzu küçültür ama tempo değerlendirmesine girmez.
- **Tahmini gelir** (serbest çalışan faturası gibi) kullanıcı açmadıkça plana girmez.

## 5. Silme, arşiv, denetim

| Varlık | Silme yaklaşımı |
|---|---|
| İşlem | Ters kayıt (silinmez); `voided_at` ile iptal |
| Cüzdan / kategori | Arşiv (`archived_at`); kayıtlar korunur |
| Yükümlülük, gelir kaynağı, hedef, borç | Yumuşak silme (`deleted_at`) — senkron için |
| Grup gideri | Yumuşak silme + sürüm artışı + denetim kaydı |
| Grup | Arşiv; sert silme yok |
| Hesap | Kişisel veriler kaskadla silinir; grup geçmişi üye adıyla kalır, `user_id` boşaltılır |

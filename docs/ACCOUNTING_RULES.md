# Muhasebe Kuralları

> Uygulama: `packages/financial-engine/src/ledger.ts` (motor), `supabase/migrations/…_initial_schema.sql` ve `…_phase3_personal_finance.sql` (veritabanı; türe göre doğrulama `_validate_posting`), `mobile/src/data/cycleInput.ts` ve `analysis.ts` (defterden motor girdisi ve dönem özeti).
> Testler: `test/ledger.test.ts`, `supabase/tests/personal.test.ts`, `supabase/tests/phase3-ledger.test.ts`, `supabase/tests/phase3-http.test.ts`, `mobile/src/__tests__/cycleInput.test.ts`, `analysis.test.ts`.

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

Faz 3'ten beri bu satır biçimleri sunucuda zorunludur (ADR-040): dengeli olsa bile başka biçimdeki bir kayıt (gelir kategorisine gider, eşit tutarlı cüzdan–özkaynak "gideri", aynı cüzdana transfer) reddedilir. Ters kayıtlar aslını aynaladığı için bu denetimden muaftır.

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
2. **Kredi kartı:** harcama anında gider kaydedilir (kart cüzdanı negatife gider). Ekstre ödemesi banka → kart **transferidir** (arayüzde "Kart ödemesi" olarak etiketlenir). Böylece aynı harcama iki kez sayılmaz. Kart limiti bilgidir; nakit ya da varlık sayılmaz.
3. **Taksitli alım:** toplam tutar tek gider olarak kaydedilir; bütçe motorunda `spread` politikasıyla ilk taksit alım döneminin harcaması, sonraki taksitler gelecek dönemlerin yükümlülüğüdür (`cashImpact: false`, nakit kart ekstresinde zaten sayılır). `upfront` politikası tamamını alım dönemine yazar. *Faz 3 arayüzünde taksitli kart alışverişi yoktur;* sabit giderlerdeki "Taksit" yalnızca bir plan türüdür.
4. **Verilen borç** nakitten düşer ama tüketim değildir; **alacaklar** tahsil edilene kadar kullanılabilir bakiyeye eklenmez.
5. **Borç geri ödemesi** gelir değildir; **alınan borç** gelir değildir.
6. **Grup gideri:** kişinin ödediği, kendi payı ve alacağı ayrı hesaplanır; yalnızca kendi payı gider kategorisine yazılır. Aynı gider kişisel gider olarak ikinci kez girilmez (`transactions.group_expense_id` bağı).
7. **Düzeltme = ters kayıt.** Kayıtlar değiştirilmez/silinmez; düzenleme orijinalin ters kaydı + yeni kayıttır ve tek sunucu işleminde yapılır (`correct_transaction`; yeni kayıt `replaces_id` ile bağlanır). Silme yalnızca ters kayıttır. Bir işlemin en fazla bir ters kaydı olabilir (benzersiz indeks). **Ters kayıt aslıyla aynı tarihi taşır**: hatalı kayıt kendi döneminde netleşir, geçmiş dönem özetleri kaymaz. `voided_at` istemciden yazılamaz; iptal ters kayıtla yapılır.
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
| İşlem | Ters kayıt (silinmez); düzenleme ters kayıt + yeni kayıt |
| Cüzdan / kategori | Arşiv (`archived_at`); kayıtlar korunur, arşivli hesap yeni kayıt almaz. Bakiyesi sıfır olmayan cüzdan arşivlenmez; sistem kategorisi ve kullanılmış kategori silinmez |
| Yükümlülük, gelir kaynağı, hedef, borç | Yumuşak silme (`deleted_at`) — senkron için |
| Grup gideri | Yumuşak silme + sürüm artışı + denetim kaydı |
| Grup | Arşiv; sert silme yok |
| Hesap | Kişisel veriler kaskadla silinir; grup geçmişi üye adıyla kalır, `user_id` boşaltılır |

## 6. Faz 3 kuralları (kişisel finans, ADR-040 – ADR-045)

**Açılış bakiyesi ve planlar**
- Açılış bakiyesi gelir değildir: cüzdan + özkaynak kaydıdır. Cüzdan başına tek geçerli açılış vardır; değişiklik düzeltmeyle yapılır. Sıfır açılış kayıt üretmez. Kart borcu negatif açılıştır.
- Plan para yatırmaz. Gelir planı bakiyeyi artırmaz, planlanan fatura ödenmiş sayılmaz. Bir plan oluşumu (`income_source_id`/`commitment_id` + `planned_on`) yalnızca **bir** geçerli bağlı kayıtla karşılanır; tür ve para birimi planla aynı olmalıdır. Erken yatan maaş (dönem başından en çok 10 gün önce) yine o oluşumu karşılar.
- Kurulumda tarihi geçmiş oluşum için "bakiyeme yansıdı" denirse bağlı kayıt cüzdanla birlikte yazılır ve açılış bakiyesi, kullanıcının yazdığı güncel bakiyeyi tutturacak farkı alır. Bağsız gelir alınmış sayılır; bağsız plan "beklenen" kalır.

**İade ve düzeltme farklıdır**
- İade (`refund`) kendi tarihinde gerçek bir para girişidir; seçilen gider kategorisindeki harcamayı azaltır, gelir sayılmaz.
- Düzeltme ve silme ters kayıttır; aslının tarihindedir ve hiçbir dönemde tüketim olarak sayılmaz. Ters kaydı olan kayıt ile ters kaydı birlikte hesaptan çıkarılır; düzeltmenin yenisi sayılır.

**Tutar ve tarih**
- Tutar küçük birimde sıfırdan farklı tamsayıdır, en çok ±9 007 199 254 740 991. Okuma RPC'leri tutarı metin döndürür, istemci `BigInt` ile okur (ADR-041).
- Kayıt tarihi 1990-01-01 ile kullanıcının yerel bugünü + 1 gün arasındadır. Kaydedilmiş alanlar (tür, tarih, bağlar, kur kaydı, raporlama tutarı) değişmez; yalnızca açıklama ve etiketler düzenlenir.

**Nakit, para birimi ve kur**
- Harcanabilir nakit = raporlama para birimindeki harcanabilir cüzdanlar + kart bakiyeleri (borç negatif). Kart limiti, birikim cüzdanı, alacaklar ve başka para birimindeki cüzdanlar katılmaz. Hiç nakit cüzdanı yoksa nakit bilinmiyor sayılır; motor tahmin ve grafik üretmez.
- Farklı para birimleri toplanmaz. Cüzdanlar para birimine göre ayrı toplanır; başka para birimindeki kayıtlar Bugün ve Analiz toplamlarına katılmaz ve ekranda bu söylenir.
- Farklı para birimli transfer elle girilen kurla kaydedilir: yön (`fx_base`/`fx_quote`), en çok 12 ondalıklı kur, gözlem anı, kaynak `manual`, isteğe bağlı etiket. Sunucu hedef tutarı `convert_with_rate` ile (half-even, para biriminin üssüyle; JPY 0, KWD 3) yeniden hesaplar ve istemcinin tutarıyla birebir eşleşmesini ister. Kaydedilen kur değişmez.
- Bir bacak raporlama para birimindeyse `reporting_amount` saklanır; değilse boş kalır ve ekran "Kur eksik" der. Yabancı para gider ve gelir için Faz 3'te raporlama kuru sorulmaz. Raporlama para birimini değiştirmek mevcut kayıtları yeniden yazmaz.

**Dönem özeti (Bugün "Bu dönem" ve Analiz, `analyzePeriod`)**
- Gelen gelir: dönemdeki geçerli gelir kayıtları. Ödenen faturalar: plana bağlı gider kayıtları. Harcama: kalan gider kayıtları − iadeler. Transfer ve kart ödemesi hiçbirine girmez.
- Elde kalan = gelen gelir − ödenen faturalar − harcama.
- Kategori payları onbinde birimle en büyük kalan yöntemiyle dağıtılır ve tam %100,00 eder. İadesi harcamasını aşan kategori paya katılmaz, ayrıca yazılır.
- Bugün dökümü: nakit + beklenen gelir − kalan faturalar − ayrılan (birikim ve diğer yükümlülükler) + bugünkü harcama = dönem için serbest (`cashCapacityAfterToday + spentToday`).

**CSV**
- Yalnızca geçerli kayıtlar yazılır (düzeltme izleri yok); tutar sütunu toplanınca dönemin net hareketini verir. Transferde kaynak ve hedef tutar ile kur ayrı sütunlardadır.

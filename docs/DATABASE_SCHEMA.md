# Veritabanı Şeması

> Kaynak gerçek: `supabase/migrations/` — `20261203000000_initial_schema.sql` ve ileriye dönük `20261204000000_phase1_integrity.sql` (denetim düzeltmeleri, [AUDIT_2026-12.md](AUDIT_2026-12.md)). Bu belge özet ve gerekçedir. Eski migration'lar düzenlenmez.
> Testler: `npm run test:db` (PGlite üzerinde gerçek Postgres; Supabase rolleri ve `auth.uid()` taklit edilir).

## 1. Kurallar

- Tutarlar `bigint` küçük birim; takvim günü `date`.
- Para birimi `char(3)` ve `public.currencies` tablosuna FK ile bağlı (ISO 4217 List One, ADR-024). Yeni cüzdan, grup, hedef ve profil ayarı yalnızca `active` kodu kabul eder (tetikleyici). Tarihî kodlar eski kayıtlar için okunur kalır. Hassasiyet `currencies.minor_digits`'ten gelir; varsayılan yoktur.
- Kişisel tablolarda `user_id` + **bileşik sahiplik FK'leri** (`(wallet_id, user_id) → wallets(id, user_id)`): bir kullanıcının kaydı başka kullanıcının cüzdanına/kategorisine işaret edemez — RLS'ten bağımsız ikinci savunma hattı.
- Her tabloda RLS açık; `anon` rolünün hiçbir tabloya erişimi yok; ayrıcalıklar açıkça verilir (platform varsayılanlarına güvenilmez).
- Çoklu tablo yazmaları RPC ile tek işlemde; dengeler **ertelenmiş kısıt tetikleyicileriyle** commit anında denetlenir.

## 2. Tablolar

### Kişisel

| Tablo | Amaç | Önemli kısıtlar |
|---|---|---|
| `profiles` | Hitap, dil (`locale`, BCP 47), varsayılan para birimi, saat dilimi | `auth.users` ile 1:1; `locale` ~ `dil(-Yazı)?(-BÖLGE)?` (ör. `zh-Hans`, `es-419`) |
| `currencies` | ISO 4217 kaydı: kod, sayısal kod, üs, durum, kaynak | Motor `currency.ts` ile birebir (DB testi) |
| `budget_settings` | Dönem tipi, maaş günü, kaydırma, taksit politikası, tempo eşikleri | Dönem tipine göre zorunlu alanlar |
| `wallets` | Cüzdanlar; kart için limit, ekstre ve son ödeme günü | Kart alanları yalnızca `credit_card` |
| `categories` | Varsayılan (`system_key`, i18n) + kullanıcı kategorileri, alt kategori | Gider kategorisinde harcama sınıfı zorunlu |
| `counterparties` | Borç ilişkisi kurulan kişiler (özel rehber) | Başka hesaplara bağlanmaz |
| `commitments` | Düzenli ödemeler (kira, aidat, fatura, abonelik, kredi, taksit) | `recurrence` = motor `RecurrenceRule` |
| `commitment_instances` | Tek bir vadenin istisnası (ödendi/atlandı/tutar) | Anahtar `(commitment_id, scheduled_on)` (ADR-030); satır yoksa "bekliyor" |
| `income_sources` | Gelir kaynakları, kesin/tahmini | |
| `goals`, `goal_contributions` | Hedefler ve katkılar (negatif = çekme) | Birikmiş toplam < 0 olamaz |
| `category_budgets` | Kategori limiti, uyarı eşiği (baz puan) | |
| `debts`, `debt_installments`, `debt_events` | Borç/alacak, taksit, ödeme/uzatma/silme | Ödemeler anaparayı aşamaz |
| `transactions` | Defter başlığı; istemci UUID, idempotency anahtarı, içerik özeti (`request_hash`), saat, etiketler | Yalnızca RPC yazar (ADR-027); ters kayıt aslının aynası; `voided_at` kullanılmaz |
| `transaction_entries` | Defter satırları | Para birimi başına toplam 0, ≥ 2 satır, cüzdan para birimi |

### Grup

| Tablo | Amaç | Önemli kısıtlar |
|---|---|---|
| `groups` | Ad, açıklama, tür, para birimi, bütçe, tarih aralığı, kapak | Para birimi sonradan değiştirilemez (ayrıcalık yok) |
| `group_members` | Üyeler, rol, kişi bütçesi; yer tutucu üye | Aktif kullanıcı başına tek üyelik |
| `group_invites` | Token özeti, süre, kullanım sınırı, iptal | Süre ≤ 30 gün; `token_hash` sütunu okunamaz |
| `group_expenses` | Gider, kur anlık görüntüsü, dönüştürülmüş toplam, sürüm, `request_hash` | Paylar ve dönüştürülmüş toplam sunucuda türetilir (half-even, en büyük kalan) |
| `group_expense_payers`, `group_expense_shares` | Ödeyenler ve paylar (iki para biriminde) | Üye aynı gruba ait olmalı (bileşik FK) |
| `group_settlements` | Ödemeler; beklemede/onaylı/reddedildi | Yalnızca onaylı olan bakiyeye girer |
| `audit_events` | Grup etkinlik geçmişi | Yalnızca RPC'ler yazar; üyeler okur |

## 3. RPC'ler

| Fonksiyon | Güvenlik | Açıklama |
|---|---|---|
| `post_transaction(tx, entries)` | definer, `search_path=''` | Atomik, idempotent defter kaydı; kimlik oturumdan, üyelik ve ters kayıt denetimi; farklı içerikle aynı anahtar PT409 |
| `create_group(...)` | definer | Grup + sahip üye + denetim |
| `create_group_invite(group, ttl_hours, max_uses)` | definer | Token'ı bir kez döndürür, özetini saklar |
| `accept_group_invite(token, display_name)` | definer | Tek tip hata; zaten üyeyse idempotent |
| `revoke_group_invite(id)` | definer | Yönetici |
| `save_group_expense(expense, payers, shares, expected_version)` | definer | Oluştur/düzenle; iyimser kilit (PT409) |
| `delete_group_expense(id, expected_version)` | definer | Yumuşak silme |
| `record_settlement(...)`, `respond_to_settlement(id, accept)` | definer | Ödeme ve alıcı onayı |
| `group_balances(group)` | invoker (RLS) | Motorun `groupBalances` sonucuyla birebir (testli) |
| `leave_group(group)` | definer | Bakiye 0 ve sahiplik devri şartı |

Definer fonksiyonlar `search_path = ''` ile çalışır, yetkiyi açıkça denetler. İç yardımcılar (`log_group_event`, denetim tetikleyicileri) istemciye kapalıdır.

## 4. Şartnamedeki varlıkların karşılığı

| Şartname (§20) | Karşılık |
|---|---|
| user_settings | `profiles` + `budget_settings` |
| recurring_transactions / scheduled_transactions | `commitments` + `income_sources` (kural) + `commitment_instances` (istisna) |
| budget_periods | Tablo yok: dönem ayarlardan motorla hesaplanır (tek doğruluk kaynağı) |
| debt_payments | `debt_events` |
| savings_goals / savings_contributions | `goals` / `goal_contributions` |
| group_expense_splits | `group_expense_shares` |
| exchange_rates | Kur işlemle birlikte anlık görüntü (kaydedilmiş değer); gösterge kur tablosu Faz 3'te (aşağıda) |
| notifications / notification_preferences | Faz 6 migration'ı |
| attachments | Faz 3 migration'ı (Storage kovası + RLS) |
| audit_logs | `audit_events` (grup); kişisel defter kendini ters kayıtlarla denetler |

## 5. Planlanan migration'lar

| Faz | İçerik |
|---|---|
| 3 | `attachments` + Storage politikaları, kur kaydı kolonları ve `exchange_rates`, tekrarlayan işlem taslak onayı, raporlama para birimi ayarı |
| 5 | Realtime yayınları (grup tabloları), rol değiştirme RPC'si |
| 6 | `notification_preferences`, `push_tokens`, bildirim olay günlüğü (tekilleştirme) |
| 7 | Veri dışa aktarma ve hesap silme Edge Function'ları, saklama politikası işleri |

## 6. Çok para birimi: planlanan şema (ADR-029, Faz 3)

Bugün `group_expenses.rate_to_group` (numeric(24,12)) ve defterdeki para birimi başına denge vardır. Faz 3'te ileriye dönük bir migration ile eklenecekler:

| Yer | Kolonlar | Kural |
|---|---|---|
| Dönüşüm taşıyan her kayıt (döviz transferi, grup gideri, ödeşme) | `rate_base`, `rate_quote`, `rate` (numeric(24,12)), `rate_observed_at` (timestamptz), `rate_source` (`manual`/`provider`/`official`), `rate_source_label` | Kaydedilmiş değer; INSERT sonrası değişmez. Yön açıkça saklanır. |
| `exchange_rates` (yeni) | `base`, `quote`, `rate`, `observed_at`, `source`, `source_label`, `created_by` | Yalnızca gösterge değerleme için. Elle girilen kur kullanıcıya özeldir (RLS). Sağlayıcı kuru onaydan sonra eklenir. |
| `profiles` | `reporting_currency` | Aktif ISO kodu; dil ve bölgeden bağımsız. Değişmesi hiçbir kaydı yeniden yazmaz. |

- Eski grup giderlerinde `rate_observed_at` boştur. Göç sırasında kayıt tarihiyle doldurulur ve kaynak `manual` olarak işaretlenir. Tutarlara dokunulmaz.
- SQL tarafındaki `convert_minor` motorun `convert` fonksiyonuyla aynı yuvarlamayı kullanır. Ters yön için ayrı bir SQL fonksiyonu yazılır ve eşleşme testi eklenir.
- Konsolide raporlar sunucuda toplanmaz. İstemci, motorun `valueHoldings` fonksiyonuyla değerleme zamanını ve eksik kurları gösterir.

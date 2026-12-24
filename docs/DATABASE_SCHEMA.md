# Veritabanı Şeması

> Kaynak gerçek: `supabase/migrations/` — `20261203000000_initial_schema.sql` ve ileriye dönük `20261204000000_phase1_integrity.sql` (denetim düzeltmeleri, [AUDIT_2026-12.md](AUDIT_2026-12.md)), `20261205000000_phase2_profile_onboarding.sql` (profil tercihleri, onboarding), `20261206000000_phase3_personal_finance.sql` (defter doğrulaması, düzeltme, kur kaydı, okuma RPC'leri; ADR-040, ADR-041). Bu belge özet ve gerekçedir. Eski migration'lar düzenlenmez.
> Testler: `npm test` (PGlite üzerinde gerçek Postgres; Supabase rolleri ve `auth.uid()` taklit edilir), `npm run test:db:pg` (Postgres 16), `npm run test:db:http` (yerel Supabase yığını).

## 1. Kurallar

- Tutarlar `bigint` küçük birim; takvim günü `date`. Defter satırı, plan ve kart limiti tutarları ±9 007 199 254 740 991 ile sınırlıdır (istemci JSON'da kayıpsız); toplamlar sınırsızdır ve okuma RPC'lerinde metin döner.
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
| `wallets` | Cüzdanlar; kart için limit, ekstre ve son ödeme günü | Kart alanları yalnızca `credit_card`; ekstre ve son ödeme günü birlikte ya da hiç; kayıt varken para birimi ve borç/varlık türü değişmez (tetikleyici) |
| `categories` | Varsayılan (`system_key`, i18n) + kullanıcı kategorileri, alt kategori | Gider kategorisinde harcama sınıfı zorunlu; sistem kategorisi silinmez, kayıt varken tür değişmez (tetikleyici) |
| `counterparties` | Borç ilişkisi kurulan kişiler (özel rehber) | Başka hesaplara bağlanmaz |
| `commitments` | Düzenli ödemeler (kira, aidat, fatura, abonelik, kredi, taksit) | `recurrence` = motor `RecurrenceRule` |
| `commitment_instances` | Tek bir vadenin istisnası (ödendi/atlandı/tutar) | Anahtar `(commitment_id, scheduled_on)` (ADR-030); satır yoksa "bekliyor" |
| `income_sources` | Gelir kaynakları, kesin/tahmini | |
| `goals`, `goal_contributions` | Hedefler ve katkılar (negatif = çekme) | Birikmiş toplam < 0 olamaz |
| `category_budgets` | Kategori limiti, uyarı eşiği (baz puan) | |
| `debts`, `debt_installments`, `debt_events` | Borç/alacak, taksit, ödeme/uzatma/silme | Ödemeler anaparayı aşamaz |
| `transactions` | Defter başlığı; istemci UUID, idempotency anahtarı, içerik özeti (`request_hash`), saat, etiketler. Faz 3: plan bağı (`planned_on`), düzeltme bağı (`replaces_id`), kur kaydı (`fx_base`, `fx_quote`, `fx_rate` numeric(24,12), `fx_observed_at`, `fx_source` = `manual`, `fx_source_label`), `reporting_currency` + `reporting_amount` | Yalnızca RPC yazar (ADR-027); ters kayıt aslının aynası ve aslıyla aynı tarihli; bir kayıt en çok bir kez değiştirilir; plan oluşumu tek geçerli kayıtla kapanır; kaydedilmiş alanlar değişmez (tetikleyici), yalnızca açıklama ve etiketler; `voided_at` kullanılmaz |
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
| `post_transaction(tx, entries)` | definer, `search_path=''` | Atomik, idempotent defter kaydı; kimlik oturumdan, üyelik ve ters kayıt denetimi; farklı içerikle aynı anahtar PT409. Faz 3'ten beri türe göre anlamsal doğrulama (`_validate_posting`): satır biçimi, kategori türü, arşiv, para birimi, tutar ve tarih aralığı, plan bağı, kur kaydı |
| `correct_transaction(original, reversal_id, tx?, entries?)` | definer | Ters kayıt (sunucu üretir) + isteğe bağlı yeni kayıt (`replaces_id`) tek işlemde; aynı kimliklerle tekrar `duplicate`; başkası önce düzelttiyse PT409 |
| `create_wallet(wallet, opening?)` | definer | Cüzdan + açılış bakiyesi kaydı tek işlemde; sıfır açılış kayıt üretmez |
| `wallet_balances()` | invoker (RLS) | Cüzdan başına bakiye (metin) ve satır sayısı |
| `period_totals(from, to)` | invoker (RLS) | Kategori ve para birimi başına net dönem toplamı (ters kayıtlar dahil), metin |
| `list_transactions(from, to, kinds, wallet, category, search, category_ids, cursor…, limit)` | invoker (RLS) | Geçmiş: `(occurred_on, created_at, id)` azalan imleçle sayfalama, `ILIKE` arama (joker karakterler kaçırılır), satırlar ve tutarlar metin |
| `complete_onboarding(...)` | definer | Profil tercihleri ve bütçe ayarı tek işlemde (Faz 2.1, ADR-035) |
| `create_group(...)` | definer | Grup + sahip üye + denetim |
| `create_group_invite(group, ttl_hours, max_uses)` | definer | Token'ı bir kez döndürür, özetini saklar |
| `accept_group_invite(token, display_name)` | definer | Tek tip hata; zaten üyeyse idempotent |
| `revoke_group_invite(id)` | definer | Yönetici |
| `save_group_expense(expense, payers, shares, expected_version)` | definer | Oluştur/düzenle; iyimser kilit (PT409) |
| `delete_group_expense(id, expected_version)` | definer | Yumuşak silme |
| `record_settlement(...)`, `respond_to_settlement(id, accept)` | definer | Ödeme ve alıcı onayı |
| `group_balances(group)` | invoker (RLS) | Motorun `groupBalances` sonucuyla birebir (testli) |
| `leave_group(group)` | definer | Bakiye 0 ve sahiplik devri şartı |

Definer fonksiyonlar `search_path = ''` ile çalışır, yetkiyi açıkça denetler. İç yardımcılar (`log_group_event`, denetim tetikleyicileri, `_validate_posting`, `_post_transaction`, `convert_with_rate`, Faz 3 koruma tetikleyicileri) istemciye kapalıdır. `authenticated` için çalıştırma izin listesi 22 fonksiyondur (`privileges.test.ts`).

## 4. Şartnamedeki varlıkların karşılığı

| Şartname (§20) | Karşılık |
|---|---|
| user_settings | `profiles` + `budget_settings` |
| recurring_transactions / scheduled_transactions | `commitments` + `income_sources` (kural) + `commitment_instances` (istisna) |
| budget_periods | Tablo yok: dönem ayarlardan motorla hesaplanır (tek doğruluk kaynağı) |
| debt_payments | `debt_events` |
| savings_goals / savings_contributions | `goals` / `goal_contributions` |
| group_expense_splits | `group_expense_shares` |
| exchange_rates | Kur işlemle birlikte kaydedilir (`transactions.fx_*`, grup giderinde `rate_to_group`); gösterge kur tablosu yok (otomatik kur iş listesinde) |
| notifications / notification_preferences | Faz 6 migration'ı |
| attachments | Yok: fiş eki Faz 3'te ertelendi (Storage kovası + RLS ile gelecek) |
| audit_logs | `audit_events` (grup); kişisel defter kendini ters kayıtlarla denetler |

## 5. Planlanan migration'lar

| Faz | İçerik |
|---|---|
| 3 ✅ | Kur kaydı kolonları, raporlama tutarı, plan ve düzeltme bağları, türe göre doğrulama, okuma RPC'leri (`20261206000000_phase3_personal_finance.sql`) |
| ertelendi | `attachments` + Storage politikaları (fiş eki); `exchange_rates` gösterge tablosu (otomatik kurla); tekrarlayan işlem taslak onayı (Faz 4) |
| 5 | Realtime yayınları (grup tabloları), rol değiştirme RPC'si |
| 6 | `notification_preferences`, `push_tokens`, bildirim olay günlüğü (tekilleştirme) |
| 7 | Veri dışa aktarma ve hesap silme Edge Function'ları, saklama politikası işleri |

## 6. Çok para birimi (ADR-029, ADR-041)

Faz 3'te uygulanan:

| Yer | Kolonlar | Kural |
|---|---|---|
| `transactions` (farklı para birimli transfer) | `fx_base`, `fx_quote`, `fx_rate` (numeric(24,12), en çok 12 ondalık), `fx_observed_at`, `fx_source` (yalnızca `manual`), `fx_source_label` (≤ 80 karakter) | Hepsi birlikte ya da hiçbiri. Kaydedilmiş değer; tetikleyiciyle değişmez. Yön açıkça saklanır. Sunucu hedef tutarı `convert_with_rate` ile yeniden hesaplar, istemcinin tutarıyla birebir eşleşmesini ister. |
| `transactions` | `reporting_currency`, `reporting_amount` | Kayıt anında kullanıcının raporlama para birimi (`profiles.default_currency`). Bir bacak bu para birimindeyse doldurulur; değilse ikisi de boş ("kur eksik"). Tercih değişince yeniden yazılmaz. |

- `convert_with_rate(amount, from, to, base, quote, rate)` iki yönü de kapsar: ileri yön `convert_minor` (motor `convert` ile aynı half-even), ters yön yuvarlanmış ters kur üretmeden tek bölmeyle; motorun `convertWithSnapshot` sonucuyla eşleşir (`engine-sql-parity.test.ts`, `phase3-ledger.test.ts`; JPY ve KWD dahil).
- Raporlama para birimi için ayrı sütun yoktur: `profiles.default_currency` kullanılır (Ayarlar → Dil ve bölge).

Ertelenen:

- `exchange_rates` gösterge tablosu ve sağlayıcı kuru (PRODUCT_BACKLOG B1, onay gerektirir).
- Yabancı para gider ve gelir için raporlama kuru girişi.
- Grup giderlerinde `rate_observed_at`/kaynak alanları (Faz 5).
- Konsolide raporlar sunucuda toplanmaz; istemci motorun `valueHoldings` fonksiyonuyla değerleme zamanını ve eksik kurları gösterecek.

## 7. Faz 4–7 (`20261224000000_phase4_to_7_release.sql`, `20261224010000_export_account_email.sql`)

| Konu | RPC / tablo |
|---|---|
| Borç | `create_debt`, `add_debt_event`, `remove_debt_event`, `delete_debt`: para hareketi varsa defter kaydıyla aynı işlemde |
| Hedef | `add_goal_contribution`, `remove_goal_contribution`; `goals_guard` tetikleyicisi |
| Taksit | `open_installments(p_from)`: açık taksitli kart alışverişleri |
| Grup | `preview_group_invite`, `remove_group_member`, `transfer_group_ownership`, `withdraw_settlement` |
| Gruptan kişisel deftere | `book_group_share`, `unbook_group_share`, `book_group_settlement`, `my_group_bookings` |
| Veri hakları | `legal_acceptances`, `export_my_data()`, `delete_my_account()` |
| Korumalar | Kullanıcı başına hız sınırı (`PT429`), grup başına 50 üye; `group_members.personal_budget` okunamaz |

Hedefe ya da borca bağlı işlem genel düzeltmeyle değiştirilemez (`22023`); kendi RPC'siyle geri alınır.

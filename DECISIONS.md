# Kararlar (ADR)

> Biçim: Bağlam → Karar → Gerekçe → Değerlendirilen alternatifler. Durum: **Kabul** · **Önerildi** (onay/spike bekliyor) · **Değiştirildi**.
> Yeni bağımlılık, şema değişikliği veya tasarım kararı eklenirken buraya yazılır.

## ADR-001 — Expo SDK 58 + React Native yeni mimari + Expo Router · Kabul
- **Bağlam:** iOS öncelikli, Android uyumlu, tek kod tabanı; derin bağlantı ve alt sayfa ağırlıklı navigasyon.
- **Karar:** Expo SDK 58 (RN 0.88, React 19.3, yalnızca yeni mimari), Expo Router, EAS Build. Yerel klasörler (CNG) depoya girmez.
- **Gerekçe:** Dosya tabanlı yönlendirme ile Universal Link eşlemesi doğal; EAS ile Xcode olmadan bulut derlemesi de mümkün.
- **Alternatifler:** Yalın RN CLI (bakım yükü), Flutter (TS motorunu paylaşamaz).

## ADR-002 — TypeScript 6.0 · Kabul
- **Karar:** Expo şablonunun sabitlediği `~6.0.3`. TS 7.0 (Go tabanlı) mevcut olsa da Expo araç zinciri desteği doğrulanınca geçilecek.

## ADR-003 — npm workspaces monorepo · Kabul
- **Karar:** `packages/*` (motor), ileride `mobile/`. Ek araç (Nx/Turbo) yok.
- **Gerekçe:** İki-üç paket için gereksiz bağımlılık eklememe kuralı.

## ADR-004 — Para: tam sayı küçük birim · Kabul
- **Karar:** `Minor = number` (güvenli tamsayı denetimli), ara çarpımlar `BigInt`; dönüşümde half-even; bölüşümde en büyük kalan yöntemi; DB'de `bigint`.
- **Alternatifler:** decimal.js (bağımlılık, yavaş), `numeric` her yerde (JS tarafında yine dönüşüm sorunu).

## ADR-005 — Dengeli çift taraflı defter · Kabul
- **Karar:** Her işlem ≥ 2 satır, para birimi başına toplam 0; düzeltme = ters kayıt; idempotent kayıt.
- **Gerekçe:** Transfer, kart ödemesi, borç ve grup payı gibi "gelir/gider olmayan" hareketleri yapısal olarak doğru ayırır; tutarsızlık commit anında yakalanır.
- **Alternatifler:** Tek tablo + `type` sütunu (çift sayım ve bakiye kayması riski).

## ADR-006 — Bütçe dönemi ve havuz formülü · Kabul
- **Karar:** Dönem maaş gününden maaş gününe (gün kırpma + hafta sonu kaydırma) veya sabit uzunluk. Havuz = planlanan gelir − etkin yükümlülükler − ayrılan birikim. `budget_periods` tablosu yok; dönem ayarlardan hesaplanır.
- **Gerekçe:** Tek doğruluk kaynağı; ayar değişince geçmiş dönem kayıtlarının eskimesi sorunu yok.

## ADR-007 — Tempo eşikleri · Kabul
- **Karar:** geride < 0,85 ≤ planda ≤ 1,10 < hızlı ≤ 1,30 < risk; gürültü bandı 1 günlük tutar; ilk 3 gün risk yumuşatılır; toparlanma günlüğü orijinalin %50'sinin altına inerse risk. Kullanıcı ayarlayabilir.
- **Gerekçe:** Suçlamayan, gürültüye duyarsız, somut düzeltme planı veren model (şartname §10).

## ADR-008 — Supabase, AB bölgesi, ücretsiz katman · Önerildi (onay gerekli)
- **Karar:** Postgres + Auth + Storage + Realtime + Edge Functions. Proje oluşturma kullanıcı onayıyla yapılacak.
- **Not:** KVKK md. 9 yurt dışı aktarım için standart sözleşme + Kurul bildirimi gerekir (PRIVACY.md K4).

## ADR-009 — Çevrimdışı öncelikli: SQLite + outbox · Önerildi (spike)
- **Karar:** expo-sqlite yerel kopya, outbox ile RPC'ye idempotent gönderim, `updated_at` imleciyle çekme.
- **Spike:** PowerSync (hazır senkron, ücretli katman olasılığı) ve Drizzle ORM (tipli yerel şema) Faz 2'de ölçülecek.

## ADR-010 — Çoklu tablo yazmaları RPC ile, dengeler ertelenmiş tetikleyiciyle · Kabul
- **Bağlam:** PostgREST her isteği tek işlemde çalıştırır; işlem başlığı ve satırları ayrı isteklerle yazılamaz.
- **Karar:** `post_transaction`, `save_group_expense` vb. RPC'ler; denge ve toplam denetimleri `DEFERRABLE INITIALLY DEFERRED` kısıt tetikleyicileri.

## ADR-011 — Davet token'ları yalnızca özetle saklanır · Kabul
- **Karar:** 244 bit rastgele token, `sha256` özeti, süre ≤ 30 gün, kullanım 1–50, iptal; geçersiz tüm durumlar için tek tip hata.

## ADR-012 — Navigasyon: Bugün · Analiz · + · Gruplar · Hedefler · Kabul (gözden geçirilecek)
- **Karar:** Şartnamedeki 5 sekme korunur; takvim ana ekranın "yaklaşanlar" bölümünden ve kısayoldan açılır.
- **Yeniden değerlendirme:** Kullanım verisinde takvim sık açılıyorsa Analiz ile yer değiştirir.

## ADR-013 — Grup giderinde döviz: oransal bölüşüm dönüştürülmüş toplama yeniden uygulanır · Kabul
- **Bağlam:** 100,00 € üç kişiye eşit bölününce 33,34/33,33/33,33; bu kuruş farkını kurla çarpmak eşit bölüşümü bozuyordu (1.375,27 / 1.374,86).
- **Karar:** Eşit/yüzde/pay bölüşümleri dönüştürülmüş toplam üzerinde yeniden hesaplanır; tutar bölüşümü oransal dağıtılır. Test: 4.125 ₺ → 1.375'er.

## ADR-014 — Yer tutucu üye ve hesap silmede grup geçmişinin korunması · Kabul
- **Karar:** `group_members.user_id` boş olabilir; hesap silinince üyelik yer tutucuya dönüşür, bakiye ve geçmiş bozulmaz. Kişisel veriler kaskadla silinir.

## ADR-015 — DB testleri PGlite ile · Kabul
- **Bağlam:** Docker çalışmıyor; Supabase CLI yerel yığını kurulamadı.
- **Karar:** Gerçek Postgres 17 (WASM) üzerinde Supabase rolleri ve `auth.uid()` taklidiyle RLS testleri. Faz 2'de aynı testler gerçek Supabase'e karşı da çalıştırılacak.

## ADR-016 — Yazı tipleri: OFL lisanslı açık fontlar · Kabul
- **Bağlam:** Adobe Fonts lisansı mobil uygulamaya gömmeye izin vermez.
- **Karar:** Google Fonts üzerinden açık lisanslı fontlar. Türkçe glif (ğ, ş, ı, İ, ç, ö, ü, ₺) desteği zorunlu ölçüttür ve `node design/tools/check-font-glyphs.mjs` ile doğrulanır. Tasarım yönlerinde kullanılanlar: Pusula — Schibsted Grotesk; Metronom — Archivo (geniş) + Reddit Mono; Gelgit — Nunito + Onest. Hepsi ölçütü geçti.
- **Değişiklik (2026-12-04):** JetBrains Mono, Sora ve Figtree'de ₺ (U+20BA) bulunmadığı doğrulandı ve hiçbiri kullanılmadı. Önceki aday listesi (Bricolage Grotesque, Space Grotesk, Instrument Sans vb.) geçersiz; Instrument Sans'ta da ₺ yok. Ayrıntı: [DESIGN_DIRECTIONS.md §5](docs/DESIGN_DIRECTIONS.md).
- **Not:** React Native değişken eksenleri (`fontStretch`) desteklemez; Archivo seçilirse geniş kesitler statik dosya olarak paketlenir. Seçilen yönün lisans dosyaları Faz 2'de pakete eklenir.

## ADR-017 — Bildirim stratejisi · Kabul
- **Karar:** Zamanlanabilir olaylar yerel bildirim (finansal veri sunucuya gitmez); yalnızca grup olayları push.

## ADR-018 — İstemci durum yönetimi · Önerildi
- **Karar:** TanStack Query (sunucu durumu), Zustand (UI durumu), React Hook Form + Zod (formlar). Faz 2'de iskeletle doğrulanacak.

## ADR-019 — `mobile/` iskeleti tasarım yönü seçilene kadar ertelendi · Kabul
- **Gerekçe:** Tasarım sistemi olmadan kurulan bileşen katmanı yeniden yazılırdı (çalışma kuralı 22). Bu sürede tasarımdan bağımsız iş (motor, şema, testler, belgeler) tamamlandı.

## ADR-020 — Oturum saklama · Önerildi
- **Karar:** AES anahtarı SecureStore'da, şifreli Supabase oturumu AsyncStorage'da (SecureStore 2 KB sınırı).

## ADR-021 — Sosyal giriş · Kabul
- **Karar:** Google girişi sunulursa Apple ile giriş de sunulur (App Store 4.8). Yapılandırması tamamlanmayan yöntem arayüzde gösterilmez.

## ADR-022 — Yapay zekâ ve finansal veri · Kabul
- **Karar:** Finansal veri üçüncü taraf yapay zekâya gönderilmez; OCR/doğal dil önce cihaz üstü. Bulut seçeneği ayrı açık rıza ister.

## ADR-023 — Varsayılan kategoriler `system_key` ile · Kabul
- **Karar:** Varsayılan kategoriler adsız, anahtarla saklanır; arayüz i18n'den çevirir. Kullanıcı adı verirse o gösterilir. Sağlık ve araç bakımı varsayılan olarak tempo dışı (`pace_exempt`).

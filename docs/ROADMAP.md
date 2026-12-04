# Yol Haritası

> Her faz, **tamamlanma ölçütleri** doğrulanmadan kapanmaz (şartname §26). Durum: ✅ tamam · 🔄 sürüyor · ⏳ bekliyor · ⛔ engelli.
> Engeller ve günlük durum: [PROJECT_STATUS.md](../PROJECT_STATUS.md).

## Faz 0 — Araştırma ve hazırlık ✅

- [x] Geliştirme ortamı ve MCP bağlantıları analizi ([MCP_SETUP.md](MCP_SETUP.md))
- [x] Rakip ve tasarım araştırması ([MARKET_RESEARCH.md](MARKET_RESEARCH.md))
- [x] Ürün vizyonu, gereksinimler, özellik matrisi, akışlar, ekran envanteri
- [x] Finansal iş kuralları ([ACCOUNTING_RULES.md](ACCOUNTING_RULES.md), [FINANCIAL_ENGINE.md](FINANCIAL_ENGINE.md))
- [x] Teknik mimari ve şema taslağı
- [x] Finansal motor (Faz 4'ün hesap çekirdeği öne alındı) ve DB/RLS testleri
- [x] Xcode 27.2 ve iOS 26.1 simülatörleri kullanılabilir (2026-12-04). Simulator'da yalnızca tarayıcı önizlemesi denendi; yerel uygulama Faz 2'de.

**Tamamlanma ölçütleri:** tüm Faz 0 belgeleri var · motor ve DB testleri yeşil · engeller kayıtlı.

## Faz 1 — Marka, kullanıcı deneyimi ve bütünlük ✅ (ölçütler karşılandı; açık kalanlar aşağıda)

- [x] Üç özgün tasarım yönü, renk paletleri, tipografi, logo kavramları ([DESIGN_DIRECTIONS.md](DESIGN_DIRECTIONS.md))
- [x] Beş çekirdek ekranın görsel prototipi — 3 yön × 5 ekran, rakamlar motor testiyle doğrulanmış
- [x] Fontlarda ₺ ve Türkçe karakter doğrulaması
- [x] **Yön seçimi: Gelgit** (2026-12-04, ürün sahibi; ADR-019 kapandı, ADR-025). Pusula ve Metronom arşivde.
- [x] Gelgit tasarım sistemi ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)), marka kuralları ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)), açık/koyu anlamsal token'lar (`design/tokens/gelgit.tokens.json`)
- [x] Kontrast denetimi: 100 çift (iki tema × 50), WCAG AA, `npm test` içinde
- [x] Bağımsız önizleme (`design/preview/`): 5 çekirdek ekran + aylık özet, kategori analizi, cüzdanlar, borçlar, onboarding, ayarlar (tema seçici), bakiye alt sayfası; açık ve koyu; motorun günlük serisiyle grafik
- [x] Gerçek ekran görüntüleri: 27 tarayıcı karesi + iOS Simulator (Safari) kareleri
- [x] 38 ekranın düşük doğruluklu envanteri (önizlemenin "Envanter" görünümü, [SCREEN_INVENTORY.md](SCREEN_INVENTORY.md))
- [x] Uluslararasılaştırma ve kur kararları (ADR-028, ADR-029); ISO 4217 kaydı ve kur temelleri motorda (ADR-024, `fx.ts`)
- [x] Finansal bütünlük denetimi ve düzeltmeler ([AUDIT_2026-12.md](AUDIT_2026-12.md) A1–A6)
- [x] Gerçek Postgres'te RLS, yetki kataloğu ve eşzamanlılık doğrulaması: `npm run test:db:pg`, Postgres 16.14, 56 test (ADR-031)
- [ ] Supabase HTTP katmanı (GoTrue, PostgREST, PT409 → 409) — **açık kapı** (AUDIT A7). Testi yazıldı (`http.test.ts`). `supabase start` bu ortamda çıktı vermeden takıldı. Faz 2 tamamlanma ölçütüdür.
- [ ] Durum ekranları (yükleniyor, hata, boş) — Faz 2'de bileşenlerle birlikte tasarlanır
- [ ] Uygulama ikonu boyut seti — Faz 2'de Expo ile 1024 SVG'den üretilir. Figma/Illustrator kaynak dosyası **yok** (bağlantılar doğrulanmadı, gerekli de değil).
- [ ] Tıklanabilir prototip (akış 1, 2, 5) — önizlemede kısmi: onboarding, hızlı ekleme sayfası, tema seçimi. Kaydetme gibi veri değiştiren adımlar Faz 2–3'te gerçek uygulamada.

**Tamamlanma ölçütleri:** seçilen yön belgelenmiş ✓ · token'lar (renk, tip, boşluk, köşe, hareket; gölge bilerek yok) JSON ✓ · kontrast denetimi (AA) ✓ · 38 ekranın düşük doğruluklu envanteri ✓ · i18n/kur kararları kayıtlı ✓ · yüksek öncelikli bütünlük hataları düzeltilmiş ve testli ✓.

## Faz 2 — Uygulama temeli ⏳

Giriş kapısı: Faz 1 ölçütleri ✓. Hazırlık listesi: [PROJECT_STATUS.md](../PROJECT_STATUS.md) "Faz 2 hazırlık".

- [ ] `mobile/` Expo + Expo Router + TypeScript strict. Sürümler yerelde `npx expo install` ve `expo-doctor` ile doğrulanır; ADR-001'deki sürümler körü körüne varsayılmaz.
- [ ] Token'ların koda aktarımı (`gelgit.tokens.json` → tema modülü), `useTheme()`, ham hex lint kuralı
- [ ] Görünüm tercihi `system | light | dark`: kalıcı, ilk karede doğru tema, yerel yüzeyler uyumlu (ADR-026)
- [ ] Türkçe anahtarlı çeviri kataloğu; motor içgörü/hataları kod + parametre ile arayüzde çevrilir (ADR-028)
- [ ] Dil/bölge/saat dilimi/para birimi ayrı ayarlar (BCP 47); `Intl` kapsamı Hermes'te doğrulanır
- [ ] Mantıksal `start`/`end` stiller, RTL'ye hazır simge ve gezinme; kodda sabit para biçimi yok (motor + `Intl`)
- [ ] Para birimi seçiciler yalnızca ISO 4217 `active` kodları sunar (ADR-024)
- [ ] Onboarding ve kimlik doğrulama (e-posta; Apple/Google yapılandırma sonrası)
- [ ] Supabase projesi (AB bölgesi, ücretsiz katman — **onay gerekli**), migration'ların uygulanması; AUDIT A7 kapısının kapanması
- [ ] Biyometrik kilit, güvenli oturum
- [ ] jest-expo bileşen testleri, Maestro ile ilk E2E

**Tamamlanma ölçütleri:** iOS Simulator'da kayıt → onboarding → ana ekran akışı çalışır ve ekran görüntüleriyle incelenmiştir · açık/koyu/sistem tercihi yanıp sönmeden çalışır · Android emülatörde açılır · RLS testleri gerçek Supabase'e karşı da geçer · CI yeşil.

## Faz 3 — Kişisel finans ⏳

- [ ] Cüzdanlar, kredi kartı ayrıntıları
- [ ] Gelir, gider, transfer, iade; düzenleme = ters kayıt
- [ ] Kategoriler (oluştur/düzenle/arşivle)
- [ ] İşlem geçmişi, arama, filtre; fiş eki (Storage)
- [ ] Ana ekran (motorla canlı)
- [ ] Temel analizler + CSV dışa aktarma
- [ ] Para birimine özgü tutar girişi (üs kayıttan), döviz transferinde kur kaydı (yön, zaman, kaynak), elle kur girişi
- [ ] Raporlama para birimi ayarı (varsayılan TRY); değiştirmek kayıtları yeniden yazmaz

**Tamamlanma ölçütleri:** şartname §25 senaryolarından gelir/gider ekleme, düzenleme, silme, transfer, kart ödemesi E2E testleri geçer · yerel ve sunucu bakiyeleri motorla aynı.

## Faz 4 — Finansal hesaplama motoru (arayüz) ⏳

- [x] Motor çekirdeği (dönem, havuz, günlük/haftalık, tempo, tahmin, kategori bütçesi, nakit akışı)
- [ ] Harcama planı ekranı, eşik ayarları, içgörü kartları
- [ ] Tekrarlayan işlem onay akışı

**Tamamlanma ölçütleri:** ana ekran ve plan ekranındaki her rakam motor testleriyle eşleşen senaryolarla E2E'de doğrulanır · ay, yıl, şubat ve artık yıl geçişleri cihaz saatini değiştirerek test edilir.

## Faz 5 — Borçlar ve sosyal finans ⏳

- [ ] Borç/alacak ekranları
- [ ] Gruplar, davet bağlantıları, ertelenmiş derin bağlantı
- [ ] Ortak giderler, sadeleştirme, ödeme onayı, etkinlik geçmişi
- [ ] Realtime güncellemeler; RPC hız sınırlama
- [ ] Çok para birimli grup giderleri: kaydedilmiş kur, sunucuda türetilen paylar, grup para biriminde hesaplaşma; çift sayım olmadığının testi

**Tamamlanma ölçütleri:** iki simülatörle (iki kullanıcı) davet → katılma → gider → hesaplaşma uçtan uca · yetkisiz erişim testleri gerçek Supabase'te geçer.

## Faz 6 — Hedefler ve gelişmiş özellikler ⏳

- [ ] Birikim hedefleri, takvim, simülatör ekranları
- [ ] Bildirimler (yerel + push), sessiz saatler, tekilleştirme
- [ ] Çevrimdışı kullanım (SQLite + outbox) ve senkron
- [ ] Abonelik takibi
- [ ] Çok para birimli raporlama, hedef ve tahmin ekranları: değerleme zamanı, eksik/eski kur etiketi (`valueHoldings`)
- [ ] İsteğe bağlı kur sağlayıcısı: lisanslı kaynakların karşılaştırılması (MKD kapsamı, sıklık, sınırlar, önbellek, atıf, yedek) → **onay gerekli**; çevrimdışıyken son kayıt + "eski" etiketi

**Tamamlanma ölçütleri:** uçak modunda gider ekle → bağlantı gelince tek kayıt oluşur (E2E) · aynı olay için ikinci bildirim gelmez.

## Faz 7 — Ürün kalitesi ⏳

- [ ] Görsel iyileştirme turu (simülatör ekran görüntüleriyle), performans profili
- [ ] Erişilebilirlik denetimi (VoiceOver, TalkBack, Dynamic Type)
- [ ] Güvenlik denetimi, Supabase danışman çıktıları sıfır
- [ ] Veri dışa aktarma, hesap silme Edge Function'ları
- [ ] Fiziksel cihaz testleri
- [ ] Uluslararası arayüz test matrisi: sözde yerelleştirme, Arapça RTL, Çince/Devanagari glifleri, Arapça-Hint rakamları, Hint gruplaması, karışık yönlü tutar

**Tamamlanma ölçütleri:** kritik/yüksek hata yok · soğuk açılış ve kaydırma hedefleri tutturulmuş · a11y kontrol listesi tam.

## Faz 8 — Yayın hazırlığı ⏳

- [ ] TestFlight ve Play iç test kanalı (**onay gerekli**: Apple Developer, Google Play hesapları ücretlidir)
- [ ] Mağaza görselleri, tanıtım videosu
- [ ] Gizlilik politikası ve kullanım koşulları taslakları (hukuki doğrulama gerekli)
- [ ] RELEASE_PLAN.md, sürüm notları

**Tamamlanma ölçütleri:** PRIVACY.md'deki KVKK/GDPR maddeleri uzmanla doğrulanmış · mağaza incelemesine hazır yapı.

## V2-i18n — Uluslararası sürüm ⏳

Türkçe ilk sürümü geciktirmeyen ayrı bir sürüm (ADR-028).

- [ ] Altı hedef dil: `tr`, `en`, `zh-Hans`, `hi`, `es`, `ar` (sıralama Ethnologue'a göre yayından önce yeniden doğrulanır)
- [ ] Profesyonel çeviri ve anadili konuşan kişilerin incelemesi; çeviriye gerçek kullanıcı verisi gönderilmez
- [ ] RTL ve yazıya özgü font doğrulaması, bölgesel biçimler, mağaza yerelleştirmesi
- [ ] Hedef pazarlar için hukuk, gizlilik ve mağaza gereklilikleri yeniden değerlendirilir. Doğrulanmadan uyumluluk iddia edilmez.

## Sonraki sürümler (V2+)

Fiş OCR (cihaz üstü), doğal dil/sesli giriş, widget, Kısayollar, karşı taraf borç onayı, aile yönetimi (premium), gelişmiş raporlar.

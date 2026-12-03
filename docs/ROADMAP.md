# Yol Haritası

> Her faz, **tamamlanma ölçütleri** doğrulanmadan kapanmaz (şartname §26). Durum: ✅ tamam · 🔄 sürüyor · ⏳ bekliyor · ⛔ engelli.
> Engeller ve günlük durum: [PROJECT_STATUS.md](../PROJECT_STATUS.md).

## Faz 0 — Araştırma ve hazırlık 🔄 (neredeyse tamam)

- [x] Geliştirme ortamı ve MCP bağlantıları analizi ([MCP_SETUP.md](MCP_SETUP.md))
- [x] Rakip ve tasarım araştırması ([MARKET_RESEARCH.md](MARKET_RESEARCH.md))
- [x] Ürün vizyonu, gereksinimler, özellik matrisi, akışlar, ekran envanteri
- [x] Finansal iş kuralları ([ACCOUNTING_RULES.md](ACCOUNTING_RULES.md), [FINANCIAL_ENGINE.md](FINANCIAL_ENGINE.md))
- [x] Teknik mimari ve şema taslağı
- [x] Finansal motor (Faz 4'ün hesap çekirdeği öne alındı) ve DB/RLS testleri

**Tamamlanma ölçütleri:** tüm Faz 0 belgeleri var · motor ve DB testleri yeşil · engeller kayıtlı.
Kalan: Xcode kurulumu (kullanıcı eylemi) sonrası iOS Simulator doğrulaması.

## Faz 1 — Marka ve kullanıcı deneyimi 🔄

- [x] Üç özgün tasarım yönü, renk paletleri, tipografi, logo kavramları ([DESIGN_DIRECTIONS.md](DESIGN_DIRECTIONS.md))
- [x] Beş çekirdek ekranın görsel prototipi (ana ekran, ortak harcama, hedefler, hızlı ekleme, takvim) — 3 yön × 5 ekran, rakamlar motor testiyle doğrulanmış
- [x] Fontlarda ₺ ve Türkçe karakter doğrulaması, temel renk çiftlerinin kontrast denetimi
- [ ] **Kullanıcının yön seçimi** ⛔ (karar bekliyor)
- [ ] Seçilen yönde tam tasarım sistemi (DESIGN_SYSTEM.md, BRAND_GUIDELINES.md), açık/koyu tema, durum ekranları
- [ ] Uygulama ikonu üretimi (tüm boyutlar), Figma/Illustrator kaynak dosyaları
- [ ] Tıklanabilir prototip (akış 1, 2, 5)

**Tamamlanma ölçütleri:** seçilen yön belgelenmiş · token'lar (renk, tip, boşluk, köşe, gölge, hareket) JSON olarak dışa aktarılmış · kontrast denetimi (AA) geçmiş · 38 ekranın düşük doğruluklu tel çerçevesi.

## Faz 2 — Uygulama temeli ⏳

- [ ] `mobile/` Expo SDK 58 + Expo Router + TypeScript strict
- [ ] Tasarım sisteminin kodda uygulanması (token'lar, temel bileşenler, alt sayfa, tema)
- [ ] i18n altyapısı (tr), sayı/tarih biçimlendirme motorla ortak
- [ ] Onboarding ve kimlik doğrulama (e-posta; Apple/Google yapılandırma sonrası)
- [ ] Supabase projesi (AB bölgesi, ücretsiz katman — **onay gerekli**), migration'ların uygulanması
- [ ] Biyometrik kilit, güvenli oturum
- [ ] jest-expo bileşen testleri, Maestro ile ilk E2E

**Tamamlanma ölçütleri:** iOS Simulator'da kayıt → onboarding → ana ekran akışı çalışır ve ekran görüntüleriyle incelenmiştir · Android emülatörde açılır · RLS testleri gerçek Supabase'e karşı da geçer · CI yeşil.

## Faz 3 — Kişisel finans ⏳

- [ ] Cüzdanlar, kredi kartı ayrıntıları
- [ ] Gelir, gider, transfer, iade; düzenleme = ters kayıt
- [ ] Kategoriler (oluştur/düzenle/arşivle)
- [ ] İşlem geçmişi, arama, filtre; fiş eki (Storage)
- [ ] Ana ekran (motorla canlı)
- [ ] Temel analizler + CSV dışa aktarma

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

**Tamamlanma ölçütleri:** iki simülatörle (iki kullanıcı) davet → katılma → gider → hesaplaşma uçtan uca · yetkisiz erişim testleri gerçek Supabase'te geçer.

## Faz 6 — Hedefler ve gelişmiş özellikler ⏳

- [ ] Birikim hedefleri, takvim, simülatör ekranları
- [ ] Bildirimler (yerel + push), sessiz saatler, tekilleştirme
- [ ] Çevrimdışı kullanım (SQLite + outbox) ve senkron
- [ ] Abonelik takibi

**Tamamlanma ölçütleri:** uçak modunda gider ekle → bağlantı gelince tek kayıt oluşur (E2E) · aynı olay için ikinci bildirim gelmez.

## Faz 7 — Ürün kalitesi ⏳

- [ ] Görsel iyileştirme turu (simülatör ekran görüntüleriyle), performans profili
- [ ] Erişilebilirlik denetimi (VoiceOver, TalkBack, Dynamic Type)
- [ ] Güvenlik denetimi, Supabase danışman çıktıları sıfır
- [ ] Veri dışa aktarma, hesap silme Edge Function'ları
- [ ] Fiziksel cihaz testleri

**Tamamlanma ölçütleri:** kritik/yüksek hata yok · soğuk açılış ve kaydırma hedefleri tutturulmuş · a11y kontrol listesi tam.

## Faz 8 — Yayın hazırlığı ⏳

- [ ] TestFlight ve Play iç test kanalı (**onay gerekli**: Apple Developer, Google Play hesapları ücretlidir)
- [ ] Mağaza görselleri, tanıtım videosu
- [ ] Gizlilik politikası ve kullanım koşulları taslakları (hukuki doğrulama gerekli)
- [ ] RELEASE_PLAN.md, sürüm notları

**Tamamlanma ölçütleri:** PRIVACY.md'deki KVKK/GDPR maddeleri uzmanla doğrulanmış · mağaza incelemesine hazır yapı.

## Sonraki sürümler (V2+)

Fiş OCR (cihaz üstü), doğal dil/sesli giriş, widget, Kısayollar, İngilizce, karşı taraf borç onayı, aile yönetimi (premium), gelişmiş raporlar.

# Özellik Matrisi

> Durum anahtarı: ✅ tamam ve testli · 🧪 motor/DB katmanı tamam, arayüz yok · 📐 tasarım/şartname aşamasında · ⏳ planlı.
> "Faz" sütunu [ROADMAP.md](ROADMAP.md) ile aynıdır. "Plan": Ücretsiz (Ü) / Olası premium (P).
> Son güncelleme: 2026-12-24. ✅ burada "uygulamada çalışıyor ve testli" demektir; Android ve barındırılan sunucu hiçbir satırda doğrulanmadı.

| Alan | Özellik | Faz | Plan | Durum | Not |
|---|---|---|---|---|---|
| Hesap | E-posta kayıt/giriş, şifre sıfırlama | 2 | Ü | ✅ | Supabase Auth |
| Hesap | Apple ile giriş | 2 | Ü | ⏳ | Geliştirici hesabı + Services ID gerekir |
| Hesap | Google ile giriş | 2 | Ü | ⏳ | OAuth istemcisi gerekir; Apple ile birlikte |
| Hesap | Biyometrik kilit | 2 | Ü | ✅ | Uygulama kilidi; gerçek Face ID denenmedi |
| Onboarding | İlerlemeli onboarding | 2 | Ü | ✅ | İki adım + atlanabilir kurulum |
| Görünüm | Açık / koyu / sistem tema tercihi, kalıcı, yanıp sönmesiz | 2 | Ü | ✅ | Token'lar ve önizleme hazır (ADR-025, ADR-026); yerel uygulama Faz 2 |
| Defter | Çift taraflı defter, ters kayıt, idempotent kayıt | 3 | Ü | ✅ | Motor + `post_transaction` RPC |
| Defter | Gelir / gider / transfer / iade | 3 | Ü | ✅ | |
| Defter | Kart harcaması + ekstre ödemesi (çift sayım yok) | 3 | Ü | ✅ | Taksit dahil (ADR-049) |
| Defter | Döviz transferi (fx hesabı) | 3 | Ü | ✅ | Kur kaydı kolonları (yön, zaman, kaynak) Faz 3 migration'ında |
| Para birimi | ISO 4217 kaydı: 155 aktif itibari para, kesin üsler, tarihî kodlar | 2 | Ü | ✅ | Motor + SQL eşleşme testi (ADR-024) |
| Para birimi | Kur kaydı, iki yönlü dönüşüm, eskime, kaydedilmiş/gösterge değer ayrımı | 3 | Ü | ✅ | `fx.ts` (ADR-029); arayüz yok |
| Para birimi | Raporlama para birimi seçimi (varsayılan TRY) | 3 | Ü | ✅ | Dil ve bölgeden bağımsız |
| Para birimi | Konsolide çok para birimli raporlar (eksik/eski kur etiketi) | 6 | Ü | 🧪 | Motor `valueHoldings`; ekran Faz 6 |
| Para birimi | Otomatik kur sağlayıcısı | 6–7 | Ü | ⏳ | Değerlendirme + **onay**; bugün yalnızca elle kur |
| Defter | Fiş fotoğrafı (eki) | 3 | Ü | ⏳ | Storage + boyut/MIME denetimi |
| Kategori | Varsayılan kategoriler (§7), oluştur/düzenle/arşivle | 3 | Ü | 🧪 | `system_key` ile i18n |
| Cüzdan | Çoklu cüzdan türü, kredi kartı alanları | 3 | Ü | 🧪 | |
| Tekrar | Tekrarlayan işlem kuralları + onaya sunma | 3 | Ü | 🧪 | `recurrence` motoru; onay arayüzü yok |
| Motor | Dönem (maaş günü / sabit uzunluk) | 4 | Ü | ✅ | |
| Motor | Serbest bütçe, günlük/haftalık harcanabilir, eğlence parası | 4 | Ü | ✅ | |
| Motor | Harcama temposu (5 durum, eşikler) | 4 | Ü | ✅ | |
| Motor | Dönem sonu tahmini (plan / mevcut hız / alacaklı) | 4 | Ü | ✅ | |
| Motor | Kategori bütçeleri | 4 | Ü | ✅ | |
| Motor | Taksit dağıtımı | 4 | Ü | ✅ | |
| Motor | Türkçe içgörü metinleri | 4 | Ü | ✅ | `i18n/tr.ts`; Faz 2'de arayüz kataloğuna taşınır |
| Motor | Dönem grafiği için günlük seri (gerçek / plan / bu hızla) | 4 | Ü | ✅ | `cycleSeries`; önizleme bunu çizer |
| Borç | Borç/alacak, kısmi ödeme, uzatma, taksit, gecikme | 5 | Ü | ✅ | |
| Borç | Karşı taraf onayı | V2 | Ü | ⏳ | Gizlilik incelemesi gerekli |
| Grup | Grup oluşturma, üyeler, yer tutucu üye | 5 | Ü | ✅ | |
| Grup | Davet bağlantısı (özet, süre, kullanım sınırı, iptal) | 5 | Ü | ✅ | |
| Grup | Ertelenmiş derin bağlantı (uygulama yoksa) | 5 | Ü | 📐 | Universal Links + AASA |
| Grup | Eşit / yüzde / tutar / pay bölüşümü, çoklu ödeyen | 5 | Ü | ✅ | |
| Grup | Çoklu para birimi (kur anlık görüntüsü) | 5 | Ü | ✅ | |
| Grup | Borç sadeleştirme, mutabakat ve onay | 5 | Ü | ✅ | |
| Grup | Etkinlik geçmişi (denetim) | 5 | Ü | ✅ | `audit_events` |
| Grup | Gerçek zamanlı güncellemeler | 5 | Ü | ⏳ | Supabase Realtime |
| Hedef | Çoklu hedef, gereksinim, öncelik şelalesi, öneriler | 6 | Ü | ✅ | |
| Hedef | Ayrılmış para çakışma denetimi | 6 | Ü | ✅ | |
| Takvim | Finansal takvim (gerçek / planlı ayrımı) | 6 | Ü | ✅ | |
| Simülatör | Satın alma simülasyonu | 6 | Ü (temel) / P (gelişmiş) | ✅ | Hızlı eklemede etki önizlemesi |
| Analiz | Temel analizler + CSV | 3 | Ü | ✅ | |
| Analiz | Gelişmiş rapor, uzun geçmiş, XLSX/PDF | 7 | P | ⏳ | |
| Bildirim | Yerel hatırlatmalar, sessiz saat, tekilleştirme | 6 | Ü | ✅ | Seçilen tek saatte; cihazda planlanır |
| Bildirim | Grup olayları için push | 6 | Ü | ⏳ | Expo push |
| Çevrimdışı | SQLite + outbox senkron | 6 | Ü | ⏳ | DB idempotency hazır |
| Ek | Fiş OCR (cihaz üstü) | V2 | P | ⏳ | Önce cihaz üstü; bulut OCR yalnızca rızayla |
| Ek | Doğal dil / sesle giriş | V2 | Ü | ⏳ | Cihaz üstü ayrıştırma öncelikli |
| Ek | Widget, Kısayollar | V2 | Ü/P | ⏳ | |
| Ek | Abonelik takibi | 6 | Ü | ✅ | `commitments.kind = 'subscription'` |
| Ek | Harcamasız gün, haftalık/yıllık özet | V2 | Ü | ⏳ | |
| Dil | Türkçe anahtarlı katalog, BCP 47 ayarları, RTL'ye hazır bileşenler | 2 | Ü | 📐 | ADR-028; `profiles.locale` BCP 47 alt kümesine genişletildi (🧪) |
| Dil | `en`, `zh-Hans`, `hi`, `es`, `ar` çevirileri | V2-i18n | Ü | ⏳ | Profesyonel çeviri + anadili inceleme; ayrı uluslararası sürüm |
| Gizlilik | Veri dışa aktarma (KVKK erişim hakkı) | 7 | Ü | ✅ | JSON, uygulama içinden |
| Gizlilik | Hesap silme | 7 | Ü | ✅ | Uygulama içinden, parola onaylı |

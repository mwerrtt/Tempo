# Özellik Matrisi

> Durum anahtarı: ✅ tamam ve testli · 🧪 motor/DB katmanı tamam, arayüz yok · 📐 tasarım/şartname aşamasında · ⏳ planlı.
> "Faz" sütunu [ROADMAP.md](ROADMAP.md) ile aynıdır. "Plan": Ücretsiz (Ü) / Olası premium (P).
> Son güncelleme: 2026-12-04.

| Alan | Özellik | Faz | Plan | Durum | Not |
|---|---|---|---|---|---|
| Hesap | E-posta kayıt/giriş, şifre sıfırlama | 2 | Ü | ⏳ | Supabase Auth |
| Hesap | Apple ile giriş | 2 | Ü | ⏳ | Geliştirici hesabı + Services ID gerekir |
| Hesap | Google ile giriş | 2 | Ü | ⏳ | OAuth istemcisi gerekir; Apple ile birlikte |
| Hesap | Biyometrik kilit | 2 | Ü | ⏳ | expo-local-authentication |
| Onboarding | İlerlemeli onboarding | 2 | Ü | 📐 | Tasarım yönü seçimini bekliyor |
| Defter | Çift taraflı defter, ters kayıt, idempotent kayıt | 3 | Ü | 🧪 | Motor + `post_transaction` RPC |
| Defter | Gelir / gider / transfer / iade | 3 | Ü | 🧪 | |
| Defter | Kart harcaması + ekstre ödemesi (çift sayım yok) | 3 | Ü | 🧪 | |
| Defter | Döviz transferi (fx hesabı) | 3 | Ü | 🧪 | |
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
| Motor | Türkçe içgörü metinleri | 4 | Ü | ✅ | `i18n/tr.ts` |
| Borç | Borç/alacak, kısmi ödeme, uzatma, taksit, gecikme | 5 | Ü | 🧪 | |
| Borç | Karşı taraf onayı | V2 | Ü | ⏳ | Gizlilik incelemesi gerekli |
| Grup | Grup oluşturma, üyeler, yer tutucu üye | 5 | Ü | 🧪 | |
| Grup | Davet bağlantısı (özet, süre, kullanım sınırı, iptal) | 5 | Ü | 🧪 | |
| Grup | Ertelenmiş derin bağlantı (uygulama yoksa) | 5 | Ü | 📐 | Universal Links + AASA |
| Grup | Eşit / yüzde / tutar / pay bölüşümü, çoklu ödeyen | 5 | Ü | 🧪 | |
| Grup | Çoklu para birimi (kur anlık görüntüsü) | 5 | Ü | 🧪 | |
| Grup | Borç sadeleştirme, mutabakat ve onay | 5 | Ü | 🧪 | |
| Grup | Etkinlik geçmişi (denetim) | 5 | Ü | 🧪 | `audit_events` |
| Grup | Gerçek zamanlı güncellemeler | 5 | Ü | ⏳ | Supabase Realtime |
| Hedef | Çoklu hedef, gereksinim, öncelik şelalesi, öneriler | 6 | Ü | 🧪 | |
| Hedef | Ayrılmış para çakışma denetimi | 6 | Ü | 🧪 | |
| Takvim | Finansal takvim (gerçek / planlı ayrımı) | 6 | Ü | 🧪 | |
| Simülatör | Satın alma simülasyonu | 6 | Ü (temel) / P (gelişmiş) | 🧪 | |
| Analiz | Temel analizler + CSV | 3 | Ü | ⏳ | |
| Analiz | Gelişmiş rapor, uzun geçmiş, XLSX/PDF | 7 | P | ⏳ | |
| Bildirim | Yerel hatırlatmalar, sessiz saat, tekilleştirme | 6 | Ü | ⏳ | |
| Bildirim | Grup olayları için push | 6 | Ü | ⏳ | Expo push |
| Çevrimdışı | SQLite + outbox senkron | 6 | Ü | ⏳ | DB idempotency hazır |
| Ek | Fiş OCR (cihaz üstü) | V2 | P | ⏳ | Önce cihaz üstü; bulut OCR yalnızca rızayla |
| Ek | Doğal dil / sesle giriş | V2 | Ü | ⏳ | Cihaz üstü ayrıştırma öncelikli |
| Ek | Widget, Kısayollar | V2 | Ü/P | ⏳ | |
| Ek | Abonelik takibi | 6 | Ü | 🧪 | `commitments.kind = 'subscription'` |
| Ek | Harcamasız gün, haftalık/yıllık özet | V2 | Ü | ⏳ | |
| Ek | İngilizce dil | V2 | Ü | ⏳ | i18n altyapısı Faz 2'de |
| Gizlilik | Veri dışa aktarma (KVKK erişim hakkı) | 7 | Ü | ⏳ | |
| Gizlilik | Hesap silme | 7 | Ü | 🧪 | DB tarafı testli; Edge Function gerekli |

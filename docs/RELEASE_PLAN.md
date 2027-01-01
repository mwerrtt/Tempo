# Yayın Planı

> Son güncelleme: 2026-12-24. Kod tarafı hazırlandı; mağazaya çıkış aşağıdaki **A** listesindeki kararlar ve hesaplar olmadan yapılamaz. Bu belge hukuki görüş değildir.

## A. Yalnızca ürün sahibinin yapabileceği işler

| # | İş | Neden |
|---|---|---|
| A1 | Veri sorumlusunu belirle: ad/unvan, açık adres, destek e-postası | Aydınlatma metninde zorunlu (KVKK m.10). Uygulama bu bilgiler olmadan mağaza derlemesi üretmez |
| A2 | Aydınlatma metnini ve kullanım koşullarını hukukçuya incelet | Metinler [mobile/src/legal/documents.ts](../mobile/src/legal/documents.ts) içinde. Özellikle: hukuki sebepler, 30 günlük yedek süresi, sorumluluk maddesi, tüketici hükümleri |
| A3 | Barındırılan Supabase projesini aç (ADR-008) | Ücretli plan yedek ve kesintisiz çalışma için önerilir. Bölge seçimi aydınlatma metnindeki "sunucunun yeri" ile aynı olmalı |
| A4 | Yurt dışı aktarım (KVKK m.9): Supabase ile Kurul'un standart sözleşmesini imzala, **imzadan sonra 5 iş günü içinde** Kurul'a bildir | Supabase'in Türkiye bölgesi yok. Sağlayıcı bu metni imzalamıyorsa barındırma kararı yeniden ele alınmalı: yayını durdurabilecek en önemli madde |
| A5 | VERBİS yükümlülüğünü mali müşavir/hukukçuyla doğrula | Küçük ölçekli işletmeler için çalışan ve bilanço eşikli istisna var; eşikler değişiyor ([PRIVACY.md](PRIVACY.md) K5) |
| A6 | Apple Developer ve Google Play hesaplarını aç (ücretli) | Google, 13 Kasım 2023'ten sonra açılan **kişisel** hesaplardan üretime geçmeden önce en az 12 test kullanıcısıyla 14 gün kesintisiz kapalı test istiyor |
| A7 | Alan adı ve herkese açık sayfa | Gizlilik, koşullar ve hesap silme sayfası. Google, uygulamayı yüklemeden erişilebilen bir silme bağlantısı istiyor |
| A8 | İşlemsel e-posta (SMTP) sağlayıcısı seç | Supabase'in yerleşik e-postası üretim için değildir. Sağlayıcı yeni bir veri işleyendir: aydınlatma metnine eklenmeli, yurt dışındaysa A4 onun için de geçerli |

## B. Ortam değişkenleri

Şablon: [mobile/.env.example](../mobile/.env.example). Değerler depoya yazılmaz; EAS ortam değişkenlerinde ya da derlemeyi yapan kabukta durur. Denetim:

```bash
npm run release:check -w @tempo/mobile
```

`TEMPO_RELEASE=1` ile yapılan derleme aynı denetimden geçer ve eksikte durur. Metin değişirse sürüm tarihi değişir ve `TEMPO_LEGAL_REVIEWED_VERSION` yeniden onay ister.

Herkese açık sayfaları üret (`mobile/dist/legal/`, depoya girmez), sonra kendi alan adında yayımla:

```bash
npm run legal:build -w @tempo/mobile
```

## C. Supabase üretim kurulumu

1. Projeyi bağla ve migration'ları uygula (`supabase link`, `supabase db push`). `db reset` kullanılmaz.
2. Auth: e-posta doğrulaması **açık** (yerelde kapalı; uygulama iki durumu da destekler), en az 8 karakter parola, sızdırılmış parola denetimi açık (plana bağlı), Türkçe şablonlar `supabase/templates/`.
3. Site URL'yi A7'deki alan adına ayarla: doğrulama bağlantısı oraya döner.
4. Kendi SMTP sağlayıcını bağla.
5. Database Advisors çıktısını sıfırla. Yalnızca `public` şeması API'ye açık olmalı.
6. Yedekleri aç ve bir geri yükleme denemesi yap. Saklama süresi 30 günü aşmamalı (aydınlatma metni bunu söylüyor).
7. Sentetik hesapla duman testi: kayıt → doğrulama → harcama → grup daveti → veri indirme → hesap silme.

## D. Derleme ve mağaza

1. Ana sürüm numarasını `mobile/app.config.ts` içinde yükselt (`0.1.0` → `1.0.0`).
2. EAS (`eas build --profile production`) ya da yerel Xcode arşivi (`TEMPO_RELEASE=1 npx expo prebuild --clean`). `eas.json` hazır; Expo hesabı gerekir.
3. TestFlight ve Play kapalı testinde en az bir gerçek iPhone ve Android cihaz: VoiceOver/TalkBack, Face ID, bildirim, zayıf bağlantı.
4. Mağaza formları için hazır yanıtlar: [STORE_LISTING.md](STORE_LISTING.md).
5. App Review notuna çalışan bir demo hesabı ekle.

## E. Yayın sonrası

- İlgili kişi başvurularına en geç 30 gün içinde yanıt; ihlalde Kurul'a 72 saat içinde bildirim ([PRIVACY.md](PRIVACY.md) §7).
- Bağımlılık güvenlik uyarılarını aylık gözden geçir.
- Şema değişikliği yalnızca ileri yönlü migration ile; eski uygulama sürümü çalışmaya devam etmeli.

## F. İlk sürümde bilerek olmayanlar

Çevrimdışı kayıt, grup için canlı güncelleme ve push, Apple/Google ile giriş, fiş fotoğrafı, otomatik kur, PDF/XLSX rapor. Arayüzde bunlara dair düğme yoktur ve mağaza metninde vaat edilmez.

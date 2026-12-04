/**
 * Türkçe katalog (ADR-028). Kullanıcıya görünen her metin bir anahtarla buradan
 * gelir; bileşenlerde Türkçe metin sabiti yazılmaz. Anahtarlar düz ve noktalıdır,
 * parametreler `{ad}` biçimindedir; i18next ve FormatJS kataloglarına doğrudan taşınabilir.
 */
export const tr = {
  'brand.slogan': 'Ay boyu akışını gör.',
  'home.settings': 'Ayarlar',
  'settings.appearance.title': 'Görünüm',
  'settings.appearance.system': 'Sistem',
  'settings.appearance.light': 'Açık',
  'settings.appearance.dark': 'Koyu',
  'settings.appearance.systemHint': 'Cihazın açık/koyu ayarını izler',
  'settings.appearance.fixedHint': 'Cihaz ayarı değişse de sabit kalır',
  'settings.appearance.note':
    'Sistem seçeneği cihazın açık/koyu ayarını izler. Seçim bu cihazda saklanır ve açılışta ilk kareden önce uygulanır.',
  'settings.appearance.current': 'Şu an: {value}',
} as const;

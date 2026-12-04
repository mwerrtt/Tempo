import { t } from '../i18n';
import { tr } from '../i18n/tr';

describe('Türkçe katalog', () => {
  it('her anahtarın boş olmayan metni var; arayüz metninde emoji yok', () => {
    for (const [key, message] of Object.entries(tr) as [string, string][]) {
      expect(message.trim().length).toBeGreaterThan(0);
      expect(`${key}: ${message}`).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });

  it('parametreleri doldurur; eksik parametre görünür kalır', () => {
    expect(t('settings.appearance.current', { value: 'Koyu' })).toBe('Şu an: Koyu');
    expect(t('settings.appearance.current')).toBe('Şu an: {value}');
    expect(t('settings.appearance.current', {})).toBe('Şu an: {value}');
  });
});

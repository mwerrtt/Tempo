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

  // iPhone SE denetimi (2026-12-08): sayı ile "gün" ayrı satıra düşüyordu ("32" / "gün",
  // "26/32." / "gün"); bölünmez boşluk birlikte tutar.
  it('gün sayısı ile "gün" arasında bölünmez boşluk', () => {
    expect(t('onboarding.cycle.range', { range: '1 Ara – 31 Ara', n: 31 })).toBe('1 Ara – 31 Ara · 31\u00a0gün');
    expect(t('analysis.current', { range: '13 Kas – 14 Ara', day: 26, len: 32 })).toBe('Bu dönem · 13 Kas – 14 Ara · 26/32.\u00a0gün');
  });

  it('plan formunda gün uyarısı plana özgü; silme açıklaması Türkçe tırnak kullanır', () => {
    expect(t('plan.form.dayRequired')).toBe('Ayın gününü seç.');
    expect(t('plan.form.dayRequired')).not.toBe(t('onboarding.cycle.pick'));
    expect(t('tx.deleteBody')).toContain('“Silindi”');
    expect(t('tx.deleteBody')).not.toContain('"');
  });
});


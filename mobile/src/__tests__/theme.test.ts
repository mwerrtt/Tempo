import tokens from '../../../design/tokens/gelgit.tokens.json';
import { fontFaces, typography } from '../theme/tokens.generated';
import { APPEARANCE_PREFERENCES, DEFAULT_APPEARANCE, isAppearancePreference, resolveScheme, themes } from '../theme/theme';

const paths = (node: object, prefix = ''): string[] =>
  Object.entries(node).flatMap(([key, value]) =>
    typeof value === 'object' && value !== null ? paths(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  );

describe('tema', () => {
  it('görünüm tercihi system | light | dark, varsayılan system (ADR-026)', () => {
    expect(APPEARANCE_PREFERENCES).toEqual(tokens.meta.appearancePreference.values);
    expect(DEFAULT_APPEARANCE).toBe(tokens.meta.appearancePreference.default);
  });

  it('system cihazı izler; açık/koyu seçimi cihazı yok sayar', () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', 'light')).toBe('light');
    expect(resolveScheme('system', null)).toBe('light');
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
  });

  it('kayıtlı değer doğrulanır; tanınmayan değer tercih sayılmaz', () => {
    expect(['system', 'light', 'dark'].every(isAppearancePreference)).toBe(true);
    expect([null, undefined, '', 'Dark', 'auto', 1].some(isAppearancePreference)).toBe(false);
  });

  it('iki temada aynı 50 renk rolü var ve değerler token dosyasından gelir', () => {
    const light = paths(themes.light.color).sort();
    expect(paths(themes.dark.color).sort()).toEqual(light);
    expect(light).toHaveLength(50);
    expect(themes.light.color.bg.canvas).toBe(tokens.color.light.bg.canvas.$value);
    expect(themes.dark.color.text.primary).toBe(tokens.color.dark.text.primary.$value);
    for (const scheme of ['light', 'dark'] as const) {
      for (const path of light) {
        const value = path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], themes[scheme].color);
        expect(value).toMatch(/^#[0-9A-F]{6}$/);
      }
    }
  });

  it('her yazı rolü yüklenen bir yazı yüzünü kullanır', () => {
    for (const style of Object.values(typography)) expect(fontFaces).toContain(style.fontFamily);
  });
});

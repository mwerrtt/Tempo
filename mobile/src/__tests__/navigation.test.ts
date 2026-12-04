import { navigationTheme, stackScreenOptions } from '../theme/navigation';
import { themes } from '../theme/theme';

describe('gezinme teması', () => {
  it.each(['light', 'dark'] as const)('%s: durum çubuğu zıt tonda, başlık ve zemin token renginde', (scheme) => {
    const theme = themes[scheme];
    const options = stackScreenOptions(theme);
    // Açık zeminde koyu yazı, koyu zeminde açık yazı (cihaz teması ne olursa olsun).
    expect(options.statusBarStyle).toBe(scheme === 'dark' ? 'light' : 'dark');
    expect(options.headerStyle.backgroundColor).toBe(theme.color.bg.canvas);
    expect(options.contentStyle.backgroundColor).toBe(theme.color.bg.canvas);
    expect(options.headerTintColor).toBe(theme.color.text.primary);

    const nav = navigationTheme(theme);
    expect(nav.dark).toBe(scheme === 'dark');
    expect(nav.colors.background).toBe(theme.color.bg.canvas);
  });
});

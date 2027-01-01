import {
  borderWidth,
  colors,
  duration,
  easing,
  layout,
  minTarget,
  overlays,
  radius,
  space,
  textScaling,
  typography,
} from './tokens.generated';

export type ColorScheme = 'light' | 'dark';
export type AppearancePreference = 'system' | ColorScheme;

/** Ayarlar › Görünüm sırası; varsayılan `system` (ADR-026). */
export const APPEARANCE_PREFERENCES = ['system', 'light', 'dark'] as const satisfies readonly AppearancePreference[];
export const DEFAULT_APPEARANCE: AppearancePreference = 'system';

type Light = typeof colors.light;
/** Rol adları iki temada aynıdır; değerler temaya göre değişir. */
export type Palette = { [Group in keyof Light]: { [Role in keyof Light[Group]]: string } };

export interface Theme {
  scheme: ColorScheme;
  color: Palette;
  overlay: { scrim: string };
  typography: typeof typography;
  textScaling: typeof textScaling;
  space: typeof space;
  radius: typeof radius;
  borderWidth: typeof borderWidth;
  duration: typeof duration;
  easing: typeof easing;
  layout: typeof layout;
  minTarget: typeof minTarget;
}

const shared = { typography, textScaling, space, radius, borderWidth, duration, easing, layout, minTarget };

// Palette tipine atama, koyu temada eksik rol varsa derlemeyi kırar.
const darkPalette: Palette = colors.dark;

export const themes: Record<ColorScheme, Theme> = {
  light: { scheme: 'light', color: colors.light, overlay: overlays.light, ...shared },
  dark: { scheme: 'dark', color: darkPalette, overlay: overlays.dark, ...shared },
};

export function isAppearancePreference(value: unknown): value is AppearancePreference {
  return typeof value === 'string' && (APPEARANCE_PREFERENCES as readonly string[]).includes(value);
}

/** `system` cihazın şemasını izler; cihaz bilgisi yoksa açık tema. Açık/koyu seçimi cihazı yok sayar. */
export function resolveScheme(preference: AppearancePreference, system: string | null | undefined): ColorScheme {
  if (preference !== 'system') return preference;
  return system === 'dark' ? 'dark' : 'light';
}

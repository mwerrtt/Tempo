import { fireEvent, render, screen } from '@testing-library/react-native';
import Storage from 'expo-sqlite/kv-store';
import { Appearance, StyleSheet, useColorScheme } from 'react-native';

import { APPEARANCE_KEY, readAppearancePreference, writeAppearancePreference } from '../appearance/storage';
import AppearanceScreen from '../app/(app)/settings/appearance';
import { ThemeProvider } from '../theme/ThemeProvider';
import { themes, type AppearancePreference } from '../theme/theme';

jest.mock('expo-sqlite/kv-store', () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItemSync: jest.fn((key: string) => store.get(key) ?? null),
      setItemSync: jest.fn((key: string, value: string) => void store.set(key, value)),
      clear: () => store.clear(),
    },
  };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: jest.fn(() => 'light') }));

const storage = Storage as unknown as { getItemSync: jest.Mock; setItemSync: jest.Mock; clear: () => void };
const systemScheme = useColorScheme as unknown as jest.Mock;

const renderScreen = (initialPreference: AppearancePreference) =>
  render(
    <ThemeProvider initialPreference={initialPreference}>
      <AppearanceScreen />
    </ThemeProvider>,
  );

const canvasOf = () => StyleSheet.flatten(screen.getByTestId('appearance-screen').props.style).backgroundColor;
const checked = (value: AppearancePreference) => screen.getByTestId(`appearance-${value}`).props.accessibilityState.checked;

beforeEach(() => {
  storage.clear();
  jest.clearAllMocks();
  systemScheme.mockReturnValue('light');
});

describe('görünüm tercihi', () => {
  it('kayıt yoksa ya da bozuksa system; kayıtlı değer eşzamanlı okunur', () => {
    expect(readAppearancePreference()).toBe('system');
    storage.setItemSync(APPEARANCE_KEY, 'bozuk');
    expect(readAppearancePreference()).toBe('system');
    storage.setItemSync(APPEARANCE_KEY, 'dark');
    expect(readAppearancePreference()).toBe('dark');
    expect(storage.getItemSync).toHaveBeenCalledWith(APPEARANCE_KEY);
  });

  it('ilk çizim kayıtlı tercihle yapılır: cihaz açıkken koyu kayıt koyu çizilir', async () => {
    await renderScreen('dark');
    expect(canvasOf()).toBe(themes.dark.color.bg.canvas);
    expect(checked('dark')).toBe(true);
  });

  it('üç seçenek radyo grubu; seçim kalıcı yazılır, yerel yüzeylere uygulanır ve tema anında değişir', async () => {
    const setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
    await renderScreen('system');
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(checked('system')).toBe(true);
    expect(canvasOf()).toBe(themes.light.color.bg.canvas);

    await fireEvent.press(screen.getByTestId('appearance-dark'));
    expect(storage.setItemSync).toHaveBeenLastCalledWith(APPEARANCE_KEY, 'dark');
    expect(setColorScheme).toHaveBeenLastCalledWith('dark');
    expect(checked('dark')).toBe(true);
    expect(checked('system')).toBe(false);
    expect(canvasOf()).toBe(themes.dark.color.bg.canvas);

    await fireEvent.press(screen.getByTestId('appearance-system'));
    expect(storage.setItemSync).toHaveBeenLastCalledWith(APPEARANCE_KEY, 'system');
    expect(setColorScheme).toHaveBeenLastCalledWith('unspecified');
  });

  it('system modunda cihaz değişikliğine uyar; açık seçiliyken uymaz', async () => {
    const { rerender } = await renderScreen('system');
    systemScheme.mockReturnValue('dark');
    await rerender(
      <ThemeProvider initialPreference="system">
        <AppearanceScreen />
      </ThemeProvider>,
    );
    expect(canvasOf()).toBe(themes.dark.color.bg.canvas);

    await fireEvent.press(screen.getByTestId('appearance-light'));
    expect(canvasOf()).toBe(themes.light.color.bg.canvas);
  });

  // Faz 2 inceleme bulgusu: depolama hatası uygulamayı çökertmemeli.
  it('kalıcı yazma başarısız olursa çökmez: tema bu oturumda değişir ve kullanıcı uyarılır', async () => {
    const setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
    await renderScreen('light');
    expect(screen.queryByTestId('appearance-save-failed')).toBeNull();

    storage.setItemSync.mockImplementationOnce(() => {
      throw new Error('SQLITE_FULL');
    });
    await fireEvent.press(screen.getByTestId('appearance-dark'));
    expect(setColorScheme).toHaveBeenLastCalledWith('dark');
    expect(checked('dark')).toBe(true);
    expect(canvasOf()).toBe(themes.dark.color.bg.canvas);
    expect(screen.getByTestId('appearance-save-failed')).toBeTruthy();
    expect(screen.getByText(/kaydedilemedi/)).toBeTruthy();

    // Sonraki başarılı kayıt uyarıyı kaldırır.
    await fireEvent.press(screen.getByTestId('appearance-system'));
    expect(storage.setItemSync).toHaveBeenLastCalledWith(APPEARANCE_KEY, 'system');
    expect(screen.queryByTestId('appearance-save-failed')).toBeNull();
  });

  it('writeAppearancePreference hata fırlatmaz, başarıyı döndürür', () => {
    expect(writeAppearancePreference('dark')).toBe(true);
    storage.setItemSync.mockImplementationOnce(() => {
      throw new Error('disk I/O error');
    });
    expect(writeAppearancePreference('light')).toBe(false);
  });
});

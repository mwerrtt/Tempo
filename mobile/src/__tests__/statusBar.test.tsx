import { renderHook } from '@testing-library/react-native';

import { useFieldStatusBar } from '../theme/statusBar';

const mockSetOptions = jest.fn();
const mockNavigation = { getParent: () => ({ setOptions: mockSetOptions }) };
let mockFocused = true;
let mockScheme = 'light';

jest.mock('expo-router', () => ({ useNavigation: () => mockNavigation, useIsFocused: () => mockFocused }));
jest.mock('../theme/ThemeProvider', () => ({ useTheme: () => ({ scheme: mockScheme }) }));

const last = () => mockSetOptions.mock.lastCall?.[0].statusBarStyle;

describe('tempo alanında durum çubuğu', () => {
  it('alan öndeyken koyu, başka sekmede temanın stilidir; tema orada değişse de güncellenir', async () => {
    const { rerender } = await renderHook(() => useFieldStatusBar(true));
    expect(last()).toBe('dark');

    // Başka sekmeye geçildi, sonra cihaz koyu temaya alındı.
    mockFocused = false;
    await rerender({});
    expect(last()).toBe('dark');
    mockScheme = 'dark';
    await rerender({});
    expect(last()).toBe('light');

    // Bugün'e dönünce açık renkli alanın üstünde yazı yine koyu.
    mockFocused = true;
    await rerender({});
    expect(last()).toBe('dark');
  });

  it('alan çizilmiyorsa (kurulum yapılmamış) temanın stilini kullanır', async () => {
    mockScheme = 'dark';
    mockFocused = true;
    await renderHook(() => useFieldStatusBar(false));
    expect(last()).toBe('light');
  });
});

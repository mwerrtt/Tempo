import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import Home from '../app/index';
import { ThemeProvider } from '../theme/ThemeProvider';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => {} } }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

describe('ana ekran', () => {
  // Simülatörde görülen hata: Link asChild, Pressable'ın işlev biçimli style'ını düşürüyordu;
  // satır dikey dizilip iç boşluğunu kaybediyordu.
  it('Görünüm satırı yatay dizilir, iç boşluğu vardır ve ayar ekranını açar', async () => {
    await render(
      <ThemeProvider initialPreference="dark">
        <Home />
      </ThemeProvider>,
    );
    const row = screen.getByTestId('open-appearance');
    const style = StyleSheet.flatten(row.props.style);
    expect(style.flexDirection).toBe('row');
    expect(style.paddingHorizontal).toBeGreaterThan(0);
    expect(screen.getByText('Koyu')).toBeTruthy();

    await fireEvent.press(row);
    expect(mockPush).toHaveBeenCalledWith('/settings/appearance');
  });
});

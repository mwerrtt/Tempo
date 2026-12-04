import { fireEvent, render, screen } from '@testing-library/react-native';

import { TextField } from '../components/ui/TextField';
import { ThemeProvider } from '../theme/ThemeProvider';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemSync: jest.fn() },
}));

const renderField = (props: Partial<React.ComponentProps<typeof TextField>> = {}) =>
  render(
    <ThemeProvider initialPreference="light">
      <TextField label="Parola" value="gizli-parola" onChangeText={() => {}} testID="pw" {...props} />
    </ThemeProvider>,
  );

const isSecure = () => screen.getByTestId('pw').props.secureTextEntry;

describe('TextField', () => {
  // Gerileme: ekranlar `secureTextEntry` ile birlikte `secureToggle` veriyordu; prop yayılımı
  // hesaplanan değerin üzerine yazdığı için göster/gizle düğmesi parolayı hiç göstermiyordu
  // (iPhone 17 Simulator'da görüldü).
  it('göster/gizle düğmesi, çağıran secureTextEntry verse de parolayı açıp kapatır', async () => {
    await renderField({ secureTextEntry: true, secureToggle: true });
    expect(isSecure()).toBe(true);
    await fireEvent.press(screen.getByTestId('pw-toggle'));
    expect(isSecure()).toBe(false);
    await fireEvent.press(screen.getByTestId('pw-toggle'));
    expect(isSecure()).toBe(true);
  });

  it('düğmesiz alanda çağıranın secureTextEntry değeri korunur', async () => {
    await renderField({ secureTextEntry: true });
    expect(isSecure()).toBe(true);
    expect(screen.queryByTestId('pw-toggle')).toBeNull();
  });

  it('hata metni alanın altında görünür ve erişilebilirlik ipucuna girer', async () => {
    await renderField({ error: 'Parola en az 8 karakter olmalı.' });
    expect(screen.getByTestId('pw-error')).toHaveTextContent('Parola en az 8 karakter olmalı.');
    expect(screen.getByTestId('pw').props.accessibilityHint).toBe('Parola en az 8 karakter olmalı.');
  });
});

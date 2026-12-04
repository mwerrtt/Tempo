import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Screen } from '../components/ui/Screen';
import { ThemeProvider } from '../theme/ThemeProvider';
import { themes } from '../theme/theme';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemSync: jest.fn() },
}));

const metrics = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
};

const renderScreen = (withHeader: boolean) =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider initialPreference="light">
        <Screen testID="s" withHeader={withHeader}>
          <Text>içerik</Text>
        </Screen>
      </ThemeProvider>
    </SafeAreaProvider>,
  );

const frameTop = () => StyleSheet.flatten(screen.getByTestId('s-frame').props.style).paddingTop;
const contentTop = () => StyleSheet.flatten(screen.getByTestId('s').props.contentContainerStyle).paddingTop;

describe('Screen', () => {
  // Gerileme: üst güvenli alan kaydırılan içeriğin dolgusundaydı; onboarding kaydırılınca
  // metin durum çubuğunun saat ve pil yazılarının altına giriyordu (iPhone 17 Simulator).
  it('başlıksız ekranda üst güvenli alan kaydırma alanının dışında kalır', async () => {
    await renderScreen(false);
    expect(frameTop()).toBe(62);
    expect(contentTop()).toBe(themes.light.space[6]);
  });

  it('yerel başlık varken üst güvenli alanı başlık taşır', async () => {
    await renderScreen(true);
    expect(frameTop()).toBe(0);
    expect(contentTop()).toBe(themes.light.space[5]);
  });
});

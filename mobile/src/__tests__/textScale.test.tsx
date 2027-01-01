import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { ThemedText } from '../components/ThemedText';
import { Row, RowList } from '../components/ui/RowList';
import { Segmented } from '../components/ui/Segmented';
import { HERO_MAX_SCALE, STACK_FONT_SCALE, stacksAt, TAB_LABEL_MAX_SCALE } from '../theme/textScale';
import { ThemeProvider } from '../theme/ThemeProvider';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemSync: jest.fn() },
}));

let mockStacked = false;
jest.mock('../theme/textScale', () => ({
  ...jest.requireActual('../theme/textScale'),
  useStackedLayout: () => mockStacked,
}));

const renderRow = () =>
  render(
    <ThemeProvider initialPreference="light">
      <RowList>
        <Row label="Harcanabilir nakit (şu an)" value="₺20.200,00" testID="r" />
      </RowList>
    </ThemeProvider>,
  );

const valueStyle = () => StyleSheet.flatten(screen.getByTestId('r-value').props.style) ?? {};

// iPhone 17 Simulator'da erişilebilirlik boyutunda görüldü: etiket ve tutar yan
// yana kalınca "Harcanabil/ir" ve "₺5.000,0/0" diye satır ortasından bölünüyordu.
describe('büyük yazı boyutu', () => {
  it('eşik: iOS en büyük boyutu (≈1,35) ve erişilebilirlik boyutları alt alta dizer', () => {
    expect(stacksAt(1)).toBe(false);
    expect(stacksAt(1.235)).toBe(false);
    expect(stacksAt(STACK_FONT_SCALE)).toBe(true);
    expect(stacksAt(1.35)).toBe(true);
    expect(stacksAt(3.1)).toBe(true);
    expect(TAB_LABEL_MAX_SCALE).toBeLessThan(STACK_FONT_SCALE);
  });

  it('normal boyutta değer sağda ve genişliği sınırlı; büyük boyutta etiketin altında, tam genişlikte', async () => {
    mockStacked = false;
    await renderRow();
    expect(valueStyle()).toMatchObject({ maxWidth: '55%' });
    expect(screen.getByTestId('r-value').props.numberOfLines).toBe(2);
    await screen.unmount();

    mockStacked = true;
    await renderRow();
    expect(valueStyle().maxWidth).toBeUndefined();
    expect(screen.getByTestId('r-value').props.numberOfLines).toBeUndefined();
    // Ekran okuyucu için satır tek öğe olarak kalır.
    expect(screen.getByTestId('r').props.accessibilityLabel).toBe('Harcanabilir nakit (şu an), ₺20.200,00');
  });

  const renderSegmented = (labels: string[]) =>
    render(
      <ThemeProvider initialPreference="light">
        <Segmented label="Tür" segments={labels.map((label) => ({ value: label, label }))} value="Gider" onChange={() => {}} testID="seg" />
      </ThemeProvider>,
    );
  const segmentStyle = () => StyleSheet.flatten(screen.getByTestId('seg-Transfer').props.style);

  it('bölümlü seçimde etiket kesilmez, tek satırda küçülerek sığar', async () => {
    mockStacked = false;
    await renderSegmented(['Gider', 'Transfer']);
    const label = screen.getByTestId('seg-Transfer-label');
    expect(label.props.numberOfLines).toBe(1);
    expect(label.props.adjustsFontSizeToFit).toBe(true);
    expect(screen.getByTestId('seg-Transfer').props.accessibilityLabel).toBe('Transfer');
    expect(segmentStyle()).toMatchObject({ flex: 1 });
  });

  it('büyük boyutta iki seçenek alt alta, dört seçenek ikişerli dizilir', async () => {
    mockStacked = true;
    await renderSegmented(['Gider', 'Transfer']);
    expect(segmentStyle()).toMatchObject({ flexBasis: '100%' });
    await screen.unmount();

    await renderSegmented(['Gider', 'Gelir', 'Transfer', 'İade']);
    expect(segmentStyle()).toMatchObject({ flexBasis: '45%' });
  });

  it('baş rakam sınırlı büyür, öteki yazılar tam ölçeği izler', async () => {
    await render(
      <ThemeProvider initialPreference="light">
        <ThemedText variant="hero" testID="hero">₺530,48</ThemedText>
        <ThemedText testID="body">Bugün</ThemedText>
      </ThemeProvider>,
    );
    expect(screen.getByTestId('hero').props.maxFontSizeMultiplier).toBe(HERO_MAX_SCALE);
    expect(screen.getByTestId('body').props.maxFontSizeMultiplier).toBeGreaterThanOrEqual(2);
  });
});

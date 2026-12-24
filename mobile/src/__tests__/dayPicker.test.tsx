import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { DayPicker } from '../components/ui/Controls';
import { ThemeProvider } from '../theme/ThemeProvider';
import { themes } from '../theme/theme';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemSync: jest.fn() },
}));

// iPhone SE denetimi (2026-12-08): hücre genişliği %12,29 sabitti; 375 pt ekranda hücreler
// 41 pt (44 pt altı) kalıyor, ızgaranın sağında ≈ 23 pt boşluk oluyordu.
describe('DayPicker', () => {
  const renderPicker = (onChange = jest.fn(), value: number | null = null) =>
    render(
      <ThemeProvider initialPreference="light">
        <DayPicker value={value} onChange={onChange} label="Maaş günü" testIDPrefix="d" />
      </ThemeProvider>,
    );

  it('31 gün, yedişerli satırlar; hücreler satırı eşit paylaşır, en az 44 pt yükseklik', async () => {
    await renderPicker();
    expect(screen.getAllByRole('radio')).toHaveLength(31);
    for (const day of [1, 7, 8, 29, 31]) {
      const style = StyleSheet.flatten(screen.getByTestId(`d-${day}`).props.style);
      expect(style.flex).toBe(1);
      expect(style.width).toBeUndefined();
      expect(style.minHeight).toBe(themes.light.minTarget.ios);
    }
    // Aynı satırda: 1–7; 8 yeni satırı açar.
    const rowOf = (day: number) => screen.getByTestId(`d-${day}`).parent;
    expect(rowOf(1)).toBe(rowOf(7));
    expect(rowOf(8)).not.toBe(rowOf(7));
    expect(rowOf(29)).toBe(rowOf(31));
  });

  it('seçim ve ekran okuyucu etiketi korunur', async () => {
    const onChange = jest.fn();
    await renderPicker(onChange, 15);
    expect(screen.getByTestId('d-15').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId('d-15').props.accessibilityLabel).toBe('Ayın 15. günü');
    await fireEvent.press(screen.getByTestId('d-31'));
    expect(onChange).toHaveBeenCalledWith(31);
  });
});

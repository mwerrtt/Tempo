import { render, screen, within } from '@testing-library/react-native';
import { Text } from 'react-native';

import { MonthGrid } from '../components/finance/MonthGrid';
import { ThemeProvider } from '../theme/ThemeProvider';

/** Her hafta satırının dolu hücreleri; ilk satırdaki boş hücre sayısı ayın ilk gününü verir. */
async function firstWeek(month: string) {
  await render(
    <ThemeProvider initialPreference="light">
      <MonthGrid month={month} onMonthChange={() => {}} renderDay={(d, n) => <Text testID={`d-${d}`}>{n}</Text>} testID="grid" />
    </ThemeProvider>,
  );
  const row = screen.getByTestId('grid').children[2];
  if (!row || typeof row === 'string') throw new Error('hafta satırı yok');
  return row.children.map((cell) => (typeof cell === 'string' ? null : (within(cell).queryByText(/^\d+$/)?.props.testID ?? null)));
}

describe('ay ızgarası', () => {
  it('1 Aralık 2026 salı sütununda', async () => {
    expect(await firstWeek('2026-12-01')).toEqual([null, ...['01', '02', '03', '04', '05', '06'].map((d) => `d-2026-12-${d}`)]);
  });
  it('pazartesi başlayan ayda boş hücre yok', async () => {
    expect((await firstWeek('2027-02-01'))[0]).toBe('d-2027-02-01');
  });
  it('pazar başlayan ayda yalnızca son sütun dolu', async () => {
    expect(await firstWeek('2027-08-01')).toEqual([null, null, null, null, null, null, 'd-2027-08-01']);
  });
});

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState, Text, type AppStateStatus } from 'react-native';

import { lockPref } from '../security/lock';
import { LockGate } from '../security/LockGate';
import { ThemeProvider } from '../theme/ThemeProvider';

const mockAuth = jest.fn();
const mockSignOut = jest.fn(async () => {});
jest.mock('expo-local-authentication', () => ({ SecurityLevel: { NONE: 0 }, getEnrolledLevelAsync: async () => 2, authenticateAsync: () => mockAuth() }));
jest.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ signOut: mockSignOut }) }));
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => {} } }));

let emit: (s: AppStateStatus) => void = () => {};
let now = 1_000_000;
beforeEach(() => {
  mockAuth.mockReset();
  mockSignOut.mockClear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: typeof emit) => {
    emit = cb;
    return { remove: () => {} };
  }) as never);
  jest.spyOn(Date, 'now').mockImplementation(() => now);
});
afterEach(() => jest.restoreAllMocks());

const open = (userId = 'me') =>
  render(
    <ThemeProvider initialPreference="light">
      <LockGate userId={userId}>
        <Text>gizli tutar</Text>
      </LockGate>
    </ThemeProvider>,
  );
const app = (s: AppStateStatus) => act(async () => emit(s));

describe('uygulama kilidi', () => {
  it('kapalıyken hiçbir şey sormaz; başka hesabın kilidi uygulanmaz', async () => {
    lockPref.set(null);
    await open();
    expect(screen.queryByTestId('lock-screen')).toBeNull();
    lockPref.set('m2');
    await waitFor(() => expect(screen.queryByTestId('lock-screen')).toBeNull());
    expect(mockAuth).not.toHaveBeenCalled();
  });

  it('açılışta kilitlidir, başarısız doğrulamada kilitli kalır, sonra açılır', async () => {
    lockPref.set('me');
    mockAuth.mockResolvedValueOnce({ success: false }).mockResolvedValueOnce({ success: true });
    await open();
    await screen.findByText('Kimlik doğrulanamadı. Yeniden deneyebilirsin.');
    expect(screen.queryByText('gizli tutar')).toBeNull(); // erişilebilirlik ağacında yok
    // Face ID penceresi kapanınca gelen durum değişimi yeni istem açmaz.
    await app('inactive');
    await app('active');
    expect(mockAuth).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('lock-unlock'));
    await waitFor(() => expect(screen.queryByTestId('lock-screen')).toBeNull());
    expect(screen.getByText('gizli tutar')).toBeTruthy();
  });

  it('30 saniyeden kısa ayrılık kilitlemez, uzun ayrılık kilitler', async () => {
    lockPref.set('me');
    mockAuth.mockResolvedValue({ success: true });
    await open();
    await waitFor(() => expect(screen.queryByTestId('lock-screen')).toBeNull());
    await app('background');
    now += 10_000;
    await app('active');
    expect(mockAuth).toHaveBeenCalledTimes(1);
    await app('background');
    now += 31_000;
    mockAuth.mockResolvedValue({ success: false });
    await app('active');
    await screen.findByTestId('lock-screen');
    expect(mockAuth).toHaveBeenCalledTimes(2);
    await fireEvent.press(screen.getByTestId('lock-sign-out'));
    expect(mockSignOut).toHaveBeenCalled();
  });
});

import * as LocalAuthentication from 'expo-local-authentication';

import { t } from '../i18n';
import { devicePref } from '../lib/devicePrefs';

/** Kilidi açık olan hesabın kimliği; başka hesapla girilirse kilit uygulanmaz. */
export const lockPref = devicePref<string | null>('tempo.lock', null, (raw) => (typeof raw === 'string' ? raw : null));

/** Uygulamadan bu süreden kısa ayrılmalar yeniden kilitlemez (ör. bankadan kod kopyalama). */
export const LOCK_GRACE_MS = 30_000;

/** Cihazda yüz, parmak izi ya da ekran kilidi tanımlı mı? */
export async function canLock(): Promise<boolean> {
  return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
}

/** Yüz/parmak izi; olmazsa cihazın kendi ekran kilidi. Biyometrik veri uygulamaya hiç gelmez. */
export async function authenticate(): Promise<boolean> {
  try {
    return (await LocalAuthentication.authenticateAsync({ promptMessage: t('lock.prompt'), cancelLabel: t('common.cancel') })).success;
  } catch {
    return false;
  }
}

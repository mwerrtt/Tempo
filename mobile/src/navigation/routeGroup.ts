/**
 * Hangi rota grubunun açık olacağına karar veren saf işlev (ADR-037).
 * Kök düzendeki `Stack.Protected` korumaları yalnızca bunu kullanır; böylece
 * korumalı rotalar test edilebilir ve tek yerde tanımlıdır.
 *
 * - `auth`: oturum yok, parola kurtarma sürüyor ya da oturum yeni açıldı ve profil
 *   henüz yükleniyor (giriş düğmesi yükleniyor durumunda kalır).
 * - `onboarding`: oturum ve profil var, `onboarded_at` boş.
 * - `app`: onboarding tamam.
 * - `profileError`: oturum var ama profil okunamadı (yeniden dene / çıkış).
 * - `splash`: ilk oturum denetimi sürüyor.
 */
export type RouteGroup = 'splash' | 'auth' | 'onboarding' | 'app' | 'profileError';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';
export type ProfileState = 'idle' | 'loading' | 'ready' | 'error';

export interface RouteInputs {
  status: AuthStatus;
  profileState: ProfileState;
  onboarded: boolean;
  recoveryPending: boolean;
}

export function routeGroup({ status, profileState, onboarded, recoveryPending }: RouteInputs): RouteGroup {
  if (status === 'loading') return 'splash';
  if (status === 'signedOut' || recoveryPending) return 'auth';
  if (profileState === 'error') return 'profileError';
  if (profileState !== 'ready') return 'auth';
  return onboarded ? 'app' : 'onboarding';
}

/** Açılış ekranı ilk oturum ve (varsa) profil yüklenene kadar kalır. */
export function isBootstrapping({ status, profileState }: Pick<RouteInputs, 'status' | 'profileState'>): boolean {
  return status === 'loading' || (status === 'signedIn' && (profileState === 'idle' || profileState === 'loading'));
}

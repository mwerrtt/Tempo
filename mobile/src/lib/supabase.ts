import 'react-native-url-polyfill/auto';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { secureSessionStorage } from '../auth/secureStorage';
import { supabaseConfig } from '../config';

/**
 * Uygulamanın tek Supabase istemcisi. Yapılandırma eksik ya da güvensizse `null`;
 * kök düzen bu durumda açıklayıcı bir hata ekranı gösterir.
 *
 * Oturum Keychain/Keystore'daki parçalı depoda kalıcıdır. Belirteç yenileme
 * yalnızca uygulama öndeyken çalışır (AuthProvider AppState'e göre başlatıp durdurur).
 * Derin bağlantı kullanılmadığı için URL'den oturum algılama kapalıdır (ADR-036).
 */
export const supabase: SupabaseClient | null = supabaseConfig.ok
  ? createClient(supabaseConfig.config.url, supabaseConfig.config.publishableKey, {
      auth: {
        storage: secureSessionStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

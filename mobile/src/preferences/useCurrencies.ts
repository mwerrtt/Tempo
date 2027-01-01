import { useEffect, useState } from 'react';

import { useAuth } from '../auth/AuthProvider';
import { fetchActiveCurrencies } from '../data/account';

/** Sunucudaki etkin ISO 4217 para birimleri; yüklenemezse `failed` ile yalnızca mevcut seçim gösterilir. */
export function useActiveCurrencies(): { codes: string[] | null; failed: boolean } {
  const { client } = useAuth();
  const [codes, setCodes] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    fetchActiveCurrencies(client)
      .then((list) => alive && setCodes(list))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [client]);
  return { codes, failed };
}

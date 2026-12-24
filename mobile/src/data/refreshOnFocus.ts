import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

/** Başkalarının da değiştirdiği veriler (gruplar) ekrana dönüldükçe tazelenir; ilk açılışta tekrar istemez. */
export function useRefreshOnFocus(refresh: () => Promise<void>) {
  const latest = useRef(refresh);
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      void latest.current();
    }, []),
  );
}

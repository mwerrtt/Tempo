import { useRef, useState } from 'react';
import { I18nManager, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';

/** Yatay harekete geçmeden önce izin verilen kayma (pt); dokunma ile kaydırmayı ayırır. */
const SLOP = 6;

/**
 * Grafikte gün seçimi: dokunma seçer, aynı güne yeniden dokunma bırakır, yatay
 * sürükleme günler arasında gezer. Dikey sürükleme sayfaya kalır: `onResponderGrant`
 * `false` döner, böylece yerel kaydırma dokunuşu devralabilir. Ekran okuyucu aynı
 * seçimi `adjustable` rolünün artır/azalt eylemleriyle yapar.
 */
export function useScrub(count: number, start: number) {
  const [index, setIndex] = useState<number | null>(null);
  const width = useRef(0);
  const touch = useRef({ x: 0, pageX: 0, pageY: 0, scrubbing: false });

  const at = (x: number) => {
    if (width.current <= 0) return null;
    const ratio = Math.min(0.9999, Math.max(0, x / width.current));
    const i = Math.floor(ratio * count);
    return I18nManager.isRTL ? count - 1 - i : i;
  };
  const moved = (e: GestureResponderEvent) => ({ dx: e.nativeEvent.pageX - touch.current.pageX, dy: e.nativeEvent.pageY - touch.current.pageY });
  const step = (by: 1 | -1) => setIndex((i) => Math.min(count - 1, Math.max(0, (i ?? start) + by)));

  return {
    index,
    handlers: {
      onLayout: (e: LayoutChangeEvent) => {
        width.current = e.nativeEvent.layout.width;
      },
      onStartShouldSetResponder: () => true,
      onResponderGrant: (e: GestureResponderEvent) => {
        const { locationX, pageX, pageY } = e.nativeEvent;
        touch.current = { x: locationX, pageX, pageY, scrubbing: false };
        return false;
      },
      onResponderMove: (e: GestureResponderEvent) => {
        const { dx, dy } = moved(e);
        if (!touch.current.scrubbing && (Math.abs(dx) <= SLOP || Math.abs(dx) <= Math.abs(dy))) return;
        touch.current.scrubbing = true;
        setIndex(at(touch.current.x + dx));
      },
      onResponderRelease: (e: GestureResponderEvent) => {
        const { dx, dy } = moved(e);
        if (touch.current.scrubbing || Math.abs(dx) > SLOP || Math.abs(dy) > SLOP) return;
        const hit = at(touch.current.x);
        setIndex((i) => (i === hit ? null : hit));
      },
      onResponderTerminationRequest: () => !touch.current.scrubbing,
    },
    a11y: {
      accessible: true,
      accessibilityRole: 'adjustable' as const,
      accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }],
      onAccessibilityAction: (e: { nativeEvent: { actionName: string } }) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1),
    },
  };
}

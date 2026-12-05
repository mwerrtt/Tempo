import { useWindowDimensions } from 'react-native';

/**
 * Bu yazı ölçeğinden itibaren yan yana duran etiket–değer çiftleri alt alta
 * dizilir; böylece kelime ve tutar satır ortasından bölünmez. iOS'ta
 * erişilebilirlik dışı en büyük boyut ≈ 1,35'tir; erişilebilirlik boyutları daha büyüktür.
 */
export const STACK_FONT_SCALE = 1.3;

/**
 * Sekme etiketleri en fazla bu kadar büyür (iOS'un kendi sekme çubuğu da
 * etiketleri sınırlar). Simge ve erişilebilirlik etiketi her boyutta vardır.
 */
export const TAB_LABEL_MAX_SCALE = 1.2;

export const stacksAt = (fontScale: number): boolean => fontScale >= STACK_FONT_SCALE;

/** Sistem yazı boyutu, yan yana düzeni alt alta çevirecek kadar büyük mü? */
export function useStackedLayout(): boolean {
  return stacksAt(useWindowDimensions().fontScale);
}

import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { useStackedLayout } from '../../theme/textScale';
import { useTheme } from '../../theme/ThemeProvider';
import { Chevron } from '../Chevron';
import { Icon, type IconName } from '../Icon';
import { ThemedText } from '../ThemedText';

/**
 * Satır grubu: kart değil, zeminde üst ve alt çizgiyle ayrılmış liste. Satır
 * metni ekranın yazı hizasında başlar.
 */
export function RowList({ children, testID, accessibilityLabel }: { children: ReactNode; testID?: string; accessibilityLabel?: string }) {
  const { color, borderWidth } = useTheme();
  return (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      style={{ borderTopWidth: borderWidth.hairline, borderBottomWidth: borderWidth.hairline, borderColor: color.border.divider }}
    >
      {children}
    </View>
  );
}

/**
 * Listedeki her satırın ortak ölçüsü. Ayırıcı çizgi listenin üst ve alt
 * çizgisiyle aynı hizadadır. Yalnızca basılı satırın zemini metin hizasının
 * dışına taşar; eksi kenar boşluğu iç boşlukla dengelendiği için içerik kaymaz.
 */
export function useRowStyle(): (pressed: boolean, divider?: boolean) => ViewStyle {
  const { color, space, radius, borderWidth } = useTheme();
  return (pressed, divider = false) => ({
    minHeight: 60,
    paddingVertical: space[4],
    ...(pressed ? { marginHorizontal: -space[4], paddingHorizontal: space[4], borderRadius: radius.chip } : null),
    backgroundColor: pressed ? color.bg.surfaceMuted : 'transparent',
    borderTopWidth: divider ? borderWidth.hairline : 0,
    borderTopColor: color.border.divider,
  });
}

interface RowProps {
  label: string;
  value?: string;
  /** Satırın altında ikinci satır (açıklama). */
  detail?: string;
  icon?: IconName;
  onPress?: () => void;
  /** İlk satır dışındaki satırların üstünde ayırıcı çizgi. */
  divider?: boolean;
  disabled?: boolean;
  /** Satır sonunda değer yerine gösterilecek öğe (rozet vb.). */
  end?: ReactNode;
  testID?: string;
  tone?: 'primary' | 'danger';
  accessibilityHint?: string;
}

/** Ayar ve bilgi satırı: en az 60 pt; dokunulabilirse sonda ileri işareti. */
export function Row({ label, value, detail, icon, onPress, divider = false, disabled = false, end, testID, tone = 'primary', accessibilityHint }: RowProps) {
  const { color, space } = useTheme();
  const rowStyle = useRowStyle();
  // Büyük yazıda değer etiketin altına iner; yan yana kalırsa ikisi de satır ortasından bölünür.
  const stacked = useStackedLayout() && Boolean(value) && end === undefined;
  const labelColor = disabled ? color.text.disabled : tone === 'danger' ? color.text.danger : color.text.primary;
  const valueText = (style?: object) => (
    <ThemedText variant="label" tone={disabled ? 'disabled' : 'secondary'} style={style} numberOfLines={stacked ? undefined : 2} testID={testID ? `${testID}-value` : undefined}>
      {value}
    </ThemedText>
  );
  const content = (pressed: boolean) => (
    <View
      style={[styles.row, rowStyle(pressed, divider), { gap: space[4] }]}
    >
      {icon && <Icon name={icon} color={labelColor} size={22} strokeWidth={1.8} />}
      <View style={styles.grow}>
        <ThemedText variant="body" style={{ color: labelColor }}>
          {label}
        </ThemedText>
        {detail ? (
          <ThemedText variant="caption" tone={disabled ? 'disabled' : 'secondary'}>
            {detail}
          </ThemedText>
        ) : null}
        {stacked ? valueText() : null}
      </View>
      {end ? <View style={styles.end}>{end}</View> : null}
      {value && !stacked ? valueText(styles.value) : null}
      {onPress && !disabled && <Chevron color={color.text.secondary} />}
    </View>
  );

  if (!onPress) {
    return (
      <View testID={testID} accessible accessibilityLabel={[label, value, detail].filter(Boolean).join(', ')} accessibilityState={{ disabled }}>
        {content(false)}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={[label, value].filter(Boolean).join(', ')}
      accessibilityHint={accessibilityHint ?? detail}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
    >
      {({ pressed }) => content(pressed)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1, gap: 2 },
  end: { alignSelf: 'center' },
  value: { maxWidth: '55%', textAlign: 'right' },
});

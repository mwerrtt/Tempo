import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useStackedLayout } from '../../theme/textScale';
import { useTheme } from '../../theme/ThemeProvider';
import { Chevron } from '../Chevron';
import { Icon, type IconName } from '../Icon';
import { ThemedText } from '../ThemedText';

/** Satır grubu (önizleme `.rowlist`): yüzey zemini, kart köşesi; koyu temada ince çerçeve. */
export function RowList({ children, testID, accessibilityLabel }: { children: ReactNode; testID?: string; accessibilityLabel?: string }) {
  const { color, radius, borderWidth, scheme } = useTheme();
  return (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      style={{
        backgroundColor: color.bg.surface,
        borderRadius: radius.card,
        borderWidth: scheme === 'dark' ? borderWidth.hairline : 0,
        borderColor: color.border.divider,
        overflow: 'hidden',
      }}
    >
      {children}
    </View>
  );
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

/** Ayar ve bilgi satırı (önizleme `.row`): en az 56 pt; dokunulabilirse sonda ileri işareti. */
export function Row({ label, value, detail, icon, onPress, divider = false, disabled = false, end, testID, tone = 'primary', accessibilityHint }: RowProps) {
  const { color, space, borderWidth } = useTheme();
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
      style={[
        styles.row,
        {
          minHeight: 56,
          paddingVertical: space[3],
          paddingHorizontal: space[5],
          gap: space[4],
          backgroundColor: pressed ? color.bg.surfaceMuted : 'transparent',
        },
        divider && { borderTopWidth: borderWidth.hairline, borderTopColor: color.border.divider },
      ]}
    >
      {icon && <Icon name={icon} color={labelColor} />}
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
      {end}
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
  value: { maxWidth: '55%', textAlign: 'right' },
});

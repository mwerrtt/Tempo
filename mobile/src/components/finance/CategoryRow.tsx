import { Pressable, StyleSheet, View } from 'react-native';

import { useStackedLayout } from '../../theme/textScale';
import { useTheme } from '../../theme/ThemeProvider';
import { RankBar } from '../charts/RankBar';
import type { IconName } from '../Icon';
import { ThemedText } from '../ThemedText';
import { IconTile } from '../ui/IconTile';
import { useRowStyle } from '../ui/RowList';

/** Sıralı kategori satırı: simge, ad, tutar, pay ve en büyüğe göre uzunluğu değişen çubuk. */
export function CategoryRow({
  icon,
  name,
  amount,
  share,
  value,
  max,
  divider = false,
  onPress,
  accessibilityLabel,
  testID,
}: {
  icon: IconName;
  name: string;
  amount: string;
  share: string;
  value: number;
  max: number;
  divider?: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  testID: string;
}) {
  const { space } = useTheme();
  const rowStyle = useRowStyle();
  const stacked = useStackedLayout();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={({ pressed }) => [styles.line, rowStyle(pressed, divider), { gap: space[4] }]}
    >
      {stacked ? null : <IconTile icon={icon} />}
      <View style={[styles.grow, { gap: space[2] }]}>
        {/* Büyük yazıda ad tek başına üst satırda; tutar ve pay yanında kalınca ad "Çoc/uk…" diye bölünüyordu. */}
        <View style={[stacked ? styles.stack : styles.line, { gap: stacked ? 2 : space[3] }]} testID={`${testID}-line`}>
          <ThemedText variant="body" style={!stacked && styles.grow} numberOfLines={stacked ? 3 : 2} testID={`${testID}-name`}>
            {name}
          </ThemedText>
          <View style={[styles.line, { gap: space[3] }]}>
            <ThemedText variant="amount">{amount}</ThemedText>
            <ThemedText variant="caption" tone="secondary" style={styles.share} testID={`${testID}-share`}>
              {share}
            </ThemedText>
          </View>
        </View>
        <RankBar value={value} max={max} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center' },
  stack: { flexDirection: 'column', alignItems: 'flex-start' },
  grow: { flex: 1 },
  share: { minWidth: 48, textAlign: 'right' },
});

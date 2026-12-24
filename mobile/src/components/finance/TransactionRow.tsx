import { Pressable, StyleSheet, View } from 'react-native';

import { correctionStatus, type Category, type LedgerRow, type Wallet } from '../../data/finance';
import { t } from '../../i18n';
import { formatShortDate } from '../../lib/dates';
import { useStackedLayout } from '../../theme/textScale';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';
import { Badge } from '../ui/Badge';
import { describeRow } from './describe';

/** Geçmiş ve Bugün satırı: başlık, tarih · cüzdan, işaretli tutar; düzeltme durumu rozetle. */
export function TransactionRow({
  row,
  wallets,
  categories,
  divider,
  onPress,
}: {
  row: LedgerRow;
  wallets: readonly Wallet[];
  categories: readonly Category[];
  divider: boolean;
  onPress: () => void;
}) {
  const { color, space, borderWidth } = useTheme();
  // Büyük yazıda tutar başlığın altına iner; yan yana kalınca başlık "Çocuk o…" kadar kısalıyordu.
  const stacked = useStackedLayout();
  const d = describeRow(row, wallets, categories);
  const status = correctionStatus(row);
  const struck = status === 'deleted' || status === 'edited' || status === 'reversal';
  const amountColor = struck ? color.text.secondary : d.direction === 'in' ? color.text.success : color.text.primary;
  const note = row.description ? ` · ${row.description}` : '';
  const statusLabel = status === 'active' ? null : t(`tx.status.${status}`);
  const amount = (
    <ThemedText variant="amount" style={[{ color: amountColor }, struck && styles.struck]} testID={`tx-amount-${row.id}`}>
      {d.amountText}
    </ThemedText>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[d.title, d.amountText, formatShortDate(row.occurredOn), d.walletLine, row.description, statusLabel].filter(Boolean).join(', ')}
      onPress={onPress}
      testID={`tx-row-${row.id}`}
      style={({ pressed }) => [
        styles.row,
        { gap: space[3], paddingVertical: space[3], paddingHorizontal: space[5], minHeight: 56, backgroundColor: pressed ? color.bg.surfaceMuted : 'transparent' },
        divider && { borderTopWidth: borderWidth.hairline, borderTopColor: color.border.divider },
      ]}
    >
      <View style={[styles.grow, { gap: 2 }]} testID={`tx-main-${row.id}`}>
        <ThemedText variant="bodyStrong" numberOfLines={stacked ? 3 : 1} testID={`tx-title-${row.id}`}>
          {d.title}
        </ThemedText>
        <ThemedText variant="caption" tone="secondary" numberOfLines={stacked ? 3 : 1}>
          {formatShortDate(row.occurredOn)} · {d.walletLine}
          {note}
        </ThemedText>
        {statusLabel ? <Badge label={statusLabel} tone={status === 'replacement' ? 'info' : 'neutral'} /> : null}
        {stacked ? amount : null}
      </View>
      {stacked ? null : amount}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  struck: { textDecorationLine: 'line-through' },
});

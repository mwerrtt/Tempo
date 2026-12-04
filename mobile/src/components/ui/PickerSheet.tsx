import { useMemo, useState } from 'react';
import { FlatList, Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '../../i18n';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';
import { Button } from './Button';
import { RadioRow } from './Controls';
import { TextField } from './TextField';

export interface PickerOption {
  value: string;
  label: string;
  detail?: string;
}

interface Props {
  visible: boolean;
  title: string;
  options: readonly PickerOption[];
  selected: string | null;
  onSelect: (value: string) => void;
  onClose: () => void;
  /** Uzun listelerde (saat dilimi, para birimi) arama alanı. */
  searchable?: boolean;
  testID?: string;
}

/** Tam sayfa seçim listesi: bölge, saat dilimi ve para birimi seçicileri. */
export function PickerSheet({ visible, title, options, selected, onSelect, onClose, searchable = false, testID }: Props) {
  const { color, space, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (!q) return options;
    return options.filter((o) => `${o.label} ${o.detail ?? ''} ${o.value}`.toLocaleLowerCase('tr-TR').includes(q));
  }, [options, query]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View testID={testID} style={[styles.fill, { backgroundColor: color.bg.canvas, paddingTop: space[6] }]}>
        <View style={{ paddingHorizontal: space.screenX, gap: space[4], paddingBottom: space[4] }}>
          <View style={styles.header}>
            <ThemedText variant="title" accessibilityRole="header" style={styles.fill}>
              {title}
            </ThemedText>
            <View>
              <Button variant="text" label={t('common.close')} onPress={onClose} testID={testID ? `${testID}-close` : undefined} />
            </View>
          </View>
          {searchable && (
            <TextField
              label={t('common.search')}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              testID={testID ? `${testID}-search` : undefined}
            />
          )}
        </View>
        <FlatList
          data={filtered}
          keyExtractor={(o) => o.value}
          keyboardShouldPersistTaps="handled"
          accessibilityRole="radiogroup"
          accessibilityLabel={title}
          contentContainerStyle={{ paddingHorizontal: space.screenX, paddingBottom: insets.bottom + space[8] }}
          ListEmptyComponent={
            <ThemedText tone="secondary" style={{ padding: space[5] }}>
              {t('common.noResults')}
            </ThemedText>
          }
          renderItem={({ item, index }) => (
            <View
              style={{
                backgroundColor: color.bg.surface,
                borderTopStartRadius: index === 0 ? radius.card : 0,
                borderTopEndRadius: index === 0 ? radius.card : 0,
                borderBottomStartRadius: index === filtered.length - 1 ? radius.card : 0,
                borderBottomEndRadius: index === filtered.length - 1 ? radius.card : 0,
              }}
            >
              <RadioRow
                label={item.label}
                detail={item.detail}
                selected={item.value === selected}
                divider={index > 0}
                onSelect={() => {
                  onSelect(item.value);
                  onClose();
                }}
                testID={testID ? `${testID}-option-${item.value}` : undefined}
              />
            </View>
          )}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center' },
});

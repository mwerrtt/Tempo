import { addMonthsClamped, compareDates, type LocalDate } from '@tempo/financial-engine';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { t } from '../../i18n';
import { formatDate } from '../../lib/dates';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';
import { Banner } from '../ui/Banner';
import { Button } from '../ui/Button';
import { Chip, ChipGroup } from '../ui/Chip';
import { Row, RowList } from '../ui/RowList';
import { firstOfMonth, MonthGrid } from './MonthGrid';

interface Props {
  label: string;
  value: LocalDate | null;
  onChange: (next: LocalDate | null) => void;
  /** Takvimin açılacağı gün (değer yoksa). */
  today: LocalDate;
  min?: LocalDate;
  max?: LocalDate;
  /** Tarih boş bırakılabilir. */
  optional?: boolean;
  /** İleri tarihler için "1 ay, 3 ay, 6 ay, 1 yıl sonra" kısayolları. */
  shortcuts?: boolean;
  error?: string | null;
  testID: string;
}

/** Tarih satırı; dokununca ay görünümlü seçici açılır. */
export function DateField({ label, value, onChange, today, min, max, optional = false, shortcuts = false, error, testID }: Props) {
  const { color, space, radius, minTarget } = useTheme();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(firstOfMonth(value ?? today));
  const allowed = (d: LocalDate) => (!min || compareDates(d, min) >= 0) && (!max || compareDates(d, max) <= 0);
  const pick = (d: LocalDate | null) => {
    onChange(d);
    setOpen(false);
  };
  return (
    <View style={{ gap: space[2] }}>
      <RowList>
        <Row
          label={label}
          value={value ? formatDate(value, today) : t('date.none')}
          icon="calendar"
          onPress={() => {
            setMonth(firstOfMonth(value ?? today));
            setOpen(true);
          }}
          testID={testID}
        />
      </RowList>
      {error ? <Banner tone="bad" message={error} testID={`${testID}-error`} /> : null}
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <ScrollView
          testID={`${testID}-sheet`}
          style={{ backgroundColor: color.bg.canvas }}
          contentContainerStyle={{ padding: space.screenX, paddingTop: space[6], gap: space[5] }}
        >
          <View style={styles.head}>
            <ThemedText variant="title" accessibilityRole="header" style={styles.fill}>
              {label}
            </ThemedText>
            <View>
              <Button variant="text" label={t('common.close')} onPress={() => setOpen(false)} testID={`${testID}-close`} />
            </View>
          </View>
          {shortcuts ? (
            <ChipGroup label={t('date.shortcuts')}>
              {([1, 3, 6, 12] as const).map((n) => {
                const d = addMonthsClamped(today, n);
                return <Chip key={n} label={n === 12 ? t('date.inYear') : t('date.inMonths', { n })} selected={value === d} onPress={() => pick(d)} testID={`${testID}-in-${n}`} />;
              })}
            </ChipGroup>
          ) : null}
          <MonthGrid
            month={month}
            onMonthChange={setMonth}
            testID={`${testID}-month`}
            renderDay={(d, day) => {
              const selected = d === value;
              const enabled = allowed(d);
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={formatDate(d, today)}
                  accessibilityState={{ selected, disabled: !enabled }}
                  disabled={!enabled}
                  onPress={() => pick(d)}
                  testID={`${testID}-day-${d}`}
                  style={[
                    styles.day,
                    { minHeight: minTarget.ios, borderRadius: radius.control, backgroundColor: selected ? color.bg.selected : 'transparent' },
                    d === today && !selected && { borderWidth: 1, borderColor: color.calendar.today },
                  ]}
                >
                  <ThemedText style={{ color: !enabled ? color.text.disabled : selected ? color.text.onSelected : color.text.primary, opacity: enabled ? 1 : 0.5 }} maxFontSizeMultiplier={1.5}>
                    {day}
                  </ThemedText>
                </Pressable>
              );
            }}
          />
          {optional && value ? <Button variant="text" label={t('date.clear')} onPress={() => pick(null)} testID={`${testID}-clear`} /> : null}
        </ScrollView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  fill: { flex: 1 },
  day: { alignItems: 'center', justifyContent: 'center' },
});

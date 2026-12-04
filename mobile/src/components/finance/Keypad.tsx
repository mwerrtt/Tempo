import { minorDigits, type CurrencyCode } from '@tempo/financial-engine';
import { Pressable, StyleSheet, View } from 'react-native';

import { t } from '../../i18n';
import { useTheme } from '../../theme/ThemeProvider';
import { Icon } from '../Icon';
import { ThemedText } from '../ThemedText';

/** En çok 15 tam basamak: küçük birim Number.MAX_SAFE_INTEGER sınırının altında kalır. */
const MAX_INTEGER_DIGITS = 13;

/** Tuş vuruşunu metne uygular: tek virgül, para biriminin ondalık basamağı kadar kesir, baştaki sıfır yok. */
export function applyKey(text: string, key: string, currency: CurrencyCode): string {
  const digits = minorDigits(currency);
  if (key === 'back') return text.slice(0, -1);
  if (key === ',') {
    if (digits === 0 || text.includes(',')) return text;
    return text === '' ? '0,' : `${text},`;
  }
  const [int = '', frac] = text.split(',');
  if (frac !== undefined) return frac.length >= digits ? text : `${text}${key}`;
  if (int === '0') return key;
  if (int.length >= MAX_INTEGER_DIGITS) return text;
  return `${text}${key}`;
}

/**
 * Tuş takımının düzenleyebildiği metin: binlik ayırıcı yok, sondaki kesir
 * sıfırları atılır (15000 kuruş → "150", 125050 → "1250,5"). Biçimli metin
 * ("1.250,50") tuşlarla düzenlenemez: kesir dolu görünür, noktalar basamak sayılır.
 */
export function keypadText(amount: number, currency: CurrencyCode): string {
  const digits = minorDigits(currency);
  const abs = Math.abs(amount);
  const factor = 10 ** digits;
  const int = String(Math.trunc(abs / factor));
  if (digits === 0) return int;
  const frac = String(abs % factor).padStart(digits, '0').replace(/0+$/, '');
  return frac ? `${int},${frac}` : int;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'back'] as const;

/**
 * Hızlı ekleme tuş takımı (önizleme `.keypad`). Her tuş ekran okuyucuda ayrı
 * düğmedir; virgül ondalığı olmayan para biriminde devre dışıdır.
 */
export function Keypad({ value, onChange, currency, testID = 'keypad' }: { value: string; onChange: (next: string) => void; currency: CurrencyCode; testID?: string }) {
  const { color, space, radius, minTarget } = useTheme();
  const noDecimal = minorDigits(currency) === 0;
  return (
    <View style={[styles.grid, { gap: space[2] }]} testID={testID}>
      {KEYS.map((key) => {
        const disabled = key === ',' && noDecimal;
        const label = key === 'back' ? t('add.key.backspace') : key === ',' ? t('add.key.decimal') : key;
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={() => onChange(applyKey(value, key, currency))}
            onLongPress={key === 'back' ? () => onChange('') : undefined}
            testID={`${testID}-${key === ',' ? 'comma' : key}`}
            style={({ pressed }) => [
              styles.key,
              {
                minHeight: minTarget.ios + space[1],
                borderRadius: radius.control,
                backgroundColor: pressed ? color.bg.surfaceMuted : color.bg.surface,
                opacity: disabled ? 0.4 : 1,
              },
            ]}
          >
            {key === 'back' ? (
              <Icon name="backspace" color={color.text.primary} size={22} />
            ) : (
              <ThemedText variant="title" style={{ color: color.text.primary }}>
                {key}
              </ThemedText>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  key: { flexBasis: '31%', flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
});

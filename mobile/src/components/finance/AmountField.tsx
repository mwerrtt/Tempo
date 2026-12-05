import type { CurrencyCode } from '@tempo/financial-engine';
import { forwardRef } from 'react';
import type { TextInputInstance } from 'react-native';

import { t, type MessageKey } from '../../i18n';
import { keyboardFor } from '../../lib/amount';
import { TextField } from '../ui/TextField';

/** Tutar alanı: Türkçe ondalık klavye, para birimi etiketi; doğrulama çağıranda (`parseAmount`). */
export const AmountField = forwardRef<
  TextInputInstance,
  {
    label?: string;
    value: string;
    onChangeText: (text: string) => void;
    currency: CurrencyCode;
    error?: MessageKey | null;
    hint?: string;
    testID?: string;
    allowNegative?: boolean;
    onSubmitEditing?: () => void;
    autoFocus?: boolean;
  }
>(function AmountField({ label, value, onChangeText, currency, error, hint, testID, allowNegative, onSubmitEditing, autoFocus }, ref) {
  return (
    <TextField
      ref={ref}
      label={`${label ?? t('amount.label')} (${currency})`}
      value={value}
      onChangeText={onChangeText}
      // `inputMode` verilmez: React Native'de `keyboardType`'ı ezer (eksi için harf klavyesi açılıyordu).
      keyboardType={allowNegative ? 'numbers-and-punctuation' : keyboardFor(currency)}
      autoCorrect={false}
      autoCapitalize="none"
      error={error ? t(error) : null}
      hint={hint}
      testID={testID}
      returnKeyType="done"
      onSubmitEditing={onSubmitEditing}
      autoFocus={autoFocus}
    />
  );
});

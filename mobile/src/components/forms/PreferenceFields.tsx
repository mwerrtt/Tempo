import { useMemo, useState } from 'react';
import { View } from 'react-native';

import type { Preferences } from '../../data/account';
import { t } from '../../i18n';
import {
  currencyLabel,
  currencyOptions,
  regionLabel,
  regionOptions,
  timezoneLabel,
  timezoneOptions,
} from '../../preferences/options';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';
import { Banner } from '../ui/Banner';
import { PhaseBadge } from '../ui/Controls';
import { PickerSheet } from '../ui/PickerSheet';
import { Row, RowList } from '../ui/RowList';

type Sheet = 'region' | 'timezone' | 'currency' | null;

/**
 * Dil, bölge, saat dilimi ve para birimi satırları (önizleme Ayarlar › Dil ve bölge).
 * Arayüz dili yalnızca Türkçe; diğer diller V2 rozetiyle devre dışı görünür.
 */
export function PreferenceFields({
  value,
  onChange,
  currencies,
  currencyLoadFailed = false,
}: {
  value: Preferences;
  onChange: (next: Preferences) => void;
  /** Sunucudaki etkin ISO 4217 kodları; yüklenirken `null`. */
  currencies: readonly string[] | null;
  currencyLoadFailed?: boolean;
}) {
  const { space } = useTheme();
  const [sheet, setSheet] = useState<Sheet>(null);
  const regions = useMemo(() => regionOptions(), []);
  const zones = useMemo(() => timezoneOptions([value.timezone]), [value.timezone]);
  const money = useMemo(() => {
    const codes = currencies && currencies.length > 0 ? currencies : [value.currency];
    return currencyOptions(codes.includes(value.currency) ? codes : [value.currency, ...codes]);
  }, [currencies, value.currency]);

  return (
    <View style={{ gap: space[4] }}>
      <RowList>
        <Row label={t('prefs.language')} value={t('prefs.languageTr')} icon="globe" />
        <Row
          label={t('prefs.otherLanguages')}
          divider
          disabled
          end={<PhaseBadge phase="V2" />}
          testID="pref-other-languages"
        />
      </RowList>
      <RowList>
        <Row
          label={t('prefs.region')}
          value={regionLabel(value.region)}
          onPress={() => setSheet('region')}
          testID="pref-region"
        />
        <Row
          label={t('prefs.timezone')}
          value={timezoneLabel(value.timezone)}
          detail={value.timezone}
          onPress={() => setSheet('timezone')}
          divider
          testID="pref-timezone"
        />
        <Row
          label={t('prefs.currency')}
          value={currencyLabel(value.currency)}
          onPress={() => setSheet('currency')}
          disabled={currencies === null && !currencyLoadFailed}
          divider
          testID="pref-currency"
        />
      </RowList>
      {currencyLoadFailed ? <Banner tone="warn" message={t('prefs.currencyLoadFailed')} /> : null}
      <ThemedText variant="caption" tone="secondary" style={{ paddingHorizontal: space[2] }}>
        {t('prefs.currencyNote')}
      </ThemedText>

      <PickerSheet
        visible={sheet === 'region'}
        title={t('prefs.region')}
        options={regions}
        selected={value.region}
        onSelect={(region) => onChange({ ...value, region })}
        onClose={() => setSheet(null)}
        searchable
        testID="sheet-region"
      />
      <PickerSheet
        visible={sheet === 'timezone'}
        title={t('prefs.timezone')}
        options={zones}
        selected={value.timezone}
        onSelect={(timezone) => onChange({ ...value, timezone })}
        onClose={() => setSheet(null)}
        searchable
        testID="sheet-timezone"
      />
      <PickerSheet
        visible={sheet === 'currency'}
        title={t('prefs.currency')}
        options={money}
        selected={value.currency}
        onSelect={(currency) => onChange({ ...value, currency })}
        onClose={() => setSheet(null)}
        searchable
        testID="sheet-currency"
      />
    </View>
  );
}

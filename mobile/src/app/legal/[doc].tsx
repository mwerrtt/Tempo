import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { ThemedText } from '../../components/ThemedText';
import { Banner } from '../../components/ui/Banner';
import { Screen } from '../../components/ui/Screen';
import { t } from '../../i18n';
import { LEGAL_DOCUMENTS, LEGAL_VERSIONS, type LegalDocId } from '../../legal/documents';
import { publisherComplete } from '../../legal/publisher';
import { formatDate } from '../../lib/dates';
import { useTheme } from '../../theme/ThemeProvider';

/** Kullanım koşulları ve aydınlatma metni; oturum açmadan da okunur. */
export default function LegalDocument() {
  const { space } = useTheme();
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const id: LegalDocId = doc === 'terms' ? 'terms' : 'privacy';
  return (
    <Screen withHeader testID={`legal-${id}`}>
      <View style={{ gap: space[1] }}>
        <ThemedText variant="title" accessibilityRole="header">
          {t(`legal.${id}`)}
        </ThemedText>
        <ThemedText variant="caption" tone="secondary">
          {t('legal.version', { date: formatDate(LEGAL_VERSIONS[id], '0000-01-01') })}
        </ThemedText>
      </View>
      {!publisherComplete ? <Banner tone="warn" message={t('legal.incomplete')} testID="legal-incomplete" /> : null}
      {LEGAL_DOCUMENTS[id].map((s) => (
        <View key={s.heading} style={{ gap: space[2] }}>
          <ThemedText variant="bodyStrong" accessibilityRole="header">
            {s.heading}
          </ThemedText>
          {s.body.map((p) => (
            <ThemedText key={p} selectable>
              {p}
            </ThemedText>
          ))}
        </View>
      ))}
    </Screen>
  );
}

import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useAccount } from '../../../auth/AuthProvider';
import { CycleHero } from '../../../components/forms/CycleHero';
import { ThemedText } from '../../../components/ThemedText';
import { IconButton } from '../../../components/ui/Controls';
import { Screen } from '../../../components/ui/Screen';
import { EmptyState } from '../../../components/ui/States';
import { t } from '../../../i18n';
import { formatLongDate, todayIn } from '../../../lib/dates';
import { cycleSummary } from '../../../preferences/cycleSummary';
import { useTheme } from '../../../theme/ThemeProvider';

/**
 * Bugün. Faz 2'de yalnızca motorun maaş dönemi hesabı gösterilir. Harcanabilir
 * tutar gelir, cüzdan ve sabit gider olmadan hesaplanamaz; uydurma rakam
 * yerine nedenini anlatan boş durum gösterilir (CLAUDE.md).
 */
export default function Today() {
  const { space } = useTheme();
  const router = useRouter();
  const { profile, cycle } = useAccount();
  const today = todayIn(profile.timezone);
  const summary = cycle ? cycleSummary(cycle, today) : null;
  const greeting = profile.displayName ? t('today.greeting', { name: profile.displayName }) : t('today.greetingAnon');

  return (
    <Screen aboveTabBar testID="today-screen">
      <View style={[styles.header, { gap: space[3] }]}>
        <View style={styles.grow}>
          <ThemedText variant="caption" tone="secondary" testID="today-date">
            {formatLongDate(today)}
          </ThemedText>
          <ThemedText variant="title" accessibilityRole="header" numberOfLines={1}>
            {greeting}
          </ThemedText>
        </View>
        <IconButton icon="gear" label={t('today.settings')} onPress={() => router.push('/settings')} testID="open-settings" />
      </View>

      {summary ? <CycleHero summary={summary} testID="today-cycle" /> : null}

      <EmptyState icon="wallet" title={t('today.empty.title')} body={t('today.empty.body')} testID="today-empty" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
});

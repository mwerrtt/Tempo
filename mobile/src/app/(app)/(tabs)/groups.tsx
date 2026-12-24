import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Loadable } from '../../../components/finance/Loadable';
import { ThemedText } from '../../../components/ThemedText';
import { Button } from '../../../components/ui/Button';
import { IconButton } from '../../../components/ui/Controls';
import { Row, RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { EmptyState } from '../../../components/ui/States';
import { activeMembers, type GroupSummary } from '../../../data/groups';
import { useGroups } from '../../../data/hooks';
import { useRefreshOnFocus } from '../../../data/refreshOnFocus';
import { t } from '../../../i18n';
import { money } from '../../../lib/amount';
import { useTheme } from '../../../theme/ThemeProvider';

export default function Groups() {
  const { space } = useTheme();
  const router = useRouter();
  const groups = useGroups();
  useRefreshOnFocus(groups.refresh);

  const balance = (g: GroupSummary) =>
    g.myBalance === 0 ? t('group.settled') : g.myBalance > 0 ? t('group.youGet', { x: money(g.myBalance, g.currency) }) : t('group.youOwe', { x: money(-g.myBalance, g.currency) });
  const list = (items: GroupSummary[]) => (
    <RowList>
      {items.map((g, i) => (
        <Row
          key={g.id}
          label={g.name}
          detail={`${t(`group.kind.${g.kind}`)} · ${t('group.memberCount', { n: activeMembers(g).length })}`}
          value={balance(g)}
          divider={i > 0}
          onPress={() => router.push(`/groups/${g.id}`)}
          testID={`group-${g.id}`}
        />
      ))}
    </RowList>
  );

  return (
    <Screen aboveTabBar testID="groups-screen">
      <View style={[styles.head, { gap: space[3] }]}>
        <ThemedText variant="heading" accessibilityRole="header" style={styles.fill}>
          {t('tabs.groups')}
        </ThemedText>
        <IconButton icon="plus" label={t('groups.new')} onPress={() => router.push('/groups/new')} testID="groups-new" />
      </View>
      <Loadable state={groups} testID="groups">
        {() => {
          const all = groups.data ?? [];
          const open = all.filter((g) => g.archivedAt === null);
          const archived = all.filter((g) => g.archivedAt !== null);
          const actions = (
            <>
              <Button variant={all.length === 0 ? 'primary' : 'secondary'} label={t('groups.new')} onPress={() => router.push('/groups/new')} testID="groups-create" />
              <Button variant="text" label={t('groups.join')} onPress={() => router.push('/groups/join')} testID="groups-join" />
            </>
          );
          if (all.length === 0) {
            return (
              <EmptyState icon="group" title={t('groups.empty.title')} body={t('groups.empty.body')} testID="groups-empty">
                {actions}
              </EmptyState>
            );
          }
          return (
            <>
              {open.length > 0 ? list(open) : null}
              {actions}
              {archived.length > 0 ? <Section title={t('groups.archived')}>{list(archived)}</Section> : null}
              <ThemedText variant="caption" tone="secondary">
                {t('group.privacy')}
              </ThemedText>
            </>
          );
        }}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({ head: { flexDirection: 'row', alignItems: 'center' }, fill: { flex: 1 } });

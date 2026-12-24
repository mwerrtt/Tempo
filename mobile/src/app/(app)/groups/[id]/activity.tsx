import { useLocalSearchParams } from 'expo-router';

import { Loadable } from '../../../../components/finance/Loadable';
import { ThemedText } from '../../../../components/ThemedText';
import { Row, RowList } from '../../../../components/ui/RowList';
import { Screen } from '../../../../components/ui/Screen';
import { fetchActivity, type ActivityRow, type GroupDetail } from '../../../../data/groups';
import { combine, useGroup } from '../../../../data/hooks';
import { KEYS, useResource } from '../../../../data/store';
import { locale, t, type MessageKey } from '../../../../i18n';
import { tr } from '../../../../i18n/tr';

const describe = (a: ActivityRow): string => {
  const key = `activity.${a.entity}.${a.action}`;
  return key in tr ? t(key as MessageKey) : t('activity.other');
};

/** Grubun denetim izi: kim, ne zaman, ne yaptı. */
export default function Activity() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const group = useGroup(id);
  const activity = useResource(`${KEYS.group}:${id}:activity`, (client) => fetchActivity(client, id));
  const state = combine<[GroupDetail | null, ActivityRow[]]>([group, activity]);
  const who = (actor: string | null) => group.data?.members.find((m) => m.userId !== null && m.userId === actor)?.name ?? t('activity.former');
  return (
    <Screen withHeader testID="activity-screen">
      <Loadable state={state} testID="activity">
        {() => (
          <>
            <RowList>
              {activity.data!.length === 0 ? <Row label={t('activity.empty')} /> : null}
              {activity.data!.map((a, i) => (
                <Row
                  key={a.id}
                  label={describe(a)}
                  detail={`${who(a.actorId)} · ${new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(a.at))}`}
                  divider={i > 0}
                />
              ))}
            </RowList>
            <ThemedText variant="caption" tone="secondary">
              {t('activity.note')}
            </ThemedText>
          </>
        )}
      </Loadable>
    </Screen>
  );
}

import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Share, View } from 'react-native';

import { AmountField } from '../../../../components/finance/AmountField';
import { Loadable } from '../../../../components/finance/Loadable';
import { ThemedText } from '../../../../components/ThemedText';
import { Banner } from '../../../../components/ui/Banner';
import { Button } from '../../../../components/ui/Button';
import { Row, RowList } from '../../../../components/ui/RowList';
import { Screen } from '../../../../components/ui/Screen';
import { Section } from '../../../../components/ui/Section';
import { TextField } from '../../../../components/ui/TextField';
import {
  activeMembers,
  addPlaceholder,
  createInvite,
  fetchInvites,
  INVITE_MAX_USES,
  INVITE_TTL_HOURS,
  leaveGroup,
  removeMember,
  renameMember,
  revokeInvite,
  transferOwnership,
  updateGroup,
  type GroupDetail,
  type GroupMember,
} from '../../../../data/groups';
import { useAction, useGroup } from '../../../../data/hooks';
import { KEYS, useFinance, useResource } from '../../../../data/store';
import { t, type MessageKey } from '../../../../i18n';
import { amountInputText, parseAmount } from '../../../../lib/amount';
import { useTheme } from '../../../../theme/ThemeProvider';

const NAME_MAX = 60;
const ROLE = { owner: 'group.role.owner', admin: 'group.role.admin', member: 'group.role.member' } as const;

function Invites({ group }: { group: GroupDetail }) {
  const { space } = useTheme();
  const { client } = useFinance();
  const action = useAction();
  const key = `${KEYS.group}:${group.id}:invites`;
  const invites = useResource(key, (c) => fetchInvites(c, group.id));
  const share = () =>
    void action.run(
      'invite',
      async () => {
        const invite = await createInvite(client, group.id);
        const link = Linking.createURL('/groups/join', { queryParams: { token: invite.token } });
        await Share.share({ message: t('invite.message', { group: group.name, link, code: invite.token, hours: INVITE_TTL_HOURS }) });
      },
      [key],
    );
  return (
    <Section title={t('invite.title')} testID="group-invites">
      <View style={{ gap: space[3] }}>
        <ThemedText tone="secondary">{t('invite.body', { hours: INVITE_TTL_HOURS, n: INVITE_MAX_USES })}</ThemedText>
        <Button label={t('invite.share')} onPress={share} loading={action.busy === 'invite'} disabled={action.busy !== null} testID="invite-share" />
        {invites.data && invites.data.length > 0 ? (
          <RowList>
            {invites.data.map((i, n) => (
              <Row
                key={i.id}
                label={t('invite.active', { n: i.useCount, max: i.maxUses })}
                detail={t('invite.expires', { date: new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(i.expiresAt)) })}
                value={t('invite.revoke')}
                onPress={() => void action.run('revoke', () => revokeInvite(client, i.id), [key])}
                divider={n > 0}
                testID={`invite-${i.id}`}
              />
            ))}
          </RowList>
        ) : null}
        {action.error ? <Banner tone="bad" message={t(action.error)} testID="invite-error" /> : null}
      </View>
    </Section>
  );
}

function Body({ group, onLeft }: { group: GroupDetail; onLeft: () => void }) {
  const { space } = useTheme();
  const { client } = useFinance();
  const action = useAction();
  const me = group.members.find((m) => m.id === group.myMemberId)!;
  const admin = me.role !== 'member';
  const archived = group.archivedAt !== null;
  const [newName, setNewName] = useState('');
  const [myName, setMyName] = useState(me.name);
  const [groupName, setGroupName] = useState(group.name);
  const [budget, setBudget] = useState(group.budget ? amountInputText(group.budget, group.currency) : '');
  const [error, setError] = useState<{ field: 'new' | 'mine' | 'group' | 'budget'; key: MessageKey } | null>(null);
  const refreshes = [`${KEYS.group}:${group.id}`, KEYS.groups];
  const run = (name: string, fn: () => Promise<unknown>) => action.run(name, fn, refreshes);
  const err = (field: string) => (error?.field === field ? t(error.key) : null);

  const confirm = (title: string, body: MessageKey, label: MessageKey, onPress: () => void) =>
    Alert.alert(title, t(body), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t(label), style: 'destructive', onPress },
    ]);
  const manage = (m: GroupMember) =>
    Alert.alert(m.name, undefined, [
      ...(me.role === 'owner' && m.userId ? [{ text: t('group.makeOwner'), onPress: () => confirm(t('group.makeOwnerTitle', { name: m.name }), 'group.makeOwnerBody', 'group.makeOwner', () => void run('owner', () => transferOwnership(client, m.id))) }] : []),
      ...(m.role !== 'owner' ? [{ text: t('group.remove'), style: 'destructive' as const, onPress: () => confirm(t('group.removeTitle', { name: m.name }), 'group.removeBody', 'group.remove', () => void run('remove', () => removeMember(client, m.id))) }] : []),
      { text: t('common.cancel'), style: 'cancel' },
    ]);

  const addPerson = () => {
    if (!newName.trim()) return setError({ field: 'new', key: 'validation.nameRequired' });
    setError(null);
    void run('add', () => addPlaceholder(client, group.id, newName)).then((ok) => ok && setNewName(''));
  };
  const saveMine = () => {
    if (!myName.trim()) return setError({ field: 'mine', key: 'validation.nameRequired' });
    setError(null);
    void run('mine', () => renameMember(client, me.id, myName));
  };
  const saveGroup = () => {
    if (!groupName.trim()) return setError({ field: 'group', key: 'group.nameRequired' });
    const parsed = parseAmount(budget, group.currency, { emptyAsZero: true, allowZero: true });
    if (!parsed.ok) return setError({ field: 'budget', key: parsed.key });
    setError(null);
    void run('group', () => updateGroup(client, group.id, { name: groupName, budget: parsed.value || null }));
  };

  return (
    <>
      <Section title={t('group.members')} testID="group-members">
        <RowList>
          {activeMembers(group).map((m, i) => (
            <Row
              key={m.id}
              label={m.id === me.id ? `${m.name} (${t('group.you')})` : m.name}
              detail={m.userId ? t(ROLE[m.role]) : t('group.placeholder')}
              divider={i > 0}
              onPress={admin && m.id !== me.id && !archived ? () => manage(m) : undefined}
              testID={`member-${m.id}`}
            />
          ))}
        </RowList>
      </Section>
      {action.error ? <Banner tone="bad" message={t(action.error === 'error.conflict' ? 'group.settleFirst' : action.error)} testID="members-error" /> : null}

      {admin && !archived ? (
        <>
          <Invites group={group} />
          <Section title={t('group.addPerson')}>
            <View style={{ gap: space[3] }}>
              <TextField label={t('group.personName')} value={newName} onChangeText={setNewName} maxLength={NAME_MAX} hint={t('group.addPersonHint')} error={err('new')} testID="member-new-name" />
              <Button variant="secondary" label={t('group.addPerson')} onPress={addPerson} loading={action.busy === 'add'} disabled={action.busy !== null} testID="member-add" />
            </View>
          </Section>
        </>
      ) : null}

      <Section title={t('group.displayName')}>
        <View style={{ gap: space[3] }}>
          <TextField label={t('group.displayName')} value={myName} onChangeText={setMyName} maxLength={NAME_MAX} hint={t('group.displayNameHint')} error={err('mine')} testID="member-my-name" />
          {myName.trim() !== me.name ? <Button variant="secondary" label={t('common.save')} onPress={saveMine} loading={action.busy === 'mine'} disabled={action.busy !== null} testID="member-my-save" /> : null}
        </View>
      </Section>

      {admin ? (
        <Section title={t('group.settings')}>
          <View style={{ gap: space[3] }}>
            {!archived ? (
              <>
                <TextField label={t('group.name')} value={groupName} onChangeText={setGroupName} maxLength={NAME_MAX} error={err('group')} testID="group-name" />
                <AmountField label={t('group.budget')} value={budget} onChangeText={setBudget} currency={group.currency} error={error?.field === 'budget' ? error.key : null} hint={t('group.budgetHint')} testID="group-budget-amount" />
                <Button variant="secondary" label={t('common.save')} onPress={saveGroup} loading={action.busy === 'group'} disabled={action.busy !== null} testID="group-save" />
              </>
            ) : null}
            <Button
              variant="text"
              label={archived ? t('group.restore') : t('group.archive')}
              onPress={() => (archived ? void run('archive', () => updateGroup(client, group.id, { archived: false })) : confirm(t('group.archiveTitle'), 'group.archiveBody', 'group.archive', () => void run('archive', () => updateGroup(client, group.id, { archived: true }))))}
              disabled={action.busy !== null}
              testID="group-archive"
            />
          </View>
        </Section>
      ) : null}
      <Button
        variant="text"
        label={t('group.leave')}
        onPress={() => confirm(t('group.leaveTitle'), 'group.leaveBody', 'group.leave', () => void run('leave', () => leaveGroup(client, group.id)).then((ok) => ok && onLeft()))}
        disabled={action.busy !== null}
        testID="group-leave"
      />
    </>
  );
}

export default function Members() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const group = useGroup(id);
  return (
    <Screen withHeader testID="members-screen">
      <Loadable state={group} testID="members">
        {() => (group.data?.myMemberId ? <Body group={group.data} onLeft={() => router.dismissTo('/groups')} /> : <Banner tone="bad" message={t('group.notFound')} />)}
      </Loadable>
    </Screen>
  );
}

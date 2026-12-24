import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useAccount } from '../../../../auth/AuthProvider';
import { AmountField } from '../../../../components/finance/AmountField';
import { DateField } from '../../../../components/finance/DateField';
import { Loadable } from '../../../../components/finance/Loadable';
import { WalletChoice } from '../../../../components/finance/WalletChoice';
import { ThemedText } from '../../../../components/ThemedText';
import { Banner } from '../../../../components/ui/Banner';
import { Button } from '../../../../components/ui/Button';
import { Row, RowList } from '../../../../components/ui/RowList';
import { Screen } from '../../../../components/ui/Screen';
import { TextField } from '../../../../components/ui/TextField';
import type { Wallet } from '../../../../data/finance';
import { bookSettlement, canConfirmSettlement, memberName, recordAndConfirmSettlement, recordSettlement, type GroupDetail, type SettlementRow } from '../../../../data/groups';
import { combine, useAction, useGroup, useWallets } from '../../../../data/hooks';
import { newId } from '../../../../data/ids';
import { KEYS, LEDGER_KEYS, useFinance } from '../../../../data/store';
import { t, type MessageKey } from '../../../../i18n';
import { amountInputText, money, parseAmount } from '../../../../lib/amount';
import { formatDate, todayIn } from '../../../../lib/dates';

/** Ödeşme kaydı: para uygulamadan geçmez; alan kişi onaylayınca bakiyeler değişir. */
function RecordForm({ group, from, to, amount, onDone }: { group: GroupDetail; from: string; to: string; amount: number; onDone: () => void }) {
  const { client } = useFinance();
  const { profile } = useAccount();
  const action = useAction();
  const today = todayIn(profile.timezone);
  const [id] = useState(newId);
  const [text, setText] = useState(amountInputText(amount, group.currency));
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [error, setError] = useState<MessageKey | null>(null);
  const confirmsNow = canConfirmSettlement(group, to);
  const save = () => {
    const parsed = parseAmount(text, group.currency);
    if (!parsed.ok) return setError(parsed.key);
    if (parsed.value > amount) return setError('settle.tooMuch');
    setError(null);
    void action
      .run('save', () => (confirmsNow ? recordAndConfirmSettlement : recordSettlement)(client, { id, groupId: group.id, from, to, amount: parsed.value, date, note }), [KEYS.group, KEYS.groups])
      .then((ok) => ok && onDone());
  };
  return (
    <>
      <RowList>
        <Row label={t('settle.from')} value={memberName(group, from)} />
        <Row label={t('settle.to')} value={memberName(group, to)} divider />
      </RowList>
      <AmountField label={t('goal.amount')} value={text} onChangeText={setText} currency={group.currency} error={error} testID="settle-amount" />
      <DateField label={t('goal.date')} value={date} onChange={(d) => setDate(d ?? today)} today={today} max={today} testID="settle-date" />
      <TextField label={t('add.note')} value={note} onChangeText={setNote} maxLength={200} testID="settle-note" />
      <Banner tone="info" message={confirmsNow ? t('settle.noteReceived', { name: memberName(group, to) }) : t('settle.note', { name: memberName(group, to) })} />
      {action.error ? <Banner tone="bad" message={t(action.error)} testID="settle-error" /> : null}
      <Button label={t('settle.record')} onPress={save} loading={action.busy !== null} disabled={action.busy !== null} testID="settle-save" />
    </>
  );
}

function BookForm({ group, settlement, wallets, onDone }: { group: GroupDetail; settlement: SettlementRow; wallets: Wallet[]; onDone: () => void }) {
  const { client } = useFinance();
  const { profile } = useAccount();
  const action = useAction();
  const [txId] = useState(newId);
  const usable = wallets.filter((w) => w.archivedAt === null && w.currency === group.currency && w.kind !== 'credit_card');
  const [walletId, setWalletId] = useState<string | null>(usable.find((w) => w.isSpendable)?.id ?? usable[0]?.id ?? null);
  const paying = settlement.from === group.myMemberId;
  return (
    <>
      <RowList>
        <Row label={t('settle.arrow', { from: memberName(group, settlement.from), to: memberName(group, settlement.to) })} detail={formatDate(settlement.occurredOn, todayIn(profile.timezone))} value={money(settlement.amount, group.currency)} />
      </RowList>
      <ThemedText tone="secondary">{t('book.settlementBody')}</ThemedText>
      {usable.length > 0 ? (
        <WalletChoice title={paying ? t('debt.form.fromWallet') : t('debt.form.toWallet')} wallets={usable} value={walletId} onChange={setWalletId} testID="settle-wallet" />
      ) : (
        <Banner tone="info" message={t('book.noWallet', { currency: group.currency })} />
      )}
      {action.error ? <Banner tone="bad" message={t(action.error)} testID="settle-error" /> : null}
      <Button
        label={t('book.save')}
        onPress={() => {
          if (!walletId) return;
          void action.run('book', () => bookSettlement(client, settlement.id, txId, walletId), [KEYS.group, ...LEDGER_KEYS]).then((ok) => ok && onDone());
        }}
        loading={action.busy !== null}
        disabled={action.busy !== null || !walletId}
        testID="settle-book"
      />
    </>
  );
}

export default function Settle() {
  const router = useRouter();
  const p = useLocalSearchParams<{ id: string; from?: string; to?: string; amount?: string; book?: string }>();
  const group = useGroup(p.id);
  const wallets = useWallets();
  const state = combine<[GroupDetail | null, Wallet[]]>([group, wallets]);
  const amount = /^\d{1,15}$/.test(p.amount ?? '') ? Number(p.amount) : 0;
  return (
    <Screen withHeader testID="settle-screen">
      <Loadable state={state} testID="settle">
        {() => {
          const g = group.data;
          const settlement = g?.settlements.find((s) => s.id === p.book && s.status === 'confirmed');
          if (g && settlement) return <BookForm group={g} settlement={settlement} wallets={wallets.data!} onDone={() => router.back()} />;
          const known = (id?: string) => g?.members.some((m) => m.id === id) === true;
          if (g && p.from && p.to && known(p.from) && known(p.to) && amount > 0) {
            return <RecordForm group={g} from={p.from} to={p.to} amount={amount} onDone={() => router.back()} />;
          }
          return <Banner tone="bad" message={t('settle.notFound')} />;
        }}
      </Loadable>
    </Screen>
  );
}

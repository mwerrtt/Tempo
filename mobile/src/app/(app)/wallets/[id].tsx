import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { useAccount } from '../../../auth/AuthProvider';
import { AmountField } from '../../../components/finance/AmountField';
import { Loadable } from '../../../components/finance/Loadable';
import { WalletBadge } from '../../../components/finance/WalletVisuals';
import { ThemedText } from '../../../components/ThemedText';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { PickerSheet } from '../../../components/ui/PickerSheet';
import { Row, RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { SwitchRow } from '../../../components/ui/SwitchRow';
import { TextField } from '../../../components/ui/TextField';
import { updateWallet, walletClass, type Wallet } from '../../../data/finance';
import { useAction, useWallets } from '../../../data/hooks';
import { KEYS, LEDGER_KEYS, useFinance } from '../../../data/store';
import { t, type MessageKey } from '../../../i18n';
import { amountInputText, money, parseAmount } from '../../../lib/amount';
import { useActiveCurrencies } from '../../../preferences/useCurrencies';
import { useTheme } from '../../../theme/ThemeProvider';

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

function WalletDetail({ wallet }: { wallet: Wallet }) {
  const { space } = useTheme();
  const router = useRouter();
  const { profile } = useAccount();
  const { client } = useFinance();
  const currencies = useActiveCurrencies();
  const action = useAction();
  const card = wallet.kind === 'credit_card';
  const archived = wallet.archivedAt !== null;

  const [name, setName] = useState(wallet.name);
  const [currency, setCurrency] = useState(wallet.currency);
  const [limitText, setLimitText] = useState(wallet.creditLimit !== null ? amountInputText(wallet.creditLimit, wallet.currency) : '');
  const [statementDay, setStatementDay] = useState(wallet.statementDay);
  const [dueDay, setDueDay] = useState(wallet.paymentDueDay);
  const [picker, setPicker] = useState<'currency' | 'statement' | 'due' | null>(null);
  const [fieldError, setFieldError] = useState<MessageKey | null>(null);
  // "Kaydedildi" yalnızca alanlar kaydedilen değerlerle aynıyken görünür; düzenleme başlayınca kaybolur.
  const snapshot = JSON.stringify([name, currency, limitText, statementDay, dueDay]);
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const saved = savedSnapshot === snapshot;

  const save = () => {
    setFieldError(null);
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 60) return setFieldError('wallet.form.nameRequired');
    let creditLimit: number | null = null;
    if (card && limitText.trim()) {
      const limit = parseAmount(limitText, currency, { allowZero: true });
      if (!limit.ok) return setFieldError(limit.key);
      creditLimit = limit.value;
    }
    if (card && (statementDay === null) !== (dueDay === null)) return setFieldError('wallet.form.daysPaired');
    void action
      .run(
        'save',
        () =>
          updateWallet(client, wallet.id, {
            name: trimmed,
            ...(currency !== wallet.currency ? { currency } : {}),
            ...(card ? { creditLimit, statementDay, paymentDueDay: dueDay } : {}),
          }),
        LEDGER_KEYS,
      )
      .then((ok) => ok && setSavedSnapshot(snapshot));
  };

  const toggleArchive = () => {
    if (!archived && wallet.balance !== 0) return setFieldError('wallet.detail.archiveBlocked');
    const run = () => void action.run('archive', () => updateWallet(client, wallet.id, { archived: !archived }), [KEYS.wallets]);
    if (archived) return run();
    Alert.alert(t('wallet.detail.archiveTitle'), t('wallet.detail.archiveBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.archive'), style: 'destructive', onPress: run },
    ]);
  };

  const cls = walletClass(wallet);
  return (
    <>
      <Stack.Screen options={{ title: wallet.name }} />
      <View style={{ gap: space[2] }}>
        <ThemedText variant="label" tone="secondary">
          {t('wallet.detail.balance')}
        </ThemedText>
        <ThemedText variant="title" testID="wallet-detail-balance">
          {money(wallet.balance, wallet.currency)}
        </ThemedText>
        <WalletBadge wallet={wallet} reporting={profile.currency} />
        <ThemedText variant="caption" tone="secondary">
          {t(`wallet.class.${cls}.detail`)} · {t('wallet.detail.entries', { n: wallet.entryCount })}
        </ThemedText>
      </View>

      {archived ? <Banner tone="info" message={t('wallet.detail.archiveBody')} /> : null}

      <TextField label={t('wallet.form.name')} value={name} onChangeText={setName} maxLength={60} testID="wallet-detail-name" />
      <RowList>
        <Row
          label={t('wallet.form.currency')}
          value={currency}
          detail={wallet.entryCount > 0 ? t('wallet.form.currencyLocked') : undefined}
          onPress={wallet.entryCount > 0 ? undefined : () => setPicker('currency')}
          testID="wallet-detail-currency"
        />
        {!card ? (
          <SwitchRow
            label={t('wallet.form.spendable')}
            detail={t('wallet.form.spendableHint')}
            value={wallet.isSpendable}
            onChange={(v) => void action.run('spendable', () => updateWallet(client, wallet.id, { isSpendable: v }), LEDGER_KEYS)}
            disabled={action.busy !== null}
            divider
            testID="wallet-detail-spendable"
          />
        ) : null}
      </RowList>

      {card ? (
        <>
          <AmountField
            label={`${t('wallet.form.limit')} (${t('common.optional')})`}
            hint={t('wallet.form.limitHint')}
            value={limitText}
            onChangeText={setLimitText}
            currency={currency}
            testID="wallet-detail-limit"
          />
          <RowList>
            <Row
              label={t('wallet.form.statementDay')}
              value={statementDay ? t('wallet.form.dayValue', { day: statementDay }) : t('common.none')}
              onPress={() => setPicker('statement')}
            />
            <Row
              label={t('wallet.form.dueDay')}
              value={dueDay ? t('wallet.form.dayValue', { day: dueDay }) : t('common.none')}
              onPress={() => setPicker('due')}
              divider
            />
          </RowList>
        </>
      ) : null}

      {fieldError ? <Banner tone="bad" message={t(fieldError)} testID="wallet-detail-field-error" /> : null}
      {action.error ? <Banner tone="bad" message={t(action.error)} testID="wallet-detail-error" /> : null}
      {saved ? <Banner tone="ok" message={t('common.saved')} testID="wallet-detail-saved" /> : null}
      <Button label={t('common.save')} onPress={save} loading={action.busy === 'save'} disabled={action.busy !== null} testID="wallet-detail-save" />

      <Section title={t('wallets.title')}>
        <RowList>
          <Row
            label={t('wallet.detail.history')}
            icon="list"
            onPress={() => router.push({ pathname: '/history', params: { walletId: wallet.id } })}
            testID="wallet-detail-history"
          />
          <Row
            label={archived ? t('wallet.detail.restore') : t('wallet.detail.archive')}
            tone={archived ? 'primary' : 'danger'}
            onPress={action.busy ? undefined : toggleArchive}
            divider
            testID="wallet-detail-archive"
          />
        </RowList>
      </Section>

      <PickerSheet
        visible={picker === 'currency'}
        title={t('wallet.form.currency')}
        options={(currencies.codes ?? [wallet.currency]).map((c) => ({ value: c, label: c }))}
        selected={currency}
        onSelect={setCurrency}
        onClose={() => setPicker(null)}
        searchable
      />
      <PickerSheet
        visible={picker === 'statement' || picker === 'due'}
        title={picker === 'due' ? t('wallet.form.dueDay') : t('wallet.form.statementDay')}
        options={DAYS.map((d) => ({ value: String(d), label: t('wallet.form.dayValue', { day: d }) }))}
        selected={String((picker === 'due' ? dueDay : statementDay) ?? '')}
        onSelect={(v) => (picker === 'due' ? setDueDay(Number(v)) : setStatementDay(Number(v)))}
        onClose={() => setPicker(null)}
      />
    </>
  );
}

/** Cüzdan ayrıntısı: ad, harcanabilirlik, kart ayarları, arşiv; para birimi kayıt varken kilitli. */
export default function WalletScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const wallets = useWallets();
  return (
    <Screen withHeader testID="wallet-detail-screen">
      <Loadable state={wallets} testID="wallet-detail">
        {() => {
          const wallet = wallets.data?.find((w) => w.id === id);
          return wallet ? <WalletDetail key={wallet.id} wallet={wallet} /> : <Banner tone="bad" message={t('wallet.detail.notFound')} />;
        }}
      </Loadable>
    </Screen>
  );
}

import { sumMinor } from '@tempo/financial-engine';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAccount } from '../../../auth/AuthProvider';
import { Loadable } from '../../../components/finance/Loadable';
import { WalletBadge, WalletIcon } from '../../../components/finance/WalletVisuals';
import { ThemedText } from '../../../components/ThemedText';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { Row, RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { EmptyState } from '../../../components/ui/States';
import { walletClass, type Wallet } from '../../../data/finance';
import { useWallets } from '../../../data/hooks';
import { t } from '../../../i18n';
import { money } from '../../../lib/amount';
import { useStackedLayout } from '../../../theme/textScale';
import { useTheme } from '../../../theme/ThemeProvider';

function WalletRow({ wallet, reporting, divider, onPress }: { wallet: Wallet; reporting: string; divider: boolean; onPress: () => void }) {
  const { color, space, borderWidth } = useTheme();
  // Büyük yazıda bakiye adın altına iner; yan yana kalınca ad ve rozet harf harf bölünüyordu ("Harc/anab/ilir").
  const stacked = useStackedLayout();
  const balance = money(wallet.balance, wallet.currency);
  const limit = wallet.kind === 'credit_card' && wallet.creditLimit !== null ? t('wallets.limit', { x: money(wallet.creditLimit, wallet.currency) }) : null;
  const amount = (
    <ThemedText variant="amount" style={{ color: wallet.balance < 0 ? color.text.danger : color.text.primary }} testID={`wallet-balance-${wallet.name}`}>
      {balance}
    </ThemedText>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[wallet.name, t(`wallet.class.${walletClass(wallet)}`), balance, limit].filter(Boolean).join(', ')}
      onPress={onPress}
      testID={`wallet-row-${wallet.name}`}
      style={({ pressed }) => [
        styles.row,
        { gap: space[4], paddingVertical: space[4], paddingHorizontal: space[5], backgroundColor: pressed ? color.bg.surfaceMuted : 'transparent' },
        divider && { borderTopWidth: borderWidth.hairline, borderTopColor: color.border.divider },
      ]}
    >
      <WalletIcon kind={wallet.kind} />
      <View style={[styles.grow, { gap: space[1] }]} testID={`wallet-main-${wallet.name}`}>
        <ThemedText variant="bodyStrong" numberOfLines={stacked ? 3 : 2}>
          {wallet.name}
        </ThemedText>
        <WalletBadge wallet={wallet} reporting={reporting} />
        {limit ? (
          <ThemedText variant="caption" tone="secondary">
            {limit}
          </ThemedText>
        ) : null}
        {stacked ? amount : null}
      </View>
      {stacked ? null : amount}
    </Pressable>
  );
}

/** Cüzdanlar (önizleme Cüzdanlar): sınıf rozeti, bakiye; para birimine göre ayrı toplamlar, kurla toplanmaz. */
export default function Wallets() {
  const { space } = useTheme();
  const router = useRouter();
  const { profile } = useAccount();
  const wallets = useWallets();
  const [showArchived, setShowArchived] = useState(false);

  return (
    <Screen withHeader testID="wallets-screen">
      <Loadable state={wallets} testID="wallets">
        {() => {
          const list = wallets.data ?? [];
          const active = list.filter((w) => w.archivedAt === null);
          const archived = list.filter((w) => w.archivedAt !== null);
          const currencies = [...new Set(active.map((w) => w.currency))].sort((a, b) =>
            a === profile.currency ? -1 : b === profile.currency ? 1 : a.localeCompare(b),
          );
          return (
            <>
              {active.length === 0 ? (
                <EmptyState icon="wallet" title={t('wallets.empty.title')} body={t('wallets.empty.body')} testID="wallets-empty" />
              ) : (
                <RowList testID="wallets-list">
                  {active.map((w, i) => (
                    <WalletRow key={w.id} wallet={w} reporting={profile.currency} divider={i > 0} onPress={() => router.push(`/wallets/${w.id}`)} />
                  ))}
                </RowList>
              )}
              <Button label={t('wallets.add')} onPress={() => router.push('/wallets/new')} testID="wallets-add" />

              {currencies.length > 0 ? (
                <Section title={t('wallets.totals')} testID="wallets-totals">
                  <RowList>
                    {currencies.map((c, i) => {
                      const of = (cls: ReturnType<typeof walletClass>) =>
                        sumMinor(active.filter((w) => w.currency === c && walletClass(w) === cls).map((w) => w.balance));
                      return (
                        <Row
                          key={c}
                          label={c}
                          value={money(sumMinor(active.filter((w) => w.currency === c).map((w) => w.balance)), c)}
                          detail={t('wallets.totalsDetail', {
                            spendable: money(of('spendable'), c),
                            debt: money(-of('liability'), c),
                            restricted: money(of('restricted'), c),
                          })}
                          divider={i > 0}
                          testID={`wallets-total-${c}`}
                        />
                      );
                    })}
                  </RowList>
                  {currencies.length > 1 ? <Banner tone="info" message={t('wallets.totalsNote')} /> : null}
                </Section>
              ) : null}

              {archived.length > 0 ? (
                <View style={{ gap: space[3] }}>
                  <Button
                    variant="text"
                    label={showArchived ? t('wallets.hideArchived') : t('wallets.showArchived', { n: archived.length })}
                    onPress={() => setShowArchived((v) => !v)}
                    testID="wallets-toggle-archived"
                  />
                  {showArchived ? (
                    <RowList testID="wallets-archived">
                      {archived.map((w, i) => (
                        <WalletRow key={w.id} wallet={w} reporting={profile.currency} divider={i > 0} onPress={() => router.push(`/wallets/${w.id}`)} />
                      ))}
                    </RowList>
                  ) : null}
                </View>
              ) : null}
            </>
          );
        }}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
});

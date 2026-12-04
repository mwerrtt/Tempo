import { View } from 'react-native';

import type { Wallet, WalletKind } from '../../data/finance';
import { walletClass } from '../../data/finance';
import { t } from '../../i18n';
import { useTheme } from '../../theme/ThemeProvider';
import { Icon, type IconName } from '../Icon';
import { Badge, type BadgeTone } from '../ui/Badge';

const KIND_ICON: Record<WalletKind, IconName> = {
  bank: 'wallet',
  cash: 'cash',
  savings: 'goal',
  digital_wallet: 'globe',
  credit_card: 'card',
  other: 'wallet',
};

export function WalletIcon({ kind }: { kind: WalletKind }) {
  const { color, radius } = useTheme();
  return (
    <View style={{ width: 40, height: 40, borderRadius: radius.pill, backgroundColor: color.bg.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={KIND_ICON[kind]} color={color.text.primary} />
    </View>
  );
}

const CLASS_TONE: Record<ReturnType<typeof walletClass>, BadgeTone> = { spendable: 'ok', restricted: 'neutral', liability: 'warn' };

/** Cüzdan sınıfı rozeti: harcanabilir, harcamaya kapalı ya da kart borcu; yabancı para ayrıca. */
export function WalletBadge({ wallet, reporting }: { wallet: Wallet; reporting: string }) {
  if (wallet.currency !== reporting) return <Badge label={t('wallets.foreign', { currency: wallet.currency })} tone="info" />;
  const cls = walletClass(wallet);
  return <Badge label={t(`wallet.class.${cls}`)} tone={CLASS_TONE[cls]} />;
}

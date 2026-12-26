import type { Wallet, WalletKind } from '../../data/finance';
import { walletClass } from '../../data/finance';
import { t } from '../../i18n';
import type { IconName } from '../Icon';
import { Badge, type BadgeTone } from '../ui/Badge';
import { IconTile } from '../ui/IconTile';

const KIND_ICON: Record<WalletKind, IconName> = {
  bank: 'bank',
  cash: 'cash',
  savings: 'safe',
  digital_wallet: 'phone',
  credit_card: 'card',
  other: 'wallet',
};

export function WalletIcon({ kind }: { kind: WalletKind }) {
  return <IconTile icon={KIND_ICON[kind]} />;
}

const CLASS_TONE: Record<ReturnType<typeof walletClass>, BadgeTone> = { spendable: 'ok', restricted: 'neutral', liability: 'warn' };

/** Cüzdan sınıfı rozeti: harcanabilir, harcamaya kapalı ya da kart borcu; yabancı para ayrıca. */
export function WalletBadge({ wallet, reporting }: { wallet: Wallet; reporting: string }) {
  if (wallet.currency !== reporting) return <Badge label={t('wallets.foreign', { currency: wallet.currency })} tone="info" />;
  const cls = walletClass(wallet);
  return <Badge label={t(`wallet.class.${cls}`)} tone={CLASS_TONE[cls]} />;
}

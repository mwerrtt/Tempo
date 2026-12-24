import type { Wallet } from '../../data/finance';
import { money } from '../../lib/amount';
import { RadioRow } from '../ui/Controls';
import { RowList } from '../ui/RowList';
import { Section } from '../ui/Section';

/** Cüzdan seçimi; `none` verilirse "cüzdana işleme" seçeneği ilk sırada çıkar. */
export function WalletChoice({
  title,
  wallets,
  value,
  onChange,
  none,
  testID,
}: {
  title: string;
  wallets: readonly Wallet[];
  value: string | null;
  onChange: (id: string | null) => void;
  none?: { label: string; detail: string };
  testID: string;
}) {
  return (
    <Section title={title}>
      <RowList accessibilityLabel={title} testID={testID}>
        {none ? <RadioRow label={none.label} detail={none.detail} selected={value === null} onSelect={() => onChange(null)} testID={`${testID}-none`} /> : null}
        {wallets.map((w, i) => (
          <RadioRow
            key={w.id}
            label={w.name}
            detail={money(w.balance, w.currency)}
            selected={value === w.id}
            onSelect={() => onChange(w.id)}
            divider={i > 0 || none !== undefined}
            testID={`${testID}-${w.id}`}
          />
        ))}
      </RowList>
    </Section>
  );
}

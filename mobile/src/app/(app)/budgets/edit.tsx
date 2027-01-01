import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useAccount } from '../../../auth/AuthProvider';
import { AmountField } from '../../../components/finance/AmountField';
import { Loadable } from '../../../components/finance/Loadable';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { Chip, ChipGroup } from '../../../components/ui/Chip';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import type { Category } from '../../../data/finance';
import { categoryLabel, combine, useAction, useCategories, useCategoryLimits } from '../../../data/hooks';
import { removeCategoryLimit, saveCategoryLimit, type CategoryLimit } from '../../../data/planning';
import { KEYS, useFinance } from '../../../data/store';
import { t, type MessageKey } from '../../../i18n';
import { amountInputText, parseAmount } from '../../../lib/amount';
import { useTheme } from '../../../theme/ThemeProvider';

const WARN = [7_000, 8_000, 9_000] as const;

function LimitForm({ category, existing, onDone }: { category: Category; existing: CategoryLimit | null; onDone: () => void }) {
  const { space } = useTheme();
  const { client, userId } = useFinance();
  const { profile } = useAccount();
  const action = useAction();
  const same = existing?.currency === profile.currency;
  const [text, setText] = useState(existing && same ? amountInputText(existing.limit, existing.currency) : '');
  const [warn, setWarn] = useState(existing?.warnAtBp ?? 8_000);
  const [error, setError] = useState<MessageKey | null>(null);
  const save = () => {
    const parsed = parseAmount(text, profile.currency);
    if (!parsed.ok) return setError(parsed.key);
    setError(null);
    void action
      .run('save', () => saveCategoryLimit(client, userId, { categoryId: category.id, limit: parsed.value, currency: profile.currency, warnAtBp: warn }), [KEYS.limits])
      .then((ok) => ok && onDone());
  };
  return (
    <View style={{ gap: space[6] }} testID="budget-form">
      <Stack.Screen options={{ title: categoryLabel(category) }} />
      <AmountField label={t('budgets.limit')} value={text} onChangeText={setText} currency={profile.currency} error={error} hint={t('budgets.limitHint')} testID="budget-form-amount" />
      <Section title={t('budgets.warnAt')}>
        <ChipGroup label={t('budgets.warnAt')}>
          {WARN.map((w) => (
            <Chip key={w} label={`%${w / 100}`} selected={warn === w} onPress={() => setWarn(w)} testID={`budget-form-warn-${w}`} />
          ))}
        </ChipGroup>
      </Section>
      {action.error ? <Banner tone="bad" message={t(action.error)} testID="budget-form-error" /> : null}
      <Button label={t('common.save')} onPress={save} loading={action.busy === 'save'} disabled={action.busy !== null} testID="budget-form-save" />
      {existing ? (
        <Button
          variant="text"
          label={t('budgets.remove')}
          onPress={() => void action.run('remove', () => removeCategoryLimit(client, category.id), [KEYS.limits]).then((ok) => ok && onDone())}
          loading={action.busy === 'remove'}
          disabled={action.busy !== null}
          testID="budget-form-remove"
        />
      ) : null}
    </View>
  );
}

export default function BudgetEdit() {
  const router = useRouter();
  const { category: id } = useLocalSearchParams<{ category: string }>();
  const categories = useCategories();
  const limits = useCategoryLimits();
  const state = combine<[Category[], CategoryLimit[]]>([categories, limits]);
  const category = categories.data?.find((c) => c.id === id);
  return (
    <Screen withHeader testID="budget-edit-screen">
      <Loadable state={state} testID="budget-edit">
        {() =>
          category ? (
            <LimitForm category={category} existing={limits.data?.find((l) => l.categoryId === id) ?? null} onDone={() => router.back()} />
          ) : (
            <Banner tone="bad" message={t('categories.notFound')} />
          )
        }
      </Loadable>
    </Screen>
  );
}

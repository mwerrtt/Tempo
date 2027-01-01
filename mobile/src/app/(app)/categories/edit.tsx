import type { SpendingClass } from '@tempo/financial-engine';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Loadable } from '../../../components/finance/Loadable';
import { ThemedText } from '../../../components/ThemedText';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { RadioRow } from '../../../components/ui/Controls';
import { RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { Segmented } from '../../../components/ui/Segmented';
import { TextField } from '../../../components/ui/TextField';
import { createCategory, updateCategory, type Category } from '../../../data/finance';
import { categoryLabel, useAction, useCategories } from '../../../data/hooks';
import { KEYS, LEDGER_KEYS, useFinance } from '../../../data/store';
import { t, type MessageKey } from '../../../i18n';
import { useTheme } from '../../../theme/ThemeProvider';

const CLASSES: readonly SpendingClass[] = ['fixed', 'variable', 'discretionary'];
const NAME_MAX = 40;

function CategoryForm({ existing, onDone }: { existing: Category | null; onDone: () => void }) {
  const { space } = useTheme();
  const { client, userId } = useFinance();
  const action = useAction();
  const system = existing?.systemKey ? categoryLabel({ systemKey: existing.systemKey, name: null }) : null;
  const [name, setName] = useState(existing?.name ?? '');
  const [kind, setKind] = useState<Category['kind']>(existing?.kind ?? 'expense');
  const [spendingClass, setSpendingClass] = useState<SpendingClass>(existing?.spendingClass ?? 'variable');
  const [nameError, setNameError] = useState<MessageKey | null>(null);
  const archived = existing?.archivedAt != null;
  const invalidates = [KEYS.categories, ...LEDGER_KEYS];

  const save = () => {
    const trimmed = name.trim();
    // Sistem kategorisinde ad boş bırakılırsa hazır (çevrilen) ad kullanılır.
    if (trimmed.length > NAME_MAX || (!trimmed && !existing?.systemKey)) return setNameError('categories.nameRequired');
    setNameError(null);
    void action
      .run(
        'save',
        () =>
          existing
            ? updateCategory(client, existing.id, { name: trimmed || null, ...(existing.kind === 'expense' ? { spendingClass } : {}) })
            : createCategory(client, userId, { name: trimmed, kind, spendingClass: kind === 'expense' ? spendingClass : null }),
        invalidates,
      )
      .then((ok) => ok && onDone());
  };

  const toggleArchive = () => {
    if (!existing) return;
    const run = () => void action.run('archive', () => updateCategory(client, existing.id, { archived: !archived }), invalidates).then((ok) => ok && onDone());
    if (archived) return run();
    Alert.alert(t('categories.archiveTitle'), t('categories.archiveBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.archive'), style: 'destructive', onPress: run },
    ]);
  };

  return (
    <View style={{ gap: space[6] }} testID="category-form">
      <Stack.Screen options={{ title: existing ? categoryLabel(existing) : t('categories.new') }} />
      {archived ? <Banner tone="info" message={t('categories.archiveBody')} /> : null}
      <TextField
        label={t('categories.name')}
        value={name}
        onChangeText={setName}
        maxLength={NAME_MAX}
        placeholder={system ?? undefined}
        hint={system ? t('categories.systemName', { name: system }) : undefined}
        error={nameError ? t(nameError) : null}
        testID="category-form-name"
      />
      {system && name ? <Button variant="text" label={t('categories.useSystemName')} onPress={() => setName('')} testID="category-form-system-name" /> : null}

      {existing ? (
        <ThemedText tone="secondary">{`${t('categories.kind')}: ${t(`add.type.${existing.kind}`)}`}</ThemedText>
      ) : (
        <Section title={t('categories.kind')}>
          <Segmented
            label={t('categories.kind')}
            segments={[
              { value: 'expense', label: t('add.type.expense') },
              { value: 'income', label: t('add.type.income') },
            ]}
            value={kind}
            onChange={setKind}
            testID="category-form-kind"
          />
        </Section>
      )}

      {kind === 'expense' ? (
        <Section title={t('categories.class')}>
          <RowList>
            <View accessibilityRole="radiogroup" accessibilityLabel={t('categories.class')}>
              {CLASSES.map((c, i) => (
                <RadioRow
                  key={c}
                  label={t(`category.class.${c}`)}
                  detail={t(`category.class.${c}.detail`)}
                  selected={spendingClass === c}
                  onSelect={() => setSpendingClass(c)}
                  divider={i > 0}
                  testID={`category-form-class-${c}`}
                />
              ))}
            </View>
          </RowList>
        </Section>
      ) : null}

      {action.error ? <Banner tone="bad" message={t(action.error)} testID="category-form-error" /> : null}
      <Button label={t('common.save')} onPress={save} loading={action.busy === 'save'} disabled={action.busy !== null} testID="category-form-save" />
      {existing ? (
        <Button
          variant="text"
          label={archived ? t('categories.restore') : t('categories.archive')}
          onPress={toggleArchive}
          loading={action.busy === 'archive'}
          disabled={action.busy !== null}
          testID="category-form-archive"
        />
      ) : null}
    </View>
  );
}

/** Yeni kategori (parametresiz) ya da düzenleme (`id`). */
export default function CategoryEdit() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const categories = useCategories();
  return (
    <Screen withHeader testID="category-edit-screen">
      <Loadable state={categories} testID="category-edit">
        {() => {
          const existing = id ? (categories.data?.find((c) => c.id === id) ?? null) : null;
          if (id && !existing) return <Banner tone="bad" message={t('categories.notFound')} />;
          return <CategoryForm key={existing?.id ?? 'new'} existing={existing} onDone={() => router.back()} />;
        }}
      </Loadable>
    </Screen>
  );
}

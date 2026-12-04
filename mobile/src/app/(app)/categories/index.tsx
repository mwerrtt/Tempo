import { useRouter } from 'expo-router';

import { Loadable } from '../../../components/finance/Loadable';
import { ThemedText } from '../../../components/ThemedText';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Row, RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import type { Category } from '../../../data/finance';
import { categoryLabel, useCategories } from '../../../data/hooks';
import { t } from '../../../i18n';
import { useTheme } from '../../../theme/ThemeProvider';

function CategoryRows({ list, testID }: { list: Category[]; testID: string }) {
  const router = useRouter();
  return (
    <RowList>
      {list.map((c, i) => (
        <Row
          key={c.id}
          label={categoryLabel(c)}
          detail={c.kind === 'expense' && c.spendingClass ? t(`category.class.${c.spendingClass}`) : undefined}
          end={c.systemKey ? <Badge label={t('categories.system')} /> : undefined}
          divider={i > 0}
          onPress={() => router.push({ pathname: '/categories/edit', params: { id: c.id } })}
          testID={`${testID}-${c.systemKey ?? c.id}`}
        />
      ))}
    </RowList>
  );
}

/** Kategoriler: gider ve gelir; özel kategori eklenir, ad ve sınıf değişir, kategori silinmez arşivlenir. */
export default function Categories() {
  const { space } = useTheme();
  const router = useRouter();
  const categories = useCategories();
  return (
    <Screen withHeader testID="categories-screen">
      <Loadable state={categories} testID="categories">
        {() => {
          const all = categories.data ?? [];
          const active = all.filter((c) => c.archivedAt === null);
          const archived = all.filter((c) => c.archivedAt !== null);
          return (
            <>
              <ThemedText tone="secondary" style={{ paddingHorizontal: space[2] }}>
                {t('categories.note')}
              </ThemedText>
              <Button label={t('categories.add')} onPress={() => router.push('/categories/edit')} testID="categories-add" />
              <Section title={t('categories.expense')}>
                <CategoryRows list={active.filter((c) => c.kind === 'expense')} testID="category" />
              </Section>
              <Section title={t('categories.income')}>
                <CategoryRows list={active.filter((c) => c.kind === 'income')} testID="category" />
              </Section>
              {archived.length > 0 ? (
                <Section title={t('categories.archived')} testID="categories-archived">
                  <CategoryRows list={archived} testID="category-archived" />
                </Section>
              ) : null}
            </>
          );
        }}
      </Loadable>
    </Screen>
  );
}

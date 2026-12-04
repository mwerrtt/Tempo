import { useRouter } from 'expo-router';
import { Tabs } from 'expo-router/tabs';

import { TabBar } from '../../../components/TabBar';
import { t } from '../../../i18n';

/**
 * Alt sekmeler (SCREEN_INVENTORY): Bugün · Analiz · + · Gruplar · Hedefler.
 * + bir sekme değildir; dokununca hızlı ekleme ekranı açılır. Gruplar ve
 * Hedefler'in rotası yok (sonraki fazlar); TabBar'da devre dışı çizilir.
 */
export default function TabsLayout() {
  const router = useRouter();
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: t('tabs.today') }} />
      <Tabs.Screen name="analysis" options={{ title: t('tabs.analysis') }} />
      <Tabs.Screen
        name="quick-add"
        options={{ title: t('tabs.add') }}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            router.push('/add');
          },
        }}
      />
    </Tabs>
  );
}

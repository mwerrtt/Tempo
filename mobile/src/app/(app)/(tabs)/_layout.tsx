import { Tabs } from 'expo-router/tabs';

import { TabBar } from '../../../components/TabBar';
import { t } from '../../../i18n';

/**
 * Alt sekmeler (SCREEN_INVENTORY): Bugün · Analiz · + · Gruplar · Hedefler.
 * Yalnızca Bugün'ün rotası var; diğerleri TabBar'da devre dışı çizilir ve
 * dokunulamaz (Faz 3–5).
 */
export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: t('tabs.today') }} />
    </Tabs>
  );
}

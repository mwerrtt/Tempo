import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t, type MessageKey } from '../i18n';
import { TAB_LABEL_MAX_SCALE } from '../theme/textScale';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { ThemedText } from './ThemedText';

interface Slot {
  /** Sekme rotasının adı; rota yoksa öğe devre dışı çizilir. */
  route: string;
  label: MessageKey;
  icon: IconName;
  fab?: boolean;
}

/**
 * SCREEN_INVENTORY'deki beş öğe: Bugün · Analiz · + · Gruplar · Hedefler.
 * Yalnızca rotası olan öğeler dokunulabilir; diğerleri "henüz yok" diye
 * devre dışı görünür (CLAUDE.md: prototipte olup yapılmamış sekme devre dışı gösterilir).
 */
export const TAB_SLOTS: readonly Slot[] = [
  { route: 'index', label: 'tabs.today', icon: 'today' },
  { route: 'analysis', label: 'tabs.analysis', icon: 'chart' },
  { route: 'quick-add', label: 'tabs.add', icon: 'plus', fab: true },
  { route: 'groups', label: 'tabs.groups', icon: 'group' },
  { route: 'goals', label: 'tabs.goals', icon: 'goal' },
];

/** Yüzen hap biçimli sekme çubuğu (önizleme `.tabbar`). */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { color, space, radius, layout, minTarget } = useTheme();
  const insets = useSafeAreaInsets();
  const { tabBar } = layout;

  return (
    <View
      accessibilityRole="tablist"
      testID="tab-bar"
      style={[
        styles.bar,
        {
          start: tabBar.insetX,
          end: tabBar.insetX,
          bottom: tabBar.insetBottom + insets.bottom - space[4],
          height: tabBar.height,
          borderRadius: radius.pill,
          backgroundColor: color.bg.nav,
          paddingHorizontal: space[2],
        },
      ]}
    >
      {TAB_SLOTS.map((slot) => {
        const index = state.routes.findIndex((r) => r.name === slot.route);
        const route = index >= 0 ? state.routes[index] : undefined;
        const enabled = route !== undefined;
        const selected = enabled && state.index === index;
        const label = t(slot.label);
        const onPress = () => {
          if (!route) return;
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!selected && !event.defaultPrevented) navigateToTab(route.key);
        };

        if (slot.fab) {
          return (
            <Pressable
              key={slot.route}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityHint={enabled ? undefined : t('tabs.unavailable')}
              accessibilityState={{ disabled: !enabled }}
              disabled={!enabled}
              onPress={onPress}
              testID={`tab-${slot.route}`}
              style={[styles.center, { width: tabBar.fabHitSize, height: tabBar.fabHitSize }]}
            >
              <View
                style={[
                  styles.center,
                  {
                    width: tabBar.fabSize,
                    height: tabBar.fabSize,
                    borderRadius: radius.pill,
                    backgroundColor: enabled ? color.bg.accent : color.bg.disabled,
                  },
                ]}
              >
                <Icon name={slot.icon} color={enabled ? color.text.onAccent : color.text.disabled} size={24} />
              </View>
            </Pressable>
          );
        }

        const fg = selected ? color.text.onNav : color.text.onNavMuted;
        return (
          <Pressable
            key={slot.route}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityHint={enabled ? undefined : t('tabs.unavailable')}
            accessibilityState={{ selected, disabled: !enabled }}
            disabled={!enabled}
            onPress={onPress}
            testID={`tab-${slot.route}`}
            style={[
              styles.center,
              styles.tab,
              {
                minWidth: 56,
                minHeight: minTarget.ios + space[3],
                borderRadius: radius.pill,
                paddingHorizontal: space[3],
                gap: space[1],
                backgroundColor: selected ? color.bg.navActive : 'transparent',
                opacity: enabled ? 1 : 0.45,
              },
            ]}
          >
            <Icon name={slot.icon} color={fg} size={20} />
            <ThemedText variant="caption" numberOfLines={1} maxFontSizeMultiplier={TAB_LABEL_MAX_SCALE} style={{ color: fg }} testID={`tab-${slot.route}-label`}>
              {label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  center: { alignItems: 'center', justifyContent: 'center' },
  tab: { flexDirection: 'column' },
});

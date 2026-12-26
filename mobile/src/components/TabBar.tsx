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
  /** Ortadaki ekleme tuşu. */
  plus?: boolean;
}

/**
 * SCREEN_INVENTORY'deki beş öğe: Bugün · Analiz · + · Gruplar · Hedefler.
 * Yalnızca rotası olan öğeler dokunulabilir; diğerleri devre dışı görünür
 * (CLAUDE.md: yapılmamış sekme devre dışı gösterilir).
 */
export const TAB_SLOTS: readonly Slot[] = [
  { route: 'index', label: 'tabs.today', icon: 'today' },
  { route: 'analysis', label: 'tabs.analysis', icon: 'chart' },
  { route: 'quick-add', label: 'tabs.add', icon: 'plus', plus: true },
  { route: 'groups', label: 'tabs.groups', icon: 'group' },
  { route: 'goals', label: 'tabs.goals', icon: 'goal' },
];

/**
 * Alta oturan, içeriği örtmeyen sekme çubuğu. Seçili sekme mürekkep renginde ve
 * üst kenarda kısa bir vuruş çizgisiyle belirtilir; ekleme tuşu ortadadır.
 */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { color, space, radius, layout, borderWidth } = useTheme();
  const insets = useSafeAreaInsets();
  const { tabBar } = layout;

  return (
    <View
      accessibilityRole="tablist"
      testID="tab-bar"
      style={[
        styles.bar,
        {
          height: tabBar.height + insets.bottom,
          paddingBottom: insets.bottom,
          paddingHorizontal: space[3],
          backgroundColor: color.bg.nav,
          borderTopWidth: borderWidth.hairline,
          borderTopColor: color.border.divider,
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

        if (slot.plus) {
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
              style={({ pressed }) => [styles.center, styles.tab, { opacity: pressed ? 0.8 : 1 }]}
            >
              <View
                style={[
                  styles.center,
                  { width: tabBar.plusWidth, height: tabBar.plusHeight, borderRadius: radius.key, backgroundColor: enabled ? color.bg.accent : color.bg.disabled },
                ]}
              >
                <Icon name={slot.icon} color={enabled ? color.text.onAccent : color.text.disabled} size={26} strokeWidth={2.5} />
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
            style={({ pressed }) => [
              styles.center,
              styles.tab,
              { gap: 3, borderRadius: radius.control, backgroundColor: pressed ? color.bg.navActive : 'transparent', opacity: enabled ? 1 : 0.45 },
            ]}
          >
            {selected ? <View style={[styles.beat, { backgroundColor: color.text.onNav }]} /> : null}
            <Icon name={slot.icon} color={fg} size={24} strokeWidth={selected ? 2.4 : 1.8} />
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
  bar: { flexDirection: 'row', alignItems: 'stretch' },
  center: { alignItems: 'center', justifyContent: 'center' },
  tab: { flex: 1 },
  beat: { position: 'absolute', top: -1, width: 28, height: 3, borderBottomStartRadius: 3, borderBottomEndRadius: 3 },
});

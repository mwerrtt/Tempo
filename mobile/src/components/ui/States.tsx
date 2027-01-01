import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { Icon, type IconName } from '../Icon';
import { ThemedText } from '../ThemedText';
import { Card } from './Card';

/** Yükleniyor durumu: gösterge ve ne beklendiğini söyleyen metin. */
export function LoadingView({ label, testID }: { label: string; testID?: string }) {
  const { color, space } = useTheme();
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      style={[styles.center, { backgroundColor: color.bg.canvas, gap: space[4], padding: space[8] }]}
    >
      <ActivityIndicator color={color.text.secondary} size="large" />
      <ThemedText tone="secondary" style={styles.centerText}>
        {label}
      </ThemedText>
    </View>
  );
}

interface EmptyProps {
  icon?: IconName;
  title: string;
  body: string;
  children?: ReactNode;
  testID?: string;
}

/**
 * Boş durum: neden boş olduğunu ve bunun ne zaman değişeceğini dürüstçe söyler.
 * Sahte rakam ya da çalışmayan düğme içermez.
 */
export function EmptyState({ icon = 'info', title, body, children, testID }: EmptyProps) {
  const { color, space, radius } = useTheme();
  return (
    <Card testID={testID}>
      <View style={[styles.tile, { backgroundColor: color.bg.surfaceMuted, borderRadius: radius.control }]}>
        <Icon name={icon} color={color.text.primary} size={24} />
      </View>
      <View style={{ gap: space[2] }}>
        <ThemedText variant="heading" accessibilityRole="header">
          {title}
        </ThemedText>
        <ThemedText tone="secondary">{body}</ThemedText>
      </View>
      {children}
    </Card>
  );
}

/** Tam ekran hata durumu: ne olduğu, ne yapılabileceği ve eylemler (yeniden dene vb.). */
export function ErrorView({ title, body, children, testID }: { title: string; body: string; children?: ReactNode; testID?: string }) {
  const { color, space } = useTheme();
  return (
    <View testID={testID} style={[styles.center, { backgroundColor: color.bg.canvas, padding: space.screenX, gap: space[5] }]}>
      <Icon name="alert" color={color.text.danger} size={32} />
      <View style={{ gap: space[2] }}>
        <ThemedText variant="title" accessibilityRole="header" style={styles.centerText}>
          {title}
        </ThemedText>
        <ThemedText tone="secondary" style={styles.centerText}>
          {body}
        </ThemedText>
      </View>
      <View style={[styles.actions, { gap: space[3] }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tile: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  actions: { alignSelf: 'stretch' },
});

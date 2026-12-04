import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';

/** Başlıklı bölüm: küçük etiket başlık, altında içerik; sağda isteğe bağlı eylem. */
export function Section({ title, action, children, testID }: { title: string; action?: ReactNode; children: ReactNode; testID?: string }) {
  const { space } = useTheme();
  return (
    <View style={{ gap: space[2] }} testID={testID}>
      <View style={[styles.head, { paddingHorizontal: space[2], gap: space[3] }]}>
        <ThemedText variant="label" tone="secondary" accessibilityRole="header" style={styles.grow}>
          {title}
        </ThemedText>
        {action}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 24 },
  grow: { flex: 1 },
});

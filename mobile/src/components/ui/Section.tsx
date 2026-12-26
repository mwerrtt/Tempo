import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';

/** Başlıklı bölüm: dar kalın başlık, altında içerik; sağda isteğe bağlı eylem. */
export function Section({ title, action, children, testID }: { title: string; action?: ReactNode; children: ReactNode; testID?: string }) {
  const { space } = useTheme();
  return (
    <View style={{ gap: space[3] }} testID={testID}>
      <View style={[styles.head, { gap: space[3] }]}>
        <ThemedText variant="heading" accessibilityRole="header" style={styles.grow}>
          {title}
        </ThemedText>
        {action}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 28 },
  grow: { flex: 1 },
});

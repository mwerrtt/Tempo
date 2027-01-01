import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Modal, Platform, StyleSheet, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';

import { useAuth } from '../auth/AuthProvider';
import { TempoMark } from '../components/TempoMark';
import { ThemedText } from '../components/ThemedText';
import { Button } from '../components/ui/Button';
import { t } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { authenticate, LOCK_GRACE_MS, lockPref } from './lock';

/** Açık pencerelerin de (modal, sayfa) üstünü örter. */
function Cover({ children }: { children: ReactNode }) {
  const { color, space } = useTheme();
  const body = <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: color.bg.canvas, padding: space.screenX, gap: space[5] }]}>{children}</View>;
  if (Platform.OS === 'ios') return <FullWindowOverlay>{body}</FullWindowOverlay>;
  return (
    <Modal visible transparent={false} animationType="none" onRequestClose={() => {}}>
      {body}
    </Modal>
  );
}

/**
 * Uygulama kilidi (isteğe bağlı): açılışta ve 30 saniyeden uzun ayrılıktan
 * sonra kimlik ister; uygulama değiştiricide içerik görünmesin diye arka
 * plana geçerken de örtülür. Kilit açılamazsa kullanıcı çıkış yapabilir.
 */
export function LockGate({ userId, children }: { userId: string; children: ReactNode }) {
  const enabled = lockPref.use() === userId;
  const { signOut } = useAuth();
  const [locked, setLocked] = useState(enabled);
  const [covered, setCovered] = useState(false);
  const [failed, setFailed] = useState(false);
  const leftAt = useRef<number | null>(null);
  const prompting = useRef(false);

  const unlock = useCallback(async () => {
    if (prompting.current) return;
    prompting.current = true;
    setFailed(false);
    const ok = await authenticate();
    prompting.current = false;
    if (ok) setLocked(false);
    else setFailed(true);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') leftAt.current = Date.now();
      if (state !== 'active') return setCovered(true);
      setCovered(false);
      const away = leftAt.current === null ? 0 : Date.now() - leftAt.current;
      leftAt.current = null;
      if (away > LOCK_GRACE_MS) {
        setLocked(true);
        setFailed(false);
      }
    });
    return () => sub.remove();
  }, [enabled]);

  const isLocked = enabled && locked;
  useEffect(() => {
    // Soru yalnızca uygulama öndeyken açılır; ekran kilitliyken açılan istem sistemce iptal edilir.
    // Vazgeçilince kendiliğinden yeniden sorulmaz: Face ID penceresi uygulamayı kısa süre arka plana
    // alır, yoksa her vazgeçiş yeni bir istem açardı.
    if (isLocked && !covered && !failed) void Promise.resolve().then(unlock);
  }, [isLocked, covered, failed, unlock]);

  return (
    <>
      <View style={styles.fill} accessibilityElementsHidden={isLocked} importantForAccessibility={isLocked ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {isLocked || (enabled && covered) ? (
        <Cover>
          <TempoMark size={64} />
          {isLocked ? (
            <View style={styles.actions} testID="lock-screen">
              <ThemedText variant="title" accessibilityRole="header" style={styles.text}>
                {t('lock.title')}
              </ThemedText>
              {failed ? (
                <ThemedText tone="secondary" style={styles.text}>
                  {t('lock.failed')}
                </ThemedText>
              ) : null}
              <Button label={t('lock.unlock')} onPress={() => void unlock()} testID="lock-unlock" />
              <Button variant="text" label={t('settings.signOut')} onPress={() => void signOut().catch(() => setFailed(true))} testID="lock-sign-out" />
            </View>
          ) : null}
        </Cover>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  actions: { alignSelf: 'stretch', gap: 16 },
  text: { textAlign: 'center' },
});

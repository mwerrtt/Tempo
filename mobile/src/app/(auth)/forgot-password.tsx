import { useNavigation, useRouter } from 'expo-router';
import { useLayoutEffect, useState } from 'react';
import { View } from 'react-native';

import { toActionError, useAuth } from '../../auth/AuthProvider';
import { validateCode, validateEmail, validatePassword } from '../../auth/validation';
import { ThemedText } from '../../components/ThemedText';
import { Banner } from '../../components/ui/Banner';
import { Button } from '../../components/ui/Button';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { supabaseConfig } from '../../config';
import { t, type MessageKey } from '../../i18n';
import { useTheme } from '../../theme/ThemeProvider';

type Step = 'email' | 'code' | 'password';

/**
 * Parola sıfırlama, e-postayla gelen 6 haneli kodla (ADR-036): derin bağlantı
 * ya da web sayfası gerekmez. Kod doğrulanınca oturum açılır ama kullanıcı yeni
 * parolayı kaydedene kadar bu ekranda kalır (`recoveryPending`).
 */
export default function ForgotPassword() {
  const { space } = useTheme();
  const router = useRouter();
  const { requestPasswordReset, verifyRecoveryCode, updatePassword, cancelRecovery, recoveryPending, status } = useAuth();
  // Kod doğrulanmış ama parola kaydedilmeden uygulama kapanmışsa doğrudan parola adımı (ADR-039).
  const [step, setStep] = useState<Step>(recoveryPending && status === 'signedIn' ? 'password' : 'email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fieldError, setFieldError] = useState<MessageKey | null>(null);
  const [confirmError, setConfirmError] = useState<MessageKey | null>(null);
  const [serverError, setServerError] = useState<MessageKey | null>(null);
  const [notice, setNotice] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState<'send' | 'verify' | 'save' | 'resend' | 'cancel' | null>(null);
  const local = supabaseConfig.ok && supabaseConfig.config.isLocal;
  const navigation = useNavigation();

  // Kod doğrulandıktan sonra geri hareketi kapalı: çıkış yalnızca "Vazgeç" ile (oturum kapanır).
  useLayoutEffect(() => {
    navigation.setOptions({ headerBackVisible: step !== 'password', gestureEnabled: step !== 'password' });
  }, [navigation, step]);

  const attempt = async (kind: NonNullable<typeof busy>, fn: () => Promise<void>) => {
    setServerError(null);
    setNotice(null);
    setBusy(kind);
    try {
      await fn();
    } catch (error) {
      setServerError(toActionError(error).key);
    } finally {
      setBusy(null);
    }
  };

  const send = () => {
    const error = validateEmail(email);
    setFieldError(error);
    if (error) return;
    void attempt('send', async () => {
      await requestPasswordReset(email);
      setStep('code');
    });
  };

  const resend = () =>
    void attempt('resend', async () => {
      await requestPasswordReset(email);
      setNotice('forgot.sent');
    });

  const verify = () => {
    const error = validateCode(code);
    setFieldError(error);
    if (error) return;
    void attempt('verify', async () => {
      await verifyRecoveryCode(email, code);
      setStep('password');
    });
  };

  const save = () => {
    const error = validatePassword(password);
    const mismatch = !error && password !== confirm ? 'validation.passwordMismatch' : null;
    setFieldError(error);
    setConfirmError(mismatch);
    if (error || mismatch) return;
    // Başarıda kök düzen kullanıcıyı uygulamaya (ya da onboarding'e) geçirir.
    void attempt('save', () => updatePassword(password));
  };

  // Yerel oturum silinemezse ekran kalır ve hata gösterilir; yeniden denenebilir.
  const cancel = () =>
    void attempt('cancel', async () => {
      await cancelRecovery();
      if (router.canGoBack()) router.back();
      else router.replace('/welcome');
    });

  return (
    <Screen withHeader testID={`forgot-step-${step}`}>
      <ThemedText variant="title" accessibilityRole="header">
        {t('forgot.title')}
      </ThemedText>
      {serverError ? <Banner tone="bad" message={t(serverError)} testID="forgot-error" /> : null}
      {notice ? <Banner tone="ok" message={t(notice)} /> : null}

      {step === 'email' && (
        <View style={{ gap: space[4] }}>
          <ThemedText tone="secondary">{t('forgot.emailStep')}</ThemedText>
          <TextField
            label={t('auth.email')}
            value={email}
            onChangeText={setEmail}
            error={fieldError ? t(fieldError) : null}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="username"
            returnKeyType="send"
            onSubmitEditing={send}
            testID="forgot-email"
          />
          <Button label={t('forgot.send')} onPress={send} loading={busy === 'send'} testID="forgot-send" />
        </View>
      )}

      {step === 'code' && (
        <View style={{ gap: space[4] }}>
          <ThemedText tone="secondary">{t('forgot.codeStep', { email: email.trim() })}</ThemedText>
          {local ? <Banner tone="info" message={t('forgot.localMail')} /> : null}
          <TextField
            label={t('forgot.code')}
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
            error={fieldError ? t(fieldError) : null}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            maxLength={6}
            returnKeyType="done"
            onSubmitEditing={verify}
            testID="forgot-code"
          />
          <Button label={t('forgot.verify')} onPress={verify} loading={busy === 'verify'} testID="forgot-verify" />
          <Button label={t('forgot.resend')} variant="text" onPress={resend} loading={busy === 'resend'} testID="forgot-resend" />
        </View>
      )}

      {step === 'password' && (
        <View style={{ gap: space[4] }}>
          <ThemedText tone="secondary">{t('forgot.newStep')}</ThemedText>
          <TextField
            label={t('forgot.newPassword')}
            value={password}
            onChangeText={setPassword}
            error={fieldError ? t(fieldError) : null}
            hint={t('signUp.passwordHint')}
            secureTextEntry
            secureToggle
            autoComplete="new-password"
            textContentType="newPassword"
            testID="forgot-new-password"
          />
          <TextField
            label={t('forgot.confirmPassword')}
            value={confirm}
            onChangeText={setConfirm}
            error={confirmError ? t(confirmError) : null}
            secureTextEntry
            secureToggle
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="done"
            onSubmitEditing={save}
            testID="forgot-confirm-password"
          />
          <Button label={t('forgot.save')} onPress={save} loading={busy === 'save'} testID="forgot-save" />
          <Button label={t('forgot.cancel')} variant="text" onPress={cancel} loading={busy === 'cancel'} testID="forgot-cancel" />
        </View>
      )}
    </Screen>
  );
}

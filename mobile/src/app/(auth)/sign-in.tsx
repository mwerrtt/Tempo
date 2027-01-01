import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { View, type TextInputInstance } from 'react-native';

import { toActionError, useAuth } from '../../auth/AuthProvider';
import { validateEmail, validatePassword } from '../../auth/validation';
import { ThemedText } from '../../components/ThemedText';
import { Banner } from '../../components/ui/Banner';
import { Button } from '../../components/ui/Button';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { t, type MessageKey } from '../../i18n';
import { useTheme } from '../../theme/ThemeProvider';

export default function SignIn() {
  const { space } = useTheme();
  const router = useRouter();
  const { signIn } = useAuth();
  const passwordRef = useRef<TextInputInstance>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: MessageKey | null; password?: MessageKey | null }>({});
  const [serverError, setServerError] = useState<MessageKey | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    // Giriş için yalnızca boş olmama denetlenir; parola kuralı kayıtta uygulanır.
    const next = { email: validateEmail(email), password: password ? null : validatePassword(password) };
    setErrors(next);
    setServerError(null);
    if (next.email || next.password) return;
    setSubmitting(true);
    try {
      await signIn(email, password);
      // Başarıda düğme yükleniyor kalır: profil yüklenince kök düzen uygulamaya geçer.
    } catch (error) {
      setServerError(toActionError(error).key);
      setSubmitting(false);
    }
  };

  return (
    <Screen withHeader testID="sign-in-screen">
      <ThemedText variant="title" accessibilityRole="header">
        {t('signIn.title')}
      </ThemedText>
      {serverError ? <Banner tone="bad" message={t(serverError)} testID="sign-in-error" /> : null}
      <View style={{ gap: space[4] }}>
        <TextField
          label={t('auth.email')}
          value={email}
          onChangeText={setEmail}
          error={errors.email ? t(errors.email) : null}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          testID="sign-in-email"
        />
        <TextField
          ref={passwordRef}
          label={t('auth.password')}
          value={password}
          onChangeText={setPassword}
          error={errors.password ? t(errors.password) : null}
          secureTextEntry
          secureToggle
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          testID="sign-in-password"
        />
      </View>
      <View style={{ gap: space[2] }}>
        <Button label={t('signIn.submit')} onPress={submit} loading={submitting} testID="sign-in-submit" />
        <Button label={t('signIn.forgot')} variant="text" onPress={() => router.push('/forgot-password')} testID="sign-in-forgot" />
      </View>
      <Button label={t('signIn.toSignUp')} variant="secondary" onPress={() => router.replace('/sign-up')} testID="sign-in-to-sign-up" />
    </Screen>
  );
}

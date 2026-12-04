import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { View, type TextInputInstance } from 'react-native';

import { toActionError, useAuth } from '../../auth/AuthProvider';
import { validateEmail, validateName, validatePassword } from '../../auth/validation';
import { ThemedText } from '../../components/ThemedText';
import { Banner } from '../../components/ui/Banner';
import { Button } from '../../components/ui/Button';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { t, type MessageKey } from '../../i18n';
import { useTheme } from '../../theme/ThemeProvider';

type Field = 'name' | 'email' | 'password';

export default function SignUp() {
  const { space } = useTheme();
  const router = useRouter();
  const { signUp } = useAuth();
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Partial<Record<Field, MessageKey | null>>>({});
  const [serverError, setServerError] = useState<MessageKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);

  const submit = async () => {
    const next = { name: validateName(name), email: validateEmail(email), password: validatePassword(password) };
    setErrors(next);
    setServerError(null);
    if (next.name || next.email || next.password) return;
    setSubmitting(true);
    try {
      const result = await signUp(name, email, password);
      if (result === 'confirmEmail') {
        setConfirmEmail(email.trim());
        setSubmitting(false);
      }
      // 'signedIn': kök düzen profil yüklenince onboarding'e geçer.
    } catch (error) {
      setServerError(toActionError(error).key);
      setSubmitting(false);
    }
  };

  if (confirmEmail) {
    return (
      <Screen withHeader testID="sign-up-confirm">
        <ThemedText variant="title" accessibilityRole="header">
          {t('signUp.checkEmail.title')}
        </ThemedText>
        <Banner tone="info" message={t('signUp.checkEmail.body', { email: confirmEmail })} />
        <Button label={t('welcome.signIn')} onPress={() => router.replace('/sign-in')} />
      </Screen>
    );
  }

  return (
    <Screen withHeader testID="sign-up-screen">
      <ThemedText variant="title" accessibilityRole="header">
        {t('signUp.title')}
      </ThemedText>
      {serverError ? <Banner tone="bad" message={t(serverError)} testID="sign-up-error" /> : null}
      <View style={{ gap: space[4] }}>
        <TextField
          label={t('auth.name')}
          value={name}
          onChangeText={setName}
          error={errors.name ? t(errors.name) : null}
          hint={t('signUp.nameHint')}
          autoComplete="name"
          textContentType="name"
          maxLength={60}
          returnKeyType="next"
          onSubmitEditing={() => emailRef.current?.focus()}
          testID="sign-up-name"
        />
        <TextField
          ref={emailRef}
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
          testID="sign-up-email"
        />
        <TextField
          ref={passwordRef}
          label={t('auth.password')}
          value={password}
          onChangeText={setPassword}
          error={errors.password ? t(errors.password) : null}
          hint={t('signUp.passwordHint')}
          secureTextEntry
          secureToggle
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={submit}
          testID="sign-up-password"
        />
      </View>
      <ThemedText variant="caption" tone="secondary">
        {t('signUp.privacy')}
      </ThemedText>
      <View style={{ gap: space[2] }}>
        <Button label={t('signUp.submit')} onPress={submit} loading={submitting} testID="sign-up-submit" />
        <Button label={t('signUp.toSignIn')} variant="text" onPress={() => router.replace('/sign-in')} testID="sign-up-to-sign-in" />
      </View>
    </Screen>
  );
}

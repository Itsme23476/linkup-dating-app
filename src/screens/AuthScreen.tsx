import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { signIn, signUp } from '../lib/auth';
import { colors, radius, spacing } from '../theme';

export default function AuthScreen() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const isSignup = mode === 'signup';

  const submit = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Missing info', 'Please enter your email and password.');
      return;
    }
    if (isSignup && !name.trim()) {
      Alert.alert('Missing info', 'Please enter your name.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Weak password', 'Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      if (isSignup) {
        const { needsConfirmation } = await signUp(email, password, name);
        if (needsConfirmation) {
          Alert.alert(
            'Confirm your email',
            'We sent you a confirmation link. Confirm it, then sign in.',
            [{ text: 'OK', onPress: () => setMode('signin') }]
          );
        }
        // if no confirmation needed, the session listener moves us forward automatically
      } else {
        await signIn(email, password);
      }
    } catch (e: any) {
      Alert.alert('Something went wrong', e?.message ?? 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Text style={styles.logo}>Linkup</Text>
        <Text style={styles.tagline}>Meet someone new.</Text>

        <View style={styles.form}>
          {isSignup && (
            <TextInput
              style={styles.input}
              placeholder="First name"
              placeholderTextColor={colors.textMuted}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
            />
          )}
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor={colors.textMuted}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor={colors.textMuted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <Pressable
            style={[styles.btn, busy && { opacity: 0.6 }]}
            onPress={submit}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.btnText}>{isSignup ? 'Create account' : 'Sign in'}</Text>
            )}
          </Pressable>
        </View>

        <Pressable onPress={() => setMode(isSignup ? 'signin' : 'signup')} hitSlop={10}>
          <Text style={styles.switch}>
            {isSignup ? 'Already have an account? ' : "Don't have an account? "}
            <Text style={styles.switchAction}>{isSignup ? 'Sign in' : 'Sign up'}</Text>
          </Text>
        </Pressable>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { flex: 1, justifyContent: 'center', padding: spacing(3) },
  logo: {
    fontSize: 44,
    fontWeight: '800',
    fontStyle: 'italic',
    color: colors.primary,
    textAlign: 'center',
  },
  tagline: { fontSize: 16, color: colors.textMuted, textAlign: 'center', marginTop: spacing(0.5) },
  form: { marginTop: spacing(4) },
  input: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing(2),
    paddingVertical: spacing(1.75),
    fontSize: 16,
    color: colors.text,
    marginBottom: spacing(1.5),
  },
  btn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: spacing(2),
    alignItems: 'center',
    marginTop: spacing(1),
  },
  btnText: { color: colors.white, fontSize: 17, fontWeight: '700' },
  switch: { textAlign: 'center', color: colors.textMuted, marginTop: spacing(3), fontSize: 15 },
  switchAction: { color: colors.primary, fontWeight: '700' },
});

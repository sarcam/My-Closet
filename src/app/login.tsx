import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, theme } from '../components/ui';
import { supabase, supabaseConfigured } from '../lib/supabase';

/** Traduce los errores más comunes de Supabase Auth. */
function friendlyError(message: string): string {
  if (/after \d+ seconds|rate limit/i.test(message))
    return 'Espera un minuto antes de intentarlo de nuevo. Si ya creaste la cuenta, toca «Ya tengo cuenta» y entra.';
  if (/invalid login credentials/i.test(message)) return 'Correo o contraseña incorrectos.';
  if (/email not confirmed/i.test(message)) return 'Confirma tu correo con el enlace que te enviamos y vuelve a intentarlo.';
  if (/already registered|already exists/i.test(message)) return 'Ese correo ya tiene cuenta. Toca «Ya tengo cuenta» y entra.';
  if (/password should be at least/i.test(message)) return 'La contraseña debe tener al menos 6 caracteres.';
  return message;
}

export default function LoginScreen() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string>();

  const submit = async () => {
    setLoading(true);
    setMessage(undefined);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: Platform.OS === 'web' ? { emailRedirectTo: window.location.origin } : undefined,
        });
        if (error) throw error;
        if (!data.session) {
          setMode('signin');
          setMessage('Cuenta creada. Te enviamos un correo para confirmarla; ábrelo y luego entra aquí.');
        }
      }
    } catch (e) {
      const msg = friendlyError((e as Error).message);
      if (Platform.OS === 'web') setMessage(msg);
      else Alert.alert('No se pudo continuar', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.wrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.card}>
        <Text style={styles.logo}>👚</Text>
        <Text style={styles.title}>Mi Clóset</Text>
        <Text style={styles.subtitle}>Tu ropa, tus looks y cómo te quedan, en el celular y en el computador.</Text>

        {!supabaseConfigured && (
          <Text style={styles.error}>
            Falta configurar Supabase (EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY).
          </Text>
        )}

        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="Correo"
          placeholderTextColor={theme.muted}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          style={styles.input}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Contraseña (mínimo 6 caracteres)"
          placeholderTextColor={theme.muted}
          secureTextEntry
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          style={styles.input}
          onSubmitEditing={submit}
        />
        {message && <Text style={styles.message}>{message}</Text>}
        <Button
          title={mode === 'signin' ? 'Entrar' : 'Crear cuenta'}
          onPress={submit}
          loading={loading}
          disabled={!email.trim() || password.length < 6}
        />
        <Button
          title={mode === 'signin' ? '¿No tienes cuenta? Crear una' : 'Ya tengo cuenta'}
          variant="secondary"
          style={{ marginTop: 10 }}
          onPress={() => {
            setMode(mode === 'signin' ? 'signup' : 'signin');
            setMessage(undefined);
          }}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16, backgroundColor: theme.bg },
  card: { width: '100%', maxWidth: 420, gap: 12 },
  logo: { fontSize: 48, textAlign: 'center' },
  title: { fontSize: 30, fontWeight: '800', color: theme.ink, textAlign: 'center' },
  subtitle: { fontSize: 15, color: theme.muted, textAlign: 'center', marginBottom: 12, lineHeight: 21 },
  input: {
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: theme.ink,
  },
  message: { color: theme.accent, lineHeight: 20 },
  error: { color: theme.danger, lineHeight: 20 },
});

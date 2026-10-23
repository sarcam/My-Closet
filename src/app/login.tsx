import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Icon, Note, text, theme } from '../components/ui';
import { friendlyError } from '../lib/authErrors';
import { supabase, supabaseConfigured } from '../lib/supabase';

type Mode = 'signin' | 'signup' | 'reset';

const redirectTo = () => (Platform.OS === 'web' ? window.location.origin : undefined);

export default function LoginScreen() {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();

  const switchMode = (m: Mode) => {
    setMode(m);
    setMessage(undefined);
  };

  const submit = async () => {
    setLoading(true);
    setMessage(undefined);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: redirectTo() ? { emailRedirectTo: redirectTo() } : undefined,
        });
        if (error) throw error;
        if (!data.session) {
          setMode('signin');
          setMessage({ text: 'Cuenta creada. Te enviamos un correo para confirmarla; ábrelo y luego entra aquí.' });
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirectTo() });
        if (error) throw error;
        setMode('signin');
        setMessage({ text: 'Si ese correo tiene cuenta, te llegará un enlace para crear una contraseña nueva.' });
      }
    } catch (e) {
      setMessage({ text: friendlyError((e as Error).message), error: true });
    } finally {
      setLoading(false);
    }
  };

  const valid = !!email.trim() && (mode === 'reset' || password.length >= 6);
  const cta = { signin: 'Entrar', signup: 'Crear cuenta', reset: 'Enviar enlace' }[mode];

  return (
    <KeyboardAvoidingView style={styles.wrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.logo}>
            <Icon name="shirt-outline" size={30} color={theme.highlight} />
          </View>
          <Text style={[text.h1, { textAlign: 'center' }]}>Mi Clóset</Text>
          <Text style={[text.muted, { textAlign: 'center', marginBottom: 12 }]}>
            Tu clóset, tu estilista y tu prueba virtual, en el celular y en el computador.
          </Text>

          {!supabaseConfigured && (
            <Note tone="danger" icon="alert-circle-outline" text="Falta configurar Supabase (EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY)." />
          )}

          {mode === 'reset' && (
            <Text style={text.body}>Escribe tu correo y te enviamos un enlace para crear una contraseña nueva.</Text>
          )}

          <View style={styles.field}>
            <Icon name="mail-outline" size={18} color={theme.faint} />
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Correo"
              placeholderTextColor={theme.faint}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              style={styles.input}
            />
          </View>
          {mode !== 'reset' && (
            <View style={styles.field}>
              <Icon name="lock-closed-outline" size={18} color={theme.faint} />
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Contraseña (mínimo 6 caracteres)"
                placeholderTextColor={theme.faint}
                secureTextEntry
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                style={styles.input}
                onSubmitEditing={valid ? submit : undefined}
              />
            </View>
          )}

          {message && <Note tone={message.error ? 'danger' : 'muted'} icon={message.error ? 'alert-circle-outline' : 'mail-unread-outline'} text={message.text} />}

          <Button title={cta} onPress={submit} loading={loading} disabled={!valid} />

          {mode === 'signin' && (
            <Pressable onPress={() => switchMode('reset')} style={styles.link}>
              <Text style={styles.linkText}>¿Olvidaste tu contraseña?</Text>
            </Pressable>
          )}
          <Button
            title={mode === 'signin' ? 'Crear una cuenta' : 'Ya tengo cuenta'}
            variant="ghost"
            onPress={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  scroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 16 },
  card: { width: '100%', maxWidth: 400, gap: 12 },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.highlightSoft,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 4,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  input: { flex: 1, paddingVertical: 14, fontSize: 16, color: theme.ink },
  link: { alignSelf: 'center', paddingVertical: 4 },
  linkText: { color: theme.muted, fontSize: 14, textDecorationLine: 'underline' },
});

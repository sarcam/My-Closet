import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { friendlyError } from '../lib/authErrors';
import { supabase } from '../lib/supabase';
import { Button, Icon, Note, text, theme } from './ui';

/** Se muestra al abrir el enlace de «¿Olvidaste tu contraseña?»: pide la contraseña nueva. */
export function ResetPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const save = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      onDone();
    } catch (e) {
      setError(friendlyError((e as Error).message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Text style={text.h1}>Nueva contraseña</Text>
        <Text style={text.muted}>Escribe la contraseña que usarás desde ahora para entrar.</Text>
        <View style={styles.field}>
          <Icon name="lock-closed-outline" size={18} color={theme.faint} />
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Mínimo 6 caracteres"
            placeholderTextColor={theme.faint}
            secureTextEntry
            autoComplete="new-password"
            style={styles.input}
          />
        </View>
        {error && <Note tone="danger" icon="alert-circle-outline" text={error} />}
        <Button title="Guardar contraseña" icon="checkmark" onPress={save} loading={loading} disabled={password.length < 6} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16, backgroundColor: theme.bg },
  card: { width: '100%', maxWidth: 400, gap: 12 },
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
});

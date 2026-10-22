import { useState } from 'react';
import { Image, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Section, theme } from '../../components/ui';
import { notify } from '../../lib/dialog';
import { pickImage, uploadImage } from '../../lib/images';
import { useStore } from '../../lib/store';

export default function ProfileScreen() {
  const { profile, setProfilePhoto, session, signOut } = useStore();
  const [saving, setSaving] = useState(false);

  const choose = async (source: 'camera' | 'library') => {
    try {
      const uri = await pickImage(source);
      if (!uri) return;
      setSaving(true);
      await setProfilePhoto(await uploadImage(uri, 'me', 1600));
    } catch (e) {
      notify('Foto', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Section title="Tu foto para la prueba virtual">
        <View style={styles.photo}>
          {profile.photoUri ? (
            <Image source={{ uri: profile.photoUri }} style={StyleSheet.absoluteFill} resizeMode="contain" />
          ) : (
            <Text style={styles.muted}>Aún no has subido tu foto</Text>
          )}
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {Platform.OS !== 'web' && (
            <Button
              title="📷 Cámara"
              variant="secondary"
              style={{ flex: 1 }}
              loading={saving}
              onPress={() => choose('camera')}
            />
          )}
          <Button
            title={Platform.OS === 'web' ? '📷 Subir o tomar foto' : '🖼️ Galería'}
            variant="secondary"
            style={{ flex: 1 }}
            loading={saving}
            onPress={() => choose('library')}
          />
        </View>
        <Text style={[styles.muted, { marginTop: 12 }]}>
          Consejos: cuerpo completo, de frente, buena luz, fondo sencillo, ropa ajustada y brazos ligeramente separados
          del cuerpo. Tu foto se guarda de forma privada en tu cuenta y solo se envía al generador de imágenes cuando
          pides una prueba virtual.
        </Text>
      </Section>

      <Section title="Cuenta">
        <Text style={[styles.muted, { marginBottom: 10 }]}>{session?.user.email}</Text>
        <Button title="Cerrar sesión" variant="secondary" onPress={signOut} />
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: 720, alignSelf: 'center' },
  photo: {
    height: 420,
    borderRadius: 18,
    backgroundColor: theme.accentSoft,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  muted: { color: theme.muted, fontSize: 14, lineHeight: 20 },
});

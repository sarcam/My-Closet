import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StyleEditor } from '../../components/StyleEditor';
import { Button, Card, Icon, Section, text, theme } from '../../components/ui';
import { notify } from '../../lib/dialog';
import { pickImage, uploadImage } from '../../lib/images';
import { useStore } from '../../lib/store';

export default function ProfileScreen() {
  const { profile, setProfilePhoto, setStyle, session, signOut, ready, insights } = useStore();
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

  const personal = insights.personal;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Section title="Tu foto para la prueba virtual">
        <Card style={styles.photoCard}>
          <View style={styles.photo}>
            {profile.photoUri ? (
              <Image source={{ uri: profile.photoUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <Icon name="person-outline" size={40} color={theme.faint} />
            )}
          </View>
          <View style={{ flex: 1, gap: 10 }}>
            <Text style={text.muted}>
              Cuerpo completo, de frente, buena luz, fondo sencillo y brazos un poco separados del cuerpo. Solo se usa cuando
              pides «Probármelo».
            </Text>
            {Platform.OS !== 'web' && (
              <Button title="Cámara" icon="camera-outline" variant="secondary" small loading={saving} onPress={() => choose('camera')} />
            )}
            <Button
              title={profile.photoUri ? 'Cambiar foto' : 'Subir foto'}
              icon={Platform.OS === 'web' ? 'cloud-upload-outline' : 'images-outline'}
              variant="secondary"
              small
              loading={saving}
              onPress={() => choose('library')}
            />
          </View>
        </Card>
      </Section>

      <Section title="Colorimetría y tipo de cuerpo">
        <Card onPress={() => router.push('/analysis/personal')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={styles.iconBadge}>
              <Icon name="color-palette-outline" size={20} color={theme.highlight} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={text.h3}>
                {personal?.colorimetry?.season ?? (personal?.body ? personal.body.label : 'Descubre tu paleta y tu silueta')}
              </Text>
              <Text style={text.small}>
                {personal
                  ? [personal.colorimetry && `Subtono ${personal.colorimetry.undertone}`, personal.body?.label].filter(Boolean).join(' · ')
                  : 'Con unas fotos y tus medidas'}
              </Text>
            </View>
            <Icon name="chevron-forward" size={18} color={theme.faint} />
          </View>
        </Card>
      </Section>

      <Section title="Mi estilo">
        <Card>{ready && <StyleEditor value={profile.style ?? {}} onSave={setStyle} />}</Card>
      </Section>

      <Section title="Cuenta">
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="mail-outline" size={18} color={theme.muted} />
            <Text style={text.body}>{session?.user.email}</Text>
          </View>
          <Button title="Cerrar sesión" icon="log-out-outline" variant="ghost" onPress={signOut} />
        </Card>
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: 720, alignSelf: 'center' },
  photoCard: { flexDirection: 'row', gap: 14 },
  photo: {
    width: 120,
    height: 170,
    borderRadius: 14,
    backgroundColor: theme.accentSoft,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.highlightSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

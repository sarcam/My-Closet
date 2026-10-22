import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { OutfitPieces } from '../../components/OutfitPieces';
import { Button, theme } from '../../components/ui';
import { eventDef } from '../../lib/catalog';
import { confirm, notify } from '../../lib/dialog';
import { useStore } from '../../lib/store';
import { requestTryOn } from '../../lib/tryon';

export default function LookScreen() {
  const { id, tryon } = useLocalSearchParams<{ id: string; tryon?: string }>();
  const { looks, garments, profile, reloadLook, removeLook, markWorn } = useStore();
  const look = looks.find((l) => l.id === id);
  const pieces = look ? look.garmentIds.map((gid) => garments.find((g) => g.id === gid)!).filter(Boolean) : [];

  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string>();
  const autoStarted = useRef(false);

  const runTryOn = useCallback(async () => {
    if (!look) return;
    if (!profile.photoPath) {
      notify('Falta tu foto', 'Sube una foto de cuerpo completo en la pestaña "Mi foto".');
      router.navigate('/profile');
      return;
    }
    setError(undefined);
    setWorking(true);
    try {
      await requestTryOn(look.id);
      await reloadLook(look.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setWorking(false);
    }
  }, [look, profile.photoPath, reloadLook]);

  useEffect(() => {
    if (tryon === '1' && look && !look.tryOnPath && !autoStarted.current) {
      autoStarted.current = true;
      runTryOn();
    }
  }, [tryon, look, runTryOn]);

  if (!look) {
    return (
      <View style={{ padding: 24 }}>
        <Text>Este look ya no existe.</Text>
      </View>
    );
  }

  const ev = eventDef(look.event);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.title}>
        {ev.emoji} {ev.label}
      </Text>

      <View style={styles.preview}>
        {working ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.accent} />
            <Text style={styles.progress}>Vistiéndote con este look…</Text>
            <Text style={styles.small}>Suele tardar entre 30 segundos y 2 minutos. No cierres esta pantalla.</Text>
          </View>
        ) : look.tryOnUri ? (
          <Image source={{ uri: look.tryOnUri }} style={StyleSheet.absoluteFill} resizeMode="contain" />
        ) : profile.photoUri ? (
          <Image
            source={{ uri: profile.photoUri }}
            style={[StyleSheet.absoluteFill, { opacity: 0.35 }]}
            resizeMode="contain"
          />
        ) : (
          <View style={styles.center}>
            <Text style={styles.small}>Sube tu foto para ver cómo te queda.</Text>
          </View>
        )}
      </View>

      {error && <Text style={styles.error}>⚠️ {error}</Text>}

      <Button
        title={look.tryOnPath ? 'Generar de nuevo 🪄' : 'Probármelo 🪄'}
        onPress={runTryOn}
        loading={working}
        style={{ marginVertical: 14 }}
      />
      {look.tryOnUri && Platform.OS === 'web' && (
        <Button
          title="Abrir imagen en tamaño completo"
          variant="secondary"
          style={{ marginBottom: 14 }}
          onPress={() => Linking.openURL(look.tryOnUri!)}
        />
      )}

      <Text style={styles.section}>Prendas</Text>
      <OutfitPieces garments={pieces} />

      <Button
        title="Lo usé hoy ✓"
        variant="secondary"
        style={{ marginTop: 20 }}
        onPress={async () => {
          try {
            await markWorn(look.garmentIds);
            notify('Listo', 'Lo tendré en cuenta para no repetirte las mismas prendas.');
          } catch (e) {
            notify('No se pudo guardar', (e as Error).message);
          }
        }}
      />
      <Button
        title="Eliminar look"
        variant="danger"
        style={{ marginTop: 12 }}
        onPress={async () => {
          if (!(await confirm('Eliminar look', '¿Seguro que quieres eliminar este look?', 'Eliminar'))) return;
          await removeLook(look.id);
          router.back();
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: 720, alignSelf: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: theme.ink, marginBottom: 12 },
  preview: { height: 520, borderRadius: 18, backgroundColor: theme.accentSoft, overflow: 'hidden', marginBottom: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  progress: { fontSize: 16, color: theme.ink, textAlign: 'center' },
  small: { fontSize: 13, color: theme.muted, textAlign: 'center', lineHeight: 18 },
  error: { color: theme.danger, marginBottom: 8, lineHeight: 20 },
  section: { fontSize: 13, fontWeight: '700', color: theme.muted, textTransform: 'uppercase', marginBottom: 10 },
});

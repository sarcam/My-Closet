import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { OutfitPieces } from '../../components/OutfitPieces';
import { Button, Icon, Note, theme } from '../../components/ui';
import { eventDef } from '../../lib/catalog';
import { confirm, notify } from '../../lib/dialog';
import { useStore } from '../../lib/store';
import { requestTryOn } from '../../lib/api';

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
      notify('Falta tu foto', 'Sube una foto de cuerpo completo en la pestaña "Mi perfil".');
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
      <View style={styles.titleRow}>
        <Icon name={ev.icon} size={20} color={theme.muted} />
        <Text style={styles.title}>{ev.label}</Text>
      </View>
      {!!look.note && (
        <View style={{ marginBottom: 14 }}>
          <Note icon="chatbubble-ellipses-outline" text={look.note} />
        </View>
      )}

      <View style={styles.preview}>
        {working ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.muted} />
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

      {error && <Note icon="alert-circle-outline" tone="danger" text={error} />}

      <Button
        title={look.tryOnPath ? 'Generar de nuevo' : 'Probármelo'}
        icon={look.tryOnPath ? 'refresh-outline' : 'body-outline'}
        onPress={runTryOn}
        loading={working}
        style={{ marginVertical: 14 }}
      />
      {look.tryOnUri && Platform.OS === 'web' && (
        <Button
          title="Ver en tamaño completo"
          icon="expand-outline"
          variant="ghost"
          style={{ marginBottom: 14 }}
          onPress={() => Linking.openURL(look.tryOnUri!)}
        />
      )}

      <Text style={styles.section}>Prendas</Text>
      <OutfitPieces garments={pieces} />

      <Button
        title="Lo usé hoy"
        icon="checkmark-circle-outline"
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
        icon="trash-outline"
        variant="danger"
        style={{ marginTop: 12 }}
        onPress={async () => {
          if (!(await confirm('Eliminar look', '¿Seguro que quieres eliminar este look?', 'Eliminar'))) return;
          try {
            await removeLook(look.id);
            router.back();
          } catch (e) {
            notify('No se pudo eliminar', (e as Error).message);
          }
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: 720, alignSelf: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  title: { fontSize: 22, fontWeight: '700', color: theme.ink, letterSpacing: -0.3 },
  preview: { height: 520, borderRadius: 22, backgroundColor: theme.accentSoft, overflow: 'hidden', marginBottom: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  progress: { fontSize: 16, color: theme.ink, textAlign: 'center' },
  small: { fontSize: 13, color: theme.muted, textAlign: 'center', lineHeight: 18 },
  section: { fontSize: 13, fontWeight: '700', color: theme.muted, textTransform: 'uppercase', marginBottom: 10 },
});

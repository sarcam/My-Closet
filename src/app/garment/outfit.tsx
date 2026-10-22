import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Button, theme } from '../../components/ui';
import { analyzePhoto, cutoutGarment, type DetectedItem } from '../../lib/api';
import { CATEGORIES, colorDef } from '../../lib/catalog';
import type { Category } from '../../lib/types';
import { notify } from '../../lib/dialog';
import { deleteImages, pickImage, uploadImage } from '../../lib/images';
import { useStore } from '../../lib/store';

/** Zonas del cuerpo, de arriba a abajo, para mostrar lo detectado en orden. */
const ZONES: { label: string; categories: Category[] }[] = [
  { label: 'Parte superior', categories: ['outerwear', 'top', 'dress'] },
  { label: 'Parte inferior', categories: ['bottom'] },
  { label: 'Medias', categories: ['socks'] },
  { label: 'Calzado', categories: ['shoes'] },
  { label: 'Accesorios', categories: ['accessory'] },
];
const zoneOf = (c: Category) => ZONES.findIndex((z) => z.categories.includes(c));
const byZone = (items: DetectedItem[]) =>
  items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => zoneOf(a.item.category) - zoneOf(b.item.category) || a.i - b.i)
    .map(({ item }) => item);

/**
 * Sube la foto de un outfit completo: la IA detecta cada prenda, eliges cuáles
 * guardar y se crea una ficha (recortada y etiquetada) para cada una.
 */
export default function OutfitImport() {
  const { saveGarment } = useStore();
  const [photoUri, setPhotoUri] = useState<string>();
  const [photoPath, setPhotoPath] = useState<string>();
  const [items, setItems] = useState<DetectedItem[]>([]);
  const [selected, setSelected] = useState<boolean[]>([]);
  const [cut, setCut] = useState(true);
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();

  // Si sales sin agregar nada, la foto del outfit se borra.
  const used = useRef(false);
  const pathRef = useRef<string>(undefined);
  useEffect(
    () => () => {
      if (!used.current && pathRef.current) deleteImages([pathRef.current]);
    },
    [],
  );

  const choose = async (source: 'camera' | 'library') => {
    try {
      const uri = await pickImage(source);
      if (!uri) return;
      if (pathRef.current) deleteImages([pathRef.current]);
      setPhotoUri(uri);
      setItems([]);
      setError(undefined);
      setBusy('Subiendo foto…');
      const path = await uploadImage(uri, 'outfit', 1600);
      pathRef.current = path;
      setPhotoPath(path);
      setBusy('Detectando prendas…');
      const found = byZone(await analyzePhoto(path, 'outfit'));
      setItems(found);
      setSelected(found.map(() => true));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(undefined);
    }
  };

  const count = selected.filter(Boolean).length;

  const addAll = async () => {
    if (!photoPath || !count) return;
    const chosen = items.filter((_, i) => selected[i]);
    setBusy(cut ? `Recortando ${chosen.length} prendas… (puede tardar un par de minutos)` : 'Guardando…');
    const failed: string[] = [];
    let usedOriginal = false;
    await Promise.all(
      chosen.map(async (item) => {
        let imagePath = photoPath;
        let originalPath: string | undefined;
        if (cut) {
          try {
            imagePath = await cutoutGarment(photoPath, item.description);
            originalPath = photoPath;
          } catch {
            imagePath = photoPath;
          }
        }
        try {
          await saveGarment({
            imagePath,
            originalPath,
            name: item.name,
            category: item.category,
            color: item.color,
            styles: item.styles.length ? item.styles : ['casual'],
            seasons: item.seasons,
            warmth: item.warmth,
            favorite: false,
          });
          usedOriginal = true; // la ficha guarda la foto del outfit como imagen u original
        } catch {
          failed.push(item.name);
          if (imagePath !== photoPath) deleteImages([imagePath]);
        }
      }),
    );
    used.current = usedOriginal;
    setBusy(undefined);
    if (failed.length) notify('Algunas prendas no se guardaron', failed.join(', '));
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.intro}>
        Sube una foto tuya con un outfit puesto (o la ropa extendida). Detecto cada prenda, eliges cuáles guardar y creo
        una ficha recortada para cada una.
      </Text>

      <View style={styles.photo}>
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} resizeMode="contain" />
        ) : (
          <Text style={{ color: theme.muted }}>Aún no has elegido una foto</Text>
        )}
        {busy && (
          <View style={styles.busy}>
            <ActivityIndicator color="#fff" />
            <Text style={styles.busyText}>{busy}</Text>
          </View>
        )}
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
        {Platform.OS !== 'web' && (
          <Button title="📷 Cámara" variant="secondary" style={{ flex: 1 }} onPress={() => choose('camera')} disabled={!!busy} />
        )}
        <Button
          title={Platform.OS === 'web' ? '📷 Subir o tomar foto' : '🖼️ Galería'}
          variant="secondary"
          style={{ flex: 1 }}
          onPress={() => choose('library')}
          disabled={!!busy}
        />
      </View>

      {error && <Text style={styles.error}>⚠️ {error}</Text>}

      {items.length > 0 && (
        <>
          <Text style={styles.section}>Encontré {items.length} prendas</Text>
          {items.map((item, i) => (
            <View key={`${item.name}-${i}`}>
              {(i === 0 || zoneOf(items[i - 1].category) !== zoneOf(item.category)) && (
                <Text style={styles.zone}>{ZONES[zoneOf(item.category)]?.label}</Text>
              )}
              <Pressable
                style={[styles.item, !selected[i] && { opacity: 0.45 }]}
                onPress={() => setSelected((s) => s.map((v, j) => (j === i ? !v : v)))}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected[i] }}
              >
                <Text style={styles.check}>{selected[i] ? '☑' : '☐'}</Text>
                <View style={[styles.dot, { backgroundColor: colorDef(item.color).hex }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.itemMeta}>
                    {CATEGORIES.find((c) => c.key === item.category)?.emoji}{' '}
                    {CATEGORIES.find((c) => c.key === item.category)?.label} · {colorDef(item.color).label}
                  </Text>
                </View>
              </Pressable>
            </View>
          ))}

          <View style={styles.cutRow}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, color: theme.ink }}>Recortar cada prenda</Text>
              <Text style={styles.itemMeta}>Recomendado: crea una foto limpia por prenda (usa créditos de OpenAI).</Text>
            </View>
            <Switch value={cut} onValueChange={setCut} />
          </View>

          <Button
            title={`Agregar ${count} ${count === 1 ? 'prenda' : 'prendas'}`}
            onPress={addAll}
            loading={!!busy}
            disabled={!count}
          />
          <Text style={[styles.itemMeta, { marginTop: 10 }]}>
            Después puedes abrir cada prenda para corregir sus datos.
          </Text>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: 720, alignSelf: 'center' },
  intro: { color: theme.muted, fontSize: 14, lineHeight: 20, marginBottom: 12 },
  photo: {
    height: 380,
    borderRadius: 16,
    backgroundColor: theme.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 12,
  },
  busy: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(31,27,22,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 24,
  },
  busyText: { color: '#fff', fontSize: 15, textAlign: 'center' },
  error: { color: theme.danger, marginBottom: 12, lineHeight: 20 },
  section: { fontSize: 13, fontWeight: '700', color: theme.muted, textTransform: 'uppercase', marginBottom: 10 },
  zone: { fontSize: 14, fontWeight: '700', color: theme.ink, marginTop: 8, marginBottom: 6 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  check: { fontSize: 20, color: theme.ink },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: theme.line },
  itemName: { fontSize: 15, fontWeight: '600', color: theme.ink },
  itemMeta: { fontSize: 12, color: theme.muted, marginTop: 2 },
  cutRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 16 },
});

import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Icon, Note, text, theme, Toggle } from '../../components/ui';
import { analyzePhotos, cutoutGarment, type DetectedItem } from '../../lib/api';
import { categoryDef, colorDef } from '../../lib/catalog';
import { notify } from '../../lib/dialog';
import { deleteImages, pickImage, pickImages, uploadImage } from '../../lib/images';
import { useStore } from '../../lib/store';
import type { Category } from '../../lib/types';

/** Máximo de fotos por análisis (lo acepta el servidor). */
const MAX_PHOTOS = 8;
/** Recortes en paralelo: suficiente para ir rápido sin chocar con los límites de OpenAI. */
const CUT_CONCURRENCY = 3;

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

async function mapLimit<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(limit, queue.length) }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await fn(item);
    }),
  );
}

type Photo = { uri: string; path?: string };

/**
 * Sube una o varias fotos (tuyas con outfits, o de ropa extendida): la IA
 * detecta todas las prendas sin repetir, eliges cuáles guardar y se crea una
 * ficha recortada y etiquetada para cada una.
 */
export default function OutfitImport() {
  const { saveGarment } = useStore();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [items, setItems] = useState<DetectedItem[]>([]);
  const [selected, setSelected] = useState<boolean[]>([]);
  const [cut, setCut] = useState(true);
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();

  // Fotos subidas que ninguna prenda guardada usa: se borran al salir.
  const uploaded = useRef(new Set<string>());
  const kept = useRef(new Set<string>());
  useEffect(
    () => () => {
      deleteImages([...uploaded.current].filter((p) => !kept.current.has(p)));
    },
    [],
  );

  const add = async (source: 'camera' | 'library') => {
    try {
      const room = MAX_PHOTOS - photos.length;
      if (room <= 0) return notify('Máximo de fotos', `Puedes analizar hasta ${MAX_PHOTOS} fotos a la vez.`);
      const uris = source === 'camera' ? [await pickImage('camera')].filter((u): u is string => !!u) : await pickImages(room);
      if (!uris.length) return;
      setPhotos((p) => [...p, ...uris.slice(0, room).map((uri) => ({ uri }))]);
      setItems([]);
      setError(undefined);
    } catch (e) {
      notify('Fotos', (e as Error).message);
    }
  };

  const remove = (i: number) => {
    const p = photos[i];
    if (p.path) {
      deleteImages([p.path]);
      uploaded.current.delete(p.path);
    }
    setPhotos((ps) => ps.filter((_, j) => j !== i));
    setItems([]);
  };

  const detect = async () => {
    setError(undefined);
    try {
      const ready: Photo[] = [];
      for (let i = 0; i < photos.length; i++) {
        const p = photos[i];
        if (p.path) {
          ready.push(p);
          continue;
        }
        setBusy(`Subiendo foto ${i + 1} de ${photos.length}…`);
        const path = await uploadImage(p.uri, 'outfit', 1600);
        uploaded.current.add(path);
        ready.push({ ...p, path });
      }
      setPhotos(ready);
      setBusy(photos.length > 1 ? `Detectando prendas en ${photos.length} fotos…` : 'Detectando prendas…');
      const found = byZone(await analyzePhotos(ready.map((p) => p.path!)));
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
    const chosen = items.filter((_, i) => selected[i]);
    if (!chosen.length) return;
    let done = 0;
    const failed: string[] = [];
    setBusy(cut ? `Recortando prendas… 0 de ${chosen.length}` : 'Guardando…');
    await mapLimit(chosen, cut ? CUT_CONCURRENCY : 6, async (item) => {
      const source = photos[item.photo]?.path ?? photos[0].path!;
      let imagePath = source;
      let originalPath: string | undefined;
      if (cut) {
        try {
          imagePath = await cutoutGarment(source, item.description);
          originalPath = source;
        } catch {
          imagePath = source; // si el recorte falla, la ficha usa la foto original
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
        kept.current.add(source);
      } catch {
        failed.push(item.name);
        if (imagePath !== source) deleteImages([imagePath]);
      }
      done++;
      if (cut) setBusy(`Recortando prendas… ${done} de ${chosen.length}`);
    });
    setBusy(undefined);
    if (failed.length) notify('Algunas prendas no se guardaron', failed.join(', '));
    router.back();
  };

  const busyOverlay = busy && (
    <View style={styles.busy}>
      <ActivityIndicator color={theme.ink} />
      <Text style={styles.busyText}>{busy}</Text>
    </View>
  );

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={[text.muted, { marginBottom: 16 }]}>
        Sube hasta {MAX_PHOTOS} fotos: tuyas con outfits (de cuerpo entero) o de ropa extendida. Detecto todas las prendas
        —cada capa, lo de abajo, medias, zapatos y accesorios— sin repetir las que salen en varias fotos.
      </Text>

      <View style={styles.photos}>
        {photos.map((p, i) => (
          <View key={p.uri} style={styles.photo}>
            <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            {!busy && (
              <Pressable style={styles.removePhoto} onPress={() => remove(i)} accessibilityLabel={`Quitar foto ${i + 1}`}>
                <Icon name="close" size={14} color="#fff" />
              </Pressable>
            )}
            <Text style={styles.photoNum}>{i + 1}</Text>
          </View>
        ))}
        {photos.length < MAX_PHOTOS && !busy && (
          <Pressable style={[styles.photo, styles.addPhoto]} onPress={() => add('library')} accessibilityRole="button">
            <Icon name="add" size={26} color={theme.muted} />
            <Text style={text.small}>{photos.length ? 'Más fotos' : 'Elegir fotos'}</Text>
          </Pressable>
        )}
      </View>

      {Platform.OS !== 'web' && photos.length < MAX_PHOTOS && !busy && (
        <Button title="Tomar foto" icon="camera-outline" variant="ghost" onPress={() => add('camera')} style={{ marginBottom: 12 }} />
      )}

      {photos.length > 0 && !items.length && (
        <Button
          title={`Detectar prendas${photos.length > 1 ? ` en ${photos.length} fotos` : ''}`}
          icon="scan-outline"
          onPress={detect}
          loading={!!busy}
        />
      )}

      {busy && <View style={{ marginTop: 16 }}>{busyOverlay}</View>}
      {error && (
        <View style={{ marginTop: 12 }}>
          <Note icon="alert-circle-outline" tone="danger" text={error} />
        </View>
      )}

      {items.length > 0 && !busy && (
        <View style={{ marginTop: 8 }}>
          <Text style={[text.h2, { marginBottom: 4 }]}>Encontré {items.length} prendas</Text>
          <Text style={[text.muted, { marginBottom: 8 }]}>Desmarca las que no quieras guardar.</Text>
          {items.map((item, i) => {
            const cat = categoryDef(item.category);
            const newZone = i === 0 || zoneOf(items[i - 1].category) !== zoneOf(item.category);
            return (
              <View key={`${item.name}-${i}`}>
                {newZone && <Text style={styles.zone}>{ZONES[zoneOf(item.category)]?.label}</Text>}
                <Pressable
                  style={({ pressed }) => [styles.item, !selected[i] && { opacity: 0.45 }, pressed && { opacity: 0.7 }]}
                  onPress={() => setSelected((s) => s.map((v, j) => (j === i ? !v : v)))}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected[i] }}
                >
                  <Icon name={selected[i] ? 'checkbox' : 'square-outline'} size={22} color={selected[i] ? theme.ink : theme.faint} />
                  {photos.length > 1 && <Image source={{ uri: photos[item.photo]?.uri }} style={styles.itemThumb} />}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <View style={styles.itemMeta}>
                      <Text style={text.small}>{cat.label}</Text>
                      <View style={[styles.dot, { backgroundColor: colorDef(item.color).hex }]} />
                      <Text style={text.small}>{colorDef(item.color).label}</Text>
                    </View>
                  </View>
                </Pressable>
              </View>
            );
          })}

          <Card style={styles.cutRow}>
            <View style={{ flex: 1 }}>
              <Text style={text.h3}>Recortar cada prenda</Text>
              <Text style={text.small}>Crea una foto limpia tipo catálogo de cada una (usa créditos de OpenAI).</Text>
            </View>
            <Toggle value={cut} onValueChange={setCut} />
          </Card>

          <Button title={`Agregar ${count} ${count === 1 ? 'prenda' : 'prendas'}`} icon="checkmark" onPress={addAll} disabled={!count} />
          <Text style={[text.small, { marginTop: 10, textAlign: 'center' }]}>
            Después puedes abrir cada prenda para corregir sus datos.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: 720, alignSelf: 'center' },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  photo: { width: 96, height: 128, borderRadius: 14, overflow: 'hidden', backgroundColor: theme.accentSoft },
  addPhoto: { alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.faint },
  removePhoto: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(26,23,20,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoNum: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    backgroundColor: 'rgba(26,23,20,0.6)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, backgroundColor: theme.accentSoft },
  busyText: { flex: 1, color: theme.ink, fontSize: 14 },
  zone: { fontSize: 12, fontWeight: '700', color: theme.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 16, marginBottom: 8 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  itemThumb: { width: 36, height: 48, borderRadius: 8, backgroundColor: theme.accentSoft },
  itemName: { fontSize: 15, fontWeight: '600', color: theme.ink },
  itemMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)', marginLeft: 6 },
  cutRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 16 },
});

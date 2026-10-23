import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Card, Icon, Note, Section, Swatches, text, theme } from '../../components/ui';
import { analyzePersonal } from '../../lib/api';
import { bodyShape, type Measurements } from '../../lib/body';
import { notify } from '../../lib/dialog';
import { deleteImages, pickImage, pickImages, signedUrls, uploadImage } from '../../lib/images';
import { useStore } from '../../lib/store';

const MAX_PHOTOS = 4;

const FIELDS: { key: keyof Measurements; label: string; hint: string; optional?: boolean }[] = [
  { key: 'heightCm', label: 'Estatura', hint: 'Descalzo/a, de pie contra la pared.' },
  { key: 'shouldersCm', label: 'Hombros', hint: 'Contorno a la altura del punto más ancho de los hombros.', optional: true },
  { key: 'bustCm', label: 'Busto / pecho', hint: 'Contorno en la parte más prominente, cinta horizontal.' },
  { key: 'waistCm', label: 'Cintura', hint: 'Contorno en la parte más estrecha del torso, sin apretar.' },
  { key: 'hipsCm', label: 'Cadera', hint: 'Contorno en la parte más ancha de glúteos.' },
];

type Photo = { uri: string; path?: string };

export default function PersonalAnalysisScreen() {
  const { insights, setInsights, profile } = useStore();
  const current = insights.personal;
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(FIELDS.map((f) => [f.key, current?.measurements[f.key]?.toString() ?? ''])),
  );
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();

  // Muestra las fotos del análisis anterior.
  useEffect(() => {
    const paths = current?.photoPaths ?? [];
    if (!paths.length) return;
    signedUrls(paths).then((urls) => setPhotos(paths.map((path) => ({ path, uri: urls.get(path) ?? '' }))));
  }, [current?.photoPaths]);

  // Fotos subidas en esta pantalla que no terminaron en un análisis: se borran al salir.
  const uploaded = useRef(new Set<string>());
  const savedPaths = useRef(new Set<string>(current?.photoPaths ?? []));
  useEffect(
    () => () => {
      deleteImages([...uploaded.current].filter((p) => !savedPaths.current.has(p)));
    },
    [],
  );

  const measurements: Measurements = Object.fromEntries(
    FIELDS.map((f) => [f.key, Number(values[f.key]?.replace(',', '.')) || undefined]),
  );
  const preview = bodyShape(measurements, profile.style?.wear);

  const add = async (source: 'camera' | 'library') => {
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) return;
    try {
      const uris = source === 'camera' ? [await pickImage('camera')].filter((u): u is string => !!u) : await pickImages(room);
      setPhotos((p) => [...p, ...uris.slice(0, room).map((uri) => ({ uri }))]);
    } catch (e) {
      notify('Fotos', (e as Error).message);
    }
  };

  const run = async () => {
    setError(undefined);
    try {
      const ready: Photo[] = [];
      for (let i = 0; i < photos.length; i++) {
        const p = photos[i];
        if (p.path) ready.push(p);
        else {
          setBusy(`Subiendo foto ${i + 1} de ${photos.length}…`);
          const path = await uploadImage(p.uri, 'colorimetry', 1600);
          uploaded.current.add(path);
          ready.push({ ...p, path });
        }
      }
      setPhotos(ready);
      setBusy('Analizando tu colorimetría y tu tipo de cuerpo… (20-60 s)');
      const paths = ready.map((p) => p.path!);
      const result = await analyzePersonal(paths, measurements);
      // Las fotos del análisis anterior que quitaste ya no se necesitan.
      deleteImages([...savedPaths.current].filter((p) => !paths.includes(p)));
      savedPaths.current = new Set(paths);
      setInsights({ personal: result });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(undefined);
    }
  };

  const canRun = photos.length > 0 || !!preview;
  const c = current?.colorimetry;
  const b = current?.body;

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={[text.muted, { marginBottom: 20 }]}>
        Con tus fotos determino tu estación de color (sistema de 12 estaciones), tu subtono y tu contraste. Con tus medidas
        calculo tu tipo de cuerpo y qué siluetas te favorecen. Todo queda privado en tu cuenta.
      </Text>

      <Section title={`Fotos para colorimetría (hasta ${MAX_PHOTOS})`}>
        <View style={styles.photos}>
          {photos.map((p, i) => (
            <View key={p.uri || p.path} style={styles.photo}>
              {!!p.uri && <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
              {!busy && (
                <Pressable
                  style={styles.remove}
                  onPress={() => setPhotos((ps) => ps.filter((_, j) => j !== i))}
                  accessibilityLabel={`Quitar foto ${i + 1}`}
                >
                  <Icon name="close" size={14} color="#fff" />
                </Pressable>
              )}
            </View>
          ))}
          {photos.length < MAX_PHOTOS && !busy && (
            <Pressable style={[styles.photo, styles.addPhoto]} onPress={() => add('library')} accessibilityRole="button">
              <Icon name="add" size={26} color={theme.muted} />
              <Text style={text.small}>Agregar</Text>
            </Pressable>
          )}
        </View>
        {Platform.OS !== 'web' && photos.length < MAX_PHOTOS && !busy && (
          <Button title="Tomar foto" icon="camera-outline" variant="ghost" small onPress={() => add('camera')} style={{ marginBottom: 10 }} />
        )}
        <Note
          icon="sunny-outline"
          text="Para un buen resultado: luz natural de día (junto a una ventana), sin filtros ni maquillaje fuerte, rostro, cuello y cabello visibles. Mejor 2 a 4 fotos: de frente, de perfil y con la cara junto a una prenda blanca."
        />
      </Section>

      <Section title="Medidas (en cm)">
        <Card style={{ gap: 14 }}>
          {FIELDS.map((f) => (
            <View key={f.key} style={styles.field}>
              <View style={{ flex: 1 }}>
                <Text style={text.h3}>
                  {f.label}
                  {f.optional && <Text style={text.small}> · opcional</Text>}
                </Text>
                <Text style={text.small}>{f.hint}</Text>
              </View>
              <TextInput
                value={values[f.key]}
                onChangeText={(v) => setValues((s) => ({ ...s, [f.key]: v.replace(/[^0-9.,]/g, '') }))}
                keyboardType="decimal-pad"
                placeholder="cm"
                placeholderTextColor={theme.faint}
                style={styles.input}
                accessibilityLabel={`${f.label} en centímetros`}
              />
            </View>
          ))}
          {preview && (
            <Note icon="body-outline" text={`Según tus medidas: ${preview.label}. ${preview.description}`} />
          )}
        </Card>
      </Section>

      <Button
        title={current ? 'Actualizar análisis' : 'Analizar'}
        icon="color-palette-outline"
        onPress={run}
        loading={!!busy}
        disabled={!canRun}
      />
      {busy && (
        <View style={styles.busy}>
          <ActivityIndicator size="small" color={theme.muted} />
          <Text style={text.small}>{busy}</Text>
        </View>
      )}
      {error && (
        <View style={{ marginTop: 12 }}>
          <Note icon="alert-circle-outline" tone="danger" text={error} />
        </View>
      )}

      {c && !busy && (
        <View style={{ marginTop: 28 }}>
          <Section title="Tu colorimetría">
            <Card style={{ gap: 14 }}>
              <View>
                <Text style={[text.h1, { fontSize: 24 }]}>{c.season}</Text>
                <Text style={text.muted}>
                  Subtono {c.undertone} · contraste {c.contrast}
                </Text>
              </View>
              <Text style={text.body}>{c.summary}</Text>
              <View>
                <Text style={styles.label}>Tu paleta</Text>
                <Swatches colors={c.palette} />
              </View>
              <View>
                <Text style={styles.label}>Neutros base</Text>
                <Swatches colors={c.neutrals} />
              </View>
              <View>
                <Text style={styles.label}>Evita cerca del rostro</Text>
                <Swatches colors={c.avoid} />
              </View>
              <Note icon="diamond-outline" text={`Metales: ${c.metals}`} />
            </Card>
          </Section>
        </View>
      )}

      {b && !busy && (
        <Section title="Tu tipo de cuerpo">
          <Card style={{ gap: 12 }}>
            <View>
              <Text style={[text.h1, { fontSize: 24 }]}>{b.label}</Text>
              <Text style={text.muted}>{b.description}</Text>
            </View>
            <View style={{ gap: 8 }}>
              <Text style={styles.label}>Te favorece</Text>
              {b.favors.map((f) => (
                <View key={f} style={styles.li}>
                  <Icon name="checkmark" size={15} color={theme.success} />
                  <Text style={[text.body, { flex: 1 }]}>{f}</Text>
                </View>
              ))}
            </View>
            <View style={{ gap: 8 }}>
              <Text style={styles.label}>Úsalo con cuidado</Text>
              {b.avoid.map((f) => (
                <View key={f} style={styles.li}>
                  <Icon name="remove" size={15} color={theme.danger} />
                  <Text style={[text.body, { flex: 1 }]}>{f}</Text>
                </View>
              ))}
            </View>
          </Card>
        </Section>
      )}

      {current && !busy && (
        <Text style={[text.small, { textAlign: 'center' }]}>
          Último análisis: {new Date(current.updatedAt).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })}.
          La colorimetría desde fotos es una aproximación: la luz y la cámara influyen.
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: 720, alignSelf: 'center' },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  photo: { width: 96, height: 128, borderRadius: 14, overflow: 'hidden', backgroundColor: theme.accentSoft },
  addPhoto: { alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.faint },
  remove: {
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
  field: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  input: {
    width: 84,
    backgroundColor: theme.bg,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    fontSize: 16,
    color: theme.ink,
    textAlign: 'right',
  },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  label: { fontSize: 12, fontWeight: '700', color: theme.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 },
  li: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
});

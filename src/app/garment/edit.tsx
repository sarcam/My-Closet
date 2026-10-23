import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Chip, Icon, Note, Row, Section, theme, Toggle } from '../../components/ui';
import { analyzePhoto, cutoutGarment, type DetectedItem } from '../../lib/api';
import { CATEGORIES, COLORS, SEASONS, STYLES, WARMTH } from '../../lib/catalog';
import { confirm, notify } from '../../lib/dialog';
import { deleteImages, pickImage, signedUrls, uploadImage } from '../../lib/images';
import { useStore } from '../../lib/store';
import type { Category, Season, Style, Warmth } from '../../lib/types';

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export default function EditGarment() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { garments, saveGarment, removeGarment, markWorn } = useStore();
  const existing = garments.find((g) => g.id === id);

  const [imageUri, setImageUri] = useState(existing?.imageUri);
  const [imagePath, setImagePath] = useState(existing?.imagePath);
  const [originalPath, setOriginalPath] = useState(existing?.originalPath);
  const [description, setDescription] = useState('');
  const [name, setName] = useState(existing?.name ?? '');
  const [category, setCategory] = useState<Category>(existing?.category ?? 'top');
  const [color, setColor] = useState(existing?.color ?? 'black');
  const [styles_, setStyles] = useState<Style[]>(existing?.styles ?? ['casual']);
  const [seasons, setSeasons] = useState<Season[]>(existing?.seasons ?? []);
  const [warmth, setWarmth] = useState<Warmth>(existing?.warmth ?? 2);
  const [favorite, setFavorite] = useState(existing?.favorite ?? false);
  const [busy, setBusy] = useState<string>();
  const [aiNote, setAiNote] = useState<string>();
  const [saving, setSaving] = useState(false);

  // Fotos subidas en esta pantalla: si sales sin guardar, se borran.
  const uploaded = useRef(new Set<string>());
  const saved = useRef(false);
  useEffect(
    () => () => {
      if (!saved.current) deleteImages([...uploaded.current]);
    },
    [],
  );

  const applyDetection = (item: DetectedItem) => {
    setName(item.name);
    setCategory(item.category);
    setColor(item.color);
    setStyles(item.styles.length ? item.styles : ['casual']);
    setSeasons(item.seasons);
    setWarmth(item.warmth);
    setDescription(item.description);
  };

  const detect = async (path: string) => {
    setBusy('Detectando la prenda…');
    setAiNote(undefined);
    try {
      const [item] = await analyzePhoto(path, 'single');
      applyDetection(item);
      setAiNote('Completé los datos automáticamente. Revísalos antes de guardar.');
    } catch (e) {
      setAiNote(`No pude detectar la prenda automáticamente: ${(e as Error).message}`);
    } finally {
      setBusy(undefined);
    }
  };

  const choosePhoto = async (source: 'camera' | 'library') => {
    try {
      const uri = await pickImage(source);
      if (!uri) return;
      setImageUri(uri);
      setBusy('Subiendo foto…');
      const path = await uploadImage(uri, 'garment');
      uploaded.current.add(path);
      setImagePath(path);
      setOriginalPath(undefined);
      if (!existing) await detect(path);
    } catch (e) {
      notify('Foto', (e as Error).message);
    } finally {
      setBusy(undefined);
    }
  };

  const cutout = async () => {
    const source = originalPath ?? imagePath;
    if (!source) return;
    setBusy('Recortando la prenda… (puede tardar hasta un minuto)');
    try {
      const path = await cutoutGarment(source, description || `${name}, ${category}, color ${color}`);
      uploaded.current.add(path);
      const urls = await signedUrls([path]);
      if (imagePath && imagePath !== source && uploaded.current.has(imagePath)) deleteImages([imagePath]);
      setOriginalPath(source);
      setImagePath(path);
      setImageUri(urls.get(path));
    } catch (e) {
      notify('No se pudo recortar', (e as Error).message);
    } finally {
      setBusy(undefined);
    }
  };

  const useOriginal = async () => {
    if (!originalPath) return;
    const urls = await signedUrls([originalPath]);
    if (imagePath && uploaded.current.has(imagePath)) deleteImages([imagePath]);
    setImagePath(originalPath);
    setOriginalPath(undefined);
    setImageUri(urls.get(originalPath));
  };

  const save = async () => {
    if (!imagePath) return notify('Falta la foto', 'Agrega una foto de la prenda.');
    setSaving(true);
    try {
      await saveGarment(
        {
          imagePath,
          originalPath,
          name: name.trim() || CATEGORIES.find((c) => c.key === category)!.label,
          category,
          color,
          styles: styles_,
          seasons,
          warmth,
          favorite,
        },
        existing?.id,
      );
      saved.current = true;
      deleteImages([...uploaded.current].filter((p) => p !== imagePath && p !== originalPath));
      router.back();
    } catch (e) {
      notify('No se pudo guardar', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!(await confirm('Eliminar prenda', 'También se borrarán los looks que la usan.', 'Eliminar'))) return;
    try {
      await removeGarment(existing!.id);
      router.back();
    } catch (e) {
      notify('No se pudo eliminar', (e as Error).message);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 48, width: '100%', maxWidth: 720, alignSelf: 'center' }}
      keyboardShouldPersistTaps="handled"
    >
      <Pressable onPress={() => choosePhoto('library')} style={styles.photo} disabled={!!busy}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={StyleSheet.absoluteFill} resizeMode="contain" />
        ) : (
          <Text style={{ color: theme.muted }}>Toca para elegir una foto</Text>
        )}
        {busy && (
          <View style={styles.busy}>
            <ActivityIndicator color="#fff" />
            <Text style={styles.busyText}>{busy}</Text>
          </View>
        )}
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
        {Platform.OS !== 'web' && (
          <Button title="Cámara" icon="camera-outline" variant="secondary" style={{ flex: 1 }} onPress={() => choosePhoto('camera')} />
        )}
        <Button
          title={Platform.OS === 'web' ? 'Subir o tomar foto' : 'Galería'}
          icon={Platform.OS === 'web' ? 'camera-outline' : 'images-outline'}
          variant="secondary"
          style={{ flex: 1 }}
          onPress={() => choosePhoto('library')}
          disabled={!!busy}
        />
      </View>
      {imagePath && (
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
          <Button title="Recortar fondo" icon="cut-outline" variant="ghost" small style={{ flex: 1 }} onPress={cutout} disabled={!!busy} />
          {originalPath ? (
            <Button title="Ver original" icon="arrow-undo-outline" variant="ghost" small style={{ flex: 1 }} onPress={useOriginal} disabled={!!busy} />
          ) : (
            <Button title="Detectar con IA" icon="scan-outline" variant="ghost" small style={{ flex: 1 }} onPress={() => detect(imagePath)} disabled={!!busy} />
          )}
        </View>
      )}
      <View style={{ marginBottom: 20 }}>
        <Note
          icon={aiNote ? 'sparkles-outline' : 'information-circle-outline'}
          text={
            aiNote ??
            'Sube la foto y la IA llena los datos sola. «Recortar fondo» crea una foto limpia tipo catálogo, ideal para la prueba virtual; siempre puedes volver a la original.'
          }
        />
      </View>

      <Section title="Nombre">
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Ej: Camisa blanca de lino"
          placeholderTextColor={theme.muted}
          style={styles.input}
        />
      </Section>

      <Section title="Tipo">
        <Row>
          {CATEGORIES.map((c) => (
            <Chip key={c.key} label={c.label} selected={category === c.key} onPress={() => setCategory(c.key)} />
          ))}
        </Row>
      </Section>

      <Section title="Color principal">
        <Row>
          {COLORS.map((c) => (
            <Pressable
              key={c.key}
              onPress={() => setColor(c.key)}
              style={[styles.swatchWrap, color === c.key && { borderColor: theme.ink }]}
              accessibilityLabel={c.label}
            >
              <View style={[styles.swatch, { backgroundColor: c.hex }]} />
              <Text style={styles.swatchLabel}>{c.label}</Text>
            </Pressable>
          ))}
        </Row>
      </Section>

      <Section title="¿Para qué ocasiones?">
        <Row>
          {STYLES.map((s) => (
            <Chip key={s.key} label={s.label} selected={styles_.includes(s.key)} onPress={() => setStyles(toggle(styles_, s.key))} />
          ))}
        </Row>
      </Section>

      <Section title="Temporada (vacío = todo el año)">
        <Row>
          {SEASONS.map((s) => (
            <Chip key={s.key} label={s.label} selected={seasons.includes(s.key)} onPress={() => setSeasons(toggle(seasons, s.key))} />
          ))}
        </Row>
      </Section>

      <Section title="Abrigo">
        <Row>
          {WARMTH.map((w) => (
            <Chip key={w.key} label={w.label} selected={warmth === w.key} onPress={() => setWarmth(w.key)} />
          ))}
        </Row>
      </Section>

      <View style={styles.favRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name={favorite ? 'star' : 'star-outline'} size={18} color={favorite ? theme.highlight : theme.muted} />
          <Text style={{ fontSize: 16, color: theme.ink }}>Favorita</Text>
        </View>
        <Toggle value={favorite} onValueChange={setFavorite} />
      </View>

      <Button title="Guardar" icon="checkmark" onPress={save} loading={saving} disabled={!!busy} />
      {existing && (
        <>
          <Button
            title="Lo usé hoy"
            icon="checkmark-circle-outline"
            variant="secondary"
            style={{ marginTop: 12 }}
            onPress={async () => {
              try {
                await markWorn([existing.id]);
                notify('Listo', 'Quedó registrado en tus estadísticas.');
              } catch (e) {
                notify('No se pudo guardar', (e as Error).message);
              }
            }}
          />
          <Button title="Eliminar prenda" icon="trash-outline" variant="danger" onPress={remove} style={{ marginTop: 12 }} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  photo: {
    height: 320,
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
    backgroundColor: 'rgba(26,23,20,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 24,
  },
  busyText: { color: '#fff', fontSize: 15, textAlign: 'center' },
  input: {
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    color: theme.ink,
  },
  swatchWrap: { alignItems: 'center', padding: 4, borderRadius: 10, borderWidth: 2, borderColor: 'transparent', width: 64 },
  swatch: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: theme.line },
  swatchLabel: { fontSize: 10, color: theme.muted, marginTop: 4, textAlign: 'center' },
  favRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
});

import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Button, Chip, Row, Section, theme } from '../../components/ui';
import { CATEGORIES, COLORS, SEASONS, STYLES, WARMTH } from '../../lib/catalog';
import { confirm, notify } from '../../lib/dialog';
import { pickImage, uploadImage } from '../../lib/images';
import { useStore } from '../../lib/store';
import type { Category, Season, Style, Warmth } from '../../lib/types';

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export default function EditGarment() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { garments, saveGarment, removeGarment } = useStore();
  const existing = garments.find((g) => g.id === id);

  const [imageUri, setImageUri] = useState(existing?.imageUri);
  const [name, setName] = useState(existing?.name ?? '');
  const [category, setCategory] = useState<Category>(existing?.category ?? 'top');
  const [color, setColor] = useState(existing?.color ?? 'black');
  const [styles_, setStyles] = useState<Style[]>(existing?.styles ?? ['casual']);
  const [seasons, setSeasons] = useState<Season[]>(existing?.seasons ?? []);
  const [warmth, setWarmth] = useState<Warmth>(existing?.warmth ?? 2);
  const [favorite, setFavorite] = useState(existing?.favorite ?? false);
  const [saving, setSaving] = useState(false);

  const choosePhoto = async (source: 'camera' | 'library') => {
    try {
      const uri = await pickImage(source);
      if (uri) setImageUri(uri);
    } catch (e) {
      notify('Foto', (e as Error).message);
    }
  };

  const save = async () => {
    if (!imageUri) return notify('Falta la foto', 'Agrega una foto de la prenda.');
    setSaving(true);
    try {
      const imagePath =
        existing && imageUri === existing.imageUri ? existing.imagePath : await uploadImage(imageUri, 'garment');
      await saveGarment(
        {
          imagePath,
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
      <Pressable onPress={() => choosePhoto('library')} style={styles.photo}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={StyleSheet.absoluteFill} resizeMode="contain" />
        ) : (
          <Text style={{ color: theme.muted }}>Toca para elegir una foto</Text>
        )}
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
        {Platform.OS !== 'web' && (
          <Button title="📷 Cámara" variant="secondary" style={{ flex: 1 }} onPress={() => choosePhoto('camera')} />
        )}
        <Button
          title={Platform.OS === 'web' ? '📷 Subir o tomar foto' : '🖼️ Galería'}
          variant="secondary"
          style={{ flex: 1 }}
          onPress={() => choosePhoto('library')}
        />
      </View>
      <Text style={styles.hint}>
        Para la prueba virtual funciona mejor una foto de la prenda sola, de frente, sobre fondo liso o colgada.
      </Text>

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
            <Chip key={c.key} label={`${c.emoji} ${c.label}`} selected={category === c.key} onPress={() => setCategory(c.key)} />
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
        <Text style={{ fontSize: 16, color: theme.ink }}>★ Favorita</Text>
        <Switch value={favorite} onValueChange={setFavorite} />
      </View>

      <Button title="Guardar" onPress={save} loading={saving} />
      {existing && <Button title="Eliminar prenda" variant="danger" onPress={remove} style={{ marginTop: 12 }} />}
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
  hint: { color: theme.muted, fontSize: 13, marginBottom: 20, lineHeight: 18 },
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

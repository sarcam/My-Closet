import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Button, Chip, EmptyState, Icon, theme } from '../../components/ui';
import { CATEGORIES, colorDef } from '../../lib/catalog';
import { useStore } from '../../lib/store';
import type { Category } from '../../lib/types';

const MAX_WIDTH = 1100;

export default function ClosetScreen() {
  const { garments, ready } = useStore();
  const [filter, setFilter] = useState<Category | 'all'>('all');
  const [query, setQuery] = useState('');
  const { width } = useWindowDimensions();
  const inner = Math.min(width, MAX_WIDTH) - 32;
  const cols = inner > 900 ? 6 : inner > 560 ? 4 : 3;
  const cell = (inner - 10 * (cols - 1)) / cols;

  const counts = useMemo(() => {
    const m = new Map<Category, number>();
    for (const g of garments) m.set(g.category, (m.get(g.category) ?? 0) + 1);
    return m;
  }, [garments]);

  const q = query.trim().toLowerCase();
  const shown = garments.filter(
    (g) =>
      (filter === 'all' || g.category === filter) &&
      (!q || g.name.toLowerCase().includes(q) || colorDef(g.color).label.toLowerCase().includes(q)),
  );

  if (ready && garments.length === 0) {
    return (
      <EmptyState
        icon="shirt-outline"
        title="Tu clóset está vacío"
        text="Sube fotos de tus prendas o de tus outfits. Detecto cada prenda, la recorto y la etiqueto por ti."
      >
        <View style={{ gap: 10, marginTop: 12, width: '100%', maxWidth: 320 }}>
          <Button title="Agregar desde fotos" icon="images-outline" onPress={() => router.push('/garment/outfit')} />
          <Button title="Agregar una prenda" icon="add" variant="secondary" onPress={() => router.push('/garment/edit')} />
        </View>
      </EmptyState>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.top}>
        <View style={styles.search}>
          <Icon name="search-outline" size={18} color={theme.faint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar por nombre o color"
            placeholderTextColor={theme.faint}
            style={styles.searchInput}
          />
          {!!query && (
            <Pressable onPress={() => setQuery('')} accessibilityLabel="Borrar búsqueda">
              <Icon name="close-circle" size={18} color={theme.faint} />
            </Pressable>
          )}
        </View>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={styles.filterRow}
      >
        <Chip label={`Todo · ${garments.length}`} selected={filter === 'all'} onPress={() => setFilter('all')} />
        {CATEGORIES.filter((c) => counts.get(c.key)).map((c) => (
          <Chip
            key={c.key}
            label={`${c.label} · ${counts.get(c.key)}`}
            selected={filter === c.key}
            onPress={() => setFilter(c.key)}
          />
        ))}
      </ScrollView>

      <FlatList
        data={shown}
        key={cols}
        numColumns={cols}
        keyExtractor={(g) => g.id}
        contentContainerStyle={styles.grid}
        columnWrapperStyle={{ gap: 10 }}
        ListEmptyComponent={
          ready ? <Text style={styles.noResults}>No hay prendas que coincidan con tu búsqueda.</Text> : undefined
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [{ width: cell }, pressed && { opacity: 0.8 }]}
            onPress={() => router.push({ pathname: '/garment/edit', params: { id: item.id } })}
            accessibilityLabel={item.name}
          >
            <View style={[styles.thumbWrap, { width: cell, height: cell * 1.22 }]}>
              <Image source={{ uri: item.imageUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              {item.favorite && (
                <View style={styles.fav}>
                  <Icon name="star" size={12} color={theme.highlight} />
                </View>
              )}
            </View>
            <View style={styles.meta}>
              <View style={[styles.dot, { backgroundColor: colorDef(item.color).hex }]} />
              <Text numberOfLines={1} style={styles.name}>
                {item.name}
              </Text>
            </View>
          </Pressable>
        )}
      />

      <View style={styles.fab}>
        <Button title="Desde fotos" icon="images-outline" style={{ flex: 1 }} onPress={() => router.push('/garment/outfit')} />
        <Button title="Prenda" icon="add" variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/garment/edit')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingTop: 4, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, paddingVertical: 11, fontSize: 15, color: theme.ink },
  filterRow: { gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  grid: { paddingHorizontal: 16, paddingBottom: 110, gap: 14, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  thumbWrap: { borderRadius: 16, backgroundColor: theme.accentSoft, overflow: 'hidden' },
  fav: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 7 },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)' },
  name: { flex: 1, fontSize: 13, color: theme.ink, fontWeight: '500' },
  noResults: { color: theme.muted, textAlign: 'center', marginTop: 40 },
  fab: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    gap: 10,
    maxWidth: 520,
    alignSelf: 'center',
  },
});

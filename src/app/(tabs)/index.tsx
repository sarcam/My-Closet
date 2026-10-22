import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Button, Chip, theme } from '../../components/ui';
import { CATEGORIES, colorDef } from '../../lib/catalog';
import { useStore } from '../../lib/store';
import type { Category } from '../../lib/types';

export default function ClosetScreen() {
  const { garments, ready } = useStore();
  const [filter, setFilter] = useState<Category | 'all'>('all');
  const { width } = useWindowDimensions();
  const cols = width > 1100 ? 6 : width > 600 ? 4 : 3;
  const cell = (width - 16 * 2 - 10 * (cols - 1)) / cols;

  const shown = filter === 'all' ? garments : garments.filter((g) => g.category === filter);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filters} contentContainerStyle={styles.filterRow}>
        <Chip label={`Todo (${garments.length})`} selected={filter === 'all'} onPress={() => setFilter('all')} />
        {CATEGORIES.map((c) => (
          <Chip
            key={c.key}
            label={`${c.emoji} ${c.label}`}
            selected={filter === c.key}
            onPress={() => setFilter(c.key)}
          />
        ))}
      </ScrollView>

      {ready && garments.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Tu clóset está vacío</Text>
          <Text style={styles.emptyText}>
            Toma fotos de tus prendas o sube una foto de un outfit completo: detecto cada prenda y la etiqueto por ti.
          </Text>
        </View>
      ) : (
        <FlatList
          data={shown}
          key={cols}
          numColumns={cols}
          keyExtractor={(g) => g.id}
          contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 100 }}
          columnWrapperStyle={{ gap: 10 }}
          renderItem={({ item }) => (
            <Pressable
              style={{ width: cell }}
              onPress={() => router.push({ pathname: '/garment/edit', params: { id: item.id } })}
            >
              <Image source={{ uri: item.imageUri }} style={[styles.thumb, { width: cell, height: cell * 1.25 }]} />
              <View style={styles.meta}>
                <View style={[styles.dot, { backgroundColor: colorDef(item.color).hex }]} />
                <Text numberOfLines={1} style={styles.name}>
                  {item.favorite ? '★ ' : ''}
                  {item.name}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}

      <View style={styles.fab}>
        <Button title="+ Prenda" style={{ flex: 1 }} onPress={() => router.push('/garment/edit')} />
        <Button title="📸 Desde outfit" style={{ flex: 1 }} onPress={() => router.push('/garment/outfit')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { flexGrow: 0 },
  filterRow: { gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  thumb: { borderRadius: 12, backgroundColor: theme.accentSoft },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: theme.line },
  name: { flex: 1, fontSize: 13, color: theme.ink },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: theme.ink, marginBottom: 8 },
  emptyText: { fontSize: 15, color: theme.muted, textAlign: 'center', lineHeight: 21 },
  fab: { position: 'absolute', left: 16, right: 16, bottom: 16, flexDirection: 'row', gap: 10 },
});

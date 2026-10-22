import { router } from 'expo-router';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { OutfitPieces } from '../../components/OutfitPieces';
import { theme } from '../../components/ui';
import { eventDef } from '../../lib/catalog';
import { useStore } from '../../lib/store';

export default function LooksScreen() {
  const { looks, garments } = useStore();
  const byId = new Map(garments.map((g) => [g.id, g]));

  if (!looks.length) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>Aún no tienes looks guardados</Text>
        <Text style={styles.emptyText}>Ve a «Combinar», elige el evento y guarda las combinaciones que te gusten.</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={looks}
      keyExtractor={(l) => l.id}
      contentContainerStyle={{ padding: 16, gap: 14, width: '100%', maxWidth: 900, alignSelf: 'center' }}
      renderItem={({ item }) => {
        const ev = eventDef(item.event);
        return (
          <Pressable style={styles.card} onPress={() => router.push({ pathname: '/look/[id]', params: { id: item.id } })}>
            <Text style={styles.title}>
              {ev.emoji} {ev.label} · {new Date(item.createdAt).toLocaleDateString('es')}
            </Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {item.tryOnUri && <Image source={{ uri: item.tryOnUri }} style={styles.tryOn} />}
              <View style={{ flex: 1 }}>
                <OutfitPieces garments={item.garmentIds.map((id) => byId.get(id)!).filter(Boolean)} size={56} />
              </View>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: theme.card, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: theme.line },
  title: { fontWeight: '700', color: theme.ink, marginBottom: 10 },
  tryOn: { width: 96, height: 144, borderRadius: 12, backgroundColor: theme.accentSoft },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: theme.ink, marginBottom: 8, textAlign: 'center' },
  emptyText: { fontSize: 15, color: theme.muted, textAlign: 'center', lineHeight: 21 },
});

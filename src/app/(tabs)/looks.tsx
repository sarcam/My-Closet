import { router } from 'expo-router';
import { FlatList, Image, StyleSheet, Text, View } from 'react-native';
import { OutfitPieces } from '../../components/OutfitPieces';
import { Button, Card, EmptyState, Icon, text, theme } from '../../components/ui';
import { eventDef } from '../../lib/catalog';
import { useStore } from '../../lib/store';

export default function LooksScreen() {
  const { looks, garments, ready } = useStore();
  const byId = new Map(garments.map((g) => [g.id, g]));

  if (ready && !looks.length) {
    return (
      <EmptyState
        icon="albums-outline"
        title="Aún no tienes looks guardados"
        text="Pídele a tu estilista looks para una ocasión y guarda los que te gusten. Aquí podrás probártelos."
      >
        <Button title="Ir a Combinar" icon="sparkles-outline" style={{ marginTop: 12 }} onPress={() => router.navigate('/combine')} />
      </EmptyState>
    );
  }

  return (
    <FlatList
      data={looks}
      keyExtractor={(l) => l.id}
      contentContainerStyle={styles.list}
      renderItem={({ item }) => {
        const ev = eventDef(item.event);
        const title = item.note?.split(':')[0];
        return (
          <Card onPress={() => router.push({ pathname: '/look/[id]', params: { id: item.id } })}>
            <View style={styles.head}>
              <Icon name={ev.icon} size={16} color={theme.muted} />
              <Text style={text.small}>
                {ev.label} · {new Date(item.createdAt).toLocaleDateString('es', { day: 'numeric', month: 'short' })}
              </Text>
              {item.tryOnUri && (
                <View style={styles.tag}>
                  <Icon name="body-outline" size={12} color={theme.highlight} />
                  <Text style={styles.tagText}>Probado</Text>
                </View>
              )}
            </View>
            {!!title && title.length < 60 && <Text style={[text.h3, { marginBottom: 10 }]}>{title}</Text>}
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {item.tryOnUri && <Image source={{ uri: item.tryOnUri }} style={styles.tryOn} />}
              <View style={{ flex: 1 }}>
                <OutfitPieces garments={item.garmentIds.map((id) => byId.get(id)!).filter(Boolean)} size={58} />
              </View>
            </View>
          </Card>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 14, width: '100%', maxWidth: 900, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 'auto',
    backgroundColor: theme.highlightSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  tagText: { fontSize: 11, fontWeight: '600', color: theme.highlight },
  tryOn: { width: 96, height: 144, borderRadius: 14, backgroundColor: theme.accentSoft },
});

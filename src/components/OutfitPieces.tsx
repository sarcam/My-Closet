import { Image, StyleSheet, Text, View } from 'react-native';
import { CATEGORIES } from '../lib/catalog';
import type { Garment } from '../lib/types';
import { theme } from './ui';

/** Miniaturas de las prendas de un look, en orden de arriba a abajo. */
const ORDER: Garment['category'][] = ['outerwear', 'top', 'dress', 'bottom', 'socks', 'shoes', 'accessory'];

export function OutfitPieces({ garments, size = 84 }: { garments: Garment[]; size?: number }) {
  const sorted = [...garments].sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category));
  return (
    <View style={styles.row}>
      {sorted.map((g) => (
        <View key={g.id} style={{ width: size }}>
          <Image source={{ uri: g.imageUri }} style={[styles.img, { width: size, height: size * 1.2 }]} />
          <Text numberOfLines={1} style={styles.caption}>
            {CATEGORIES.find((c) => c.key === g.category)?.emoji} {g.name}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  img: { borderRadius: 10, backgroundColor: theme.accentSoft },
  caption: { fontSize: 11, color: theme.muted, marginTop: 4 },
});

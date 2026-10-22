import { router } from 'expo-router';
import { useMemo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Section, theme } from '../../components/ui';
import { CATEGORIES, colorDef } from '../../lib/catalog';
import { ABANDONED_DAYS, computeStats, type GarmentUsage } from '../../lib/stats';
import { useStore } from '../../lib/store';

const open = (id: string) => router.push({ pathname: '/garment/edit', params: { id } });

function UsageRow({ u, detail }: { u: GarmentUsage; detail: string }) {
  return (
    <Pressable style={styles.row} onPress={() => open(u.garment.id)}>
      <Image source={{ uri: u.garment.imageUri }} style={styles.thumb} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowName} numberOfLines={1}>
          {u.garment.name}
        </Text>
        <Text style={styles.rowDetail}>{detail}</Text>
      </View>
    </Pressable>
  );
}

const daysText = (d?: number) => (d === undefined ? 'nunca' : d === 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`);

export default function StatsScreen() {
  const { garments, wears } = useStore();
  const s = useMemo(() => computeStats(garments, wears), [garments, wears]);

  if (!garments.length) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>Sin estadísticas todavía</Text>
        <Text style={styles.emptyText}>Agrega prendas y marca «Lo usé hoy» para ver qué usas más y qué tienes olvidado.</Text>
      </View>
    );
  }

  const maxCat = Math.max(1, ...s.byCategory.map((c) => c.garments));

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.kpis}>
        <View style={styles.kpi}>
          <Text style={styles.kpiValue}>{s.totalGarments}</Text>
          <Text style={styles.kpiLabel}>prendas</Text>
        </View>
        <View style={styles.kpi}>
          <Text style={styles.kpiValue}>{s.wearsLast30}</Text>
          <Text style={styles.kpiLabel}>usos en 30 días</Text>
        </View>
        <View style={styles.kpi}>
          <Text style={styles.kpiValue}>{s.activeShare}%</Text>
          <Text style={styles.kpiLabel}>del clóset en uso</Text>
        </View>
      </View>
      <Text style={[styles.rowDetail, { marginBottom: 20 }]}>
        «En uso» = prendas que te pusiste en los últimos {ABANDONED_DAYS} días. Registra lo que usas con «Lo usé hoy» en
        un look o en la prenda.
      </Text>

      <Section title="Las que más usas">
        {s.mostWorn.length ? (
          s.mostWorn.map((u) => (
            <UsageRow key={u.garment.id} u={u} detail={`${u.count} ${u.count === 1 ? 'vez' : 'veces'} · última ${daysText(u.daysSince)}`} />
          ))
        ) : (
          <Text style={styles.rowDetail}>Aún no has registrado usos.</Text>
        )}
      </Section>

      <Section title={`Abandonadas (más de ${ABANDONED_DAYS} días sin usar)`}>
        {s.abandoned.length ? (
          s.abandoned.map((u) => <UsageRow key={u.garment.id} u={u} detail={`Última vez ${daysText(u.daysSince)}`} />)
        ) : (
          <Text style={styles.rowDetail}>Ninguna. ¡Bien rotado! 👏</Text>
        )}
      </Section>

      <Section title="Nunca usadas">
        {s.neverWorn.length ? (
          s.neverWorn.map((u) => (
            <UsageRow
              key={u.garment.id}
              u={u}
              detail={`En tu clóset desde hace ${u.ageDays} días`}
            />
          ))
        ) : (
          <Text style={styles.rowDetail}>Todas tus prendas se han usado al menos una vez.</Text>
        )}
      </Section>

      <Section title="Por tipo">
        {s.byCategory.map((c) => {
          const def = CATEGORIES.find((x) => x.key === c.category);
          return (
            <View key={c.category} style={{ marginBottom: 10 }}>
              <Text style={styles.barLabel}>
                {def?.emoji} {def?.label} · {c.garments} {c.garments === 1 ? 'prenda' : 'prendas'} · {c.wears} usos
              </Text>
              <View style={styles.barTrack}>
                <View style={[styles.bar, { width: `${(c.garments / maxCat) * 100}%` }]} />
              </View>
            </View>
          );
        })}
      </Section>

      <Section title="Por color">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {s.byColor.map((c) => (
            <View key={c.color} style={styles.colorChip}>
              <View style={[styles.dot, { backgroundColor: colorDef(c.color).hex }]} />
              <Text style={styles.barLabel}>
                {colorDef(c.color).label} · {c.garments}
              </Text>
            </View>
          ))}
        </View>
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: 900, alignSelf: 'center' },
  kpis: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  kpi: {
    flex: 1,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
  },
  kpiValue: { fontSize: 26, fontWeight: '800', color: theme.ink },
  kpiLabel: { fontSize: 12, color: theme.muted, textAlign: 'center', marginTop: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 14,
    padding: 10,
    marginBottom: 8,
  },
  thumb: { width: 48, height: 58, borderRadius: 8, backgroundColor: theme.accentSoft },
  rowName: { fontSize: 15, fontWeight: '600', color: theme.ink },
  rowDetail: { fontSize: 13, color: theme.muted, marginTop: 2, lineHeight: 18 },
  barLabel: { fontSize: 13, color: theme.ink, marginBottom: 4 },
  barTrack: { height: 10, borderRadius: 5, backgroundColor: theme.accentSoft, overflow: 'hidden' },
  bar: { height: 10, borderRadius: 5, backgroundColor: theme.accent },
  colorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
  },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: theme.line },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: theme.ink, marginBottom: 8, textAlign: 'center' },
  emptyText: { fontSize: 15, color: theme.muted, textAlign: 'center', lineHeight: 21 },
});

import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Badge, Button, Card, EmptyState, Icon, Note, Section, Swatches, text, theme } from '../../components/ui';
import { auditWardrobe, suggestShopping } from '../../lib/api';
import { categoryDef, colorDef } from '../../lib/catalog';
import { confirm, notify } from '../../lib/dialog';
import { ABANDONED_DAYS, computeStats, type GarmentUsage } from '../../lib/stats';
import { useStore } from '../../lib/store';
import type { AuditReason, Garment } from '../../lib/types';

const open = (id: string) => router.push({ pathname: '/garment/edit', params: { id } });

const REASON_LABEL: Record<AuditReason, string> = {
  poco_uso: 'Poco uso',
  colorimetria: 'Colorimetría',
  tipo_cuerpo: 'Tipo de cuerpo',
  repetida: 'Repetida',
  estilo: 'Estilo',
};

const PRIORITY_TONE = { alta: 'highlight', media: 'neutral', baja: 'neutral' } as const;

const daysText = (d?: number) => (d === undefined ? 'nunca' : d === 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`);
const dateText = (iso: string) => new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'long' });

function UsageRow({ u, detail }: { u: GarmentUsage; detail: string }) {
  return (
    <Pressable style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]} onPress={() => open(u.garment.id)}>
      <Image source={{ uri: u.garment.imageUri }} style={styles.thumb} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowName} numberOfLines={1}>
          {u.garment.name}
        </Text>
        <Text style={text.small}>{detail}</Text>
      </View>
      <Icon name="chevron-forward" size={16} color={theme.faint} />
    </Pressable>
  );
}

function Thumbs({ garments }: { garments: Garment[] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
      {garments.map((g) => (
        <Pressable key={g.id} onPress={() => open(g.id)} accessibilityLabel={g.name}>
          <Image source={{ uri: g.imageUri }} style={styles.mini} />
        </Pressable>
      ))}
    </View>
  );
}

export default function AnalysisScreen() {
  const { garments, wears, insights, setInsights, removeGarment } = useStore();
  const s = useMemo(() => computeStats(garments, wears), [garments, wears]);
  const byId = useMemo(() => new Map(garments.map((g) => [g.id, g])), [garments]);
  const [running, setRunning] = useState<'audit' | 'shopping'>();
  const [error, setError] = useState<{ kind: 'audit' | 'shopping'; message: string }>();

  const run = async (kind: 'audit' | 'shopping') => {
    setRunning(kind);
    setError(undefined);
    try {
      if (kind === 'audit') setInsights({ audit: await auditWardrobe() });
      else setInsights({ shopping: await suggestShopping() });
    } catch (e) {
      setError({ kind, message: (e as Error).message });
    } finally {
      setRunning(undefined);
    }
  };

  const discard = async (g: Garment) => {
    if (!(await confirm('Sacar del clóset', `¿Eliminar «${g.name}» de tu clóset? También se borran los looks que la usan.`, 'Eliminar')))
      return;
    try {
      await removeGarment(g.id);
    } catch (e) {
      notify('No se pudo eliminar', (e as Error).message);
    }
  };

  if (!garments.length) {
    return (
      <EmptyState
        icon="analytics-outline"
        title="Sin análisis todavía"
        text="Agrega prendas a tu clóset para ver qué usas más, qué tienes olvidado, qué conviene sacar y qué te falta."
      />
    );
  }

  const personal = insights.personal;
  const audit = insights.audit;
  const auditItems = (audit?.items ?? []).filter((i) => byId.has(i.garmentId));
  const shopping = insights.shopping;
  const maxCat = Math.max(1, ...s.byCategory.map((c) => c.garments));

  return (
    <ScrollView contentContainerStyle={styles.page}>
      {/* Análisis personal */}
      <Card onPress={() => router.push('/analysis/personal')} style={{ marginBottom: 24 }}>
        <View style={styles.cardHead}>
          <Icon name="color-palette-outline" size={20} color={theme.highlight} />
          <Text style={[text.h3, { flex: 1 }]}>Colorimetría y tipo de cuerpo</Text>
          <Icon name="chevron-forward" size={18} color={theme.faint} />
        </View>
        {personal?.colorimetry || personal?.body ? (
          <View style={{ gap: 10, marginTop: 10 }}>
            {personal.colorimetry && (
              <>
                <Text style={text.body}>
                  <Text style={{ fontWeight: '700' }}>{personal.colorimetry.season}</Text> · subtono {personal.colorimetry.undertone} ·
                  contraste {personal.colorimetry.contrast}
                </Text>
                <View style={styles.strip}>
                  {personal.colorimetry.palette.slice(0, 12).map((c) => (
                    <View key={c.hex} style={[styles.stripColor, { backgroundColor: c.hex }]} />
                  ))}
                </View>
              </>
            )}
            {personal.body && (
              <Text style={text.body}>
                Cuerpo: <Text style={{ fontWeight: '700' }}>{personal.body.label}</Text>
              </Text>
            )}
          </View>
        ) : (
          <Text style={[text.muted, { marginTop: 8 }]}>
            Sube unas fotos y tus medidas para descubrir tu paleta de colores y qué siluetas te favorecen. El estilista,
            la auditoría y las compras lo tendrán en cuenta.
          </Text>
        )}
      </Card>

      {/* Uso */}
      <Section title="Uso del clóset">
        <View style={styles.kpis}>
          <Card style={styles.kpi}>
            <Text style={styles.kpiValue}>{s.totalGarments}</Text>
            <Text style={styles.kpiLabel}>prendas</Text>
          </Card>
          <Card style={styles.kpi}>
            <Text style={styles.kpiValue}>{s.wearsLast30}</Text>
            <Text style={styles.kpiLabel}>usos en 30 días</Text>
          </Card>
          <Card style={styles.kpi}>
            <Text style={styles.kpiValue}>{s.activeShare}%</Text>
            <Text style={styles.kpiLabel}>en uso</Text>
          </Card>
        </View>
        <Text style={[text.small, { marginTop: 8 }]}>
          «En uso» = prendas que te pusiste en los últimos {ABANDONED_DAYS} días. Registra lo que usas con «Lo usé hoy».
        </Text>
      </Section>

      <Section title="Las que más usas">
        {s.mostWorn.length ? (
          s.mostWorn.map((u) => (
            <UsageRow key={u.garment.id} u={u} detail={`${u.count} ${u.count === 1 ? 'vez' : 'veces'} · última ${daysText(u.daysSince)}`} />
          ))
        ) : (
          <Text style={text.muted}>Aún no has registrado usos.</Text>
        )}
      </Section>

      {(s.abandoned.length > 0 || s.neverWorn.length > 0) && (
        <Section title="Olvidadas">
          {s.abandoned.map((u) => (
            <UsageRow key={u.garment.id} u={u} detail={`Última vez ${daysText(u.daysSince)}`} />
          ))}
          {s.neverWorn.map((u) => (
            <UsageRow key={u.garment.id} u={u} detail={`Nunca usada · en tu clóset hace ${u.ageDays} días`} />
          ))}
        </Section>
      )}

      {/* Auditoría */}
      <Section title="Depuración del clóset">
        <Card>
          <Text style={text.muted}>
            Reviso cada prenda con su foto y su historial y te digo cuáles conviene sacar o revisar: por poco uso, porque no
            favorecen tu colorimetría o tu tipo de cuerpo, porque están repetidas o no van con tu estilo.
          </Text>
          {!personal && (
            <View style={{ marginTop: 10 }}>
              <Note text="Haz primero tu análisis de colorimetría y cuerpo para una depuración más precisa." />
            </View>
          )}
          <Button
            title={audit ? 'Volver a analizar' : 'Analizar mi clóset'}
            icon="search-outline"
            variant={audit ? 'secondary' : 'primary'}
            style={{ marginTop: 14 }}
            onPress={() => run('audit')}
            loading={running === 'audit'}
            disabled={!!running}
          />
          {running === 'audit' && <Loading text="Revisando prenda por prenda… (30-60 s)" />}
          {error?.kind === 'audit' && <Note icon="alert-circle-outline" tone="danger" text={error.message} />}
        </Card>

        {audit && running !== 'audit' && (
          <View style={{ marginTop: 14, gap: 12 }}>
            <Text style={text.small}>Análisis del {dateText(audit.createdAt)}</Text>
            {!!audit.summary && <Text style={text.body}>{audit.summary}</Text>}
            {auditItems.length === 0 ? (
              <Note icon="checkmark-circle-outline" text="Nada que sacar: tu clóset está bien depurado." />
            ) : (
              auditItems.map((i) => {
                const g = byId.get(i.garmentId)!;
                return (
                  <Card key={i.garmentId}>
                    <View style={{ flexDirection: 'row', gap: 12 }}>
                      <Pressable onPress={() => open(g.id)}>
                        <Image source={{ uri: g.imageUri }} style={styles.auditThumb} />
                      </Pressable>
                      <View style={{ flex: 1, gap: 6 }}>
                        <Text style={text.h3}>{g.name}</Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          <Badge label={i.verdict === 'sacar' ? 'Sacar' : 'Revisar'} tone={i.verdict === 'sacar' ? 'danger' : 'warning'} />
                          {i.reasons.map((r) => (
                            <Badge key={r} label={REASON_LABEL[r]} />
                          ))}
                        </View>
                        <Text style={text.muted}>{i.explanation}</Text>
                      </View>
                    </View>
                    {i.verdict === 'sacar' && (
                      <Button
                        title="Sacar del clóset"
                        icon="trash-outline"
                        variant="danger"
                        small
                        style={{ marginTop: 12 }}
                        onPress={() => discard(g)}
                      />
                    )}
                  </Card>
                );
              })
            )}
          </View>
        )}
      </Section>

      {/* Compras */}
      <Section title="Compras sugeridas">
        <Card>
          <Text style={text.muted}>
            Prendas nuevas que favorecen tu cuerpo y tu colorimetría, llenan los huecos de tu clóset y combinan con lo que
            ya tienes.
          </Text>
          <Button
            title={shopping ? 'Actualizar sugerencias' : 'Sugerir compras'}
            icon="bag-add-outline"
            variant={shopping ? 'secondary' : 'primary'}
            style={{ marginTop: 14 }}
            onPress={() => run('shopping')}
            loading={running === 'shopping'}
            disabled={!!running}
          />
          {running === 'shopping' && <Loading text="Buscando qué le falta a tu clóset… (20-40 s)" />}
          {error?.kind === 'shopping' && <Note icon="alert-circle-outline" tone="danger" text={error.message} />}
        </Card>

        {shopping && running !== 'shopping' && (
          <View style={{ marginTop: 14, gap: 12 }}>
            <Text style={text.small}>Sugerencias del {dateText(shopping.createdAt)}</Text>
            {!!shopping.summary && <Text style={text.body}>{shopping.summary}</Text>}
            {shopping.items.map((item) => {
              const cat = categoryDef(item.category);
              const pairs = item.pairsWith.map((id) => byId.get(id)).filter((g): g is Garment => !!g);
              return (
                <Card key={item.name}>
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <View style={[styles.shopColor, { backgroundColor: item.hex }]}>
                      <Icon name="bag-handle-outline" size={22} color="rgba(255,255,255,0.85)" />
                    </View>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={text.h3}>{item.name}</Text>
                      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <Badge label={`Prioridad ${item.priority}`} tone={PRIORITY_TONE[item.priority]} />
                        <Text style={text.small}>
                          {cat.label}
                          {item.colorName ? ` · ${item.colorName}` : ''}
                        </Text>
                      </View>
                      <Text style={text.muted}>{item.why}</Text>
                    </View>
                  </View>
                  {pairs.length > 0 && (
                    <View style={{ marginTop: 12, gap: 6 }}>
                      <Text style={text.small}>Combina con</Text>
                      <Thumbs garments={pairs} />
                    </View>
                  )}
                </Card>
              );
            })}
          </View>
        )}
      </Section>

      {/* Distribución */}
      <Section title="Por tipo">
        {s.byCategory.map((c) => {
          const def = categoryDef(c.category);
          return (
            <View key={c.category} style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 5 }}>
                <Text style={[text.small, { color: theme.ink }]}>
                  {def.label} · {c.garments} {c.garments === 1 ? 'prenda' : 'prendas'} · {c.wears} usos
                </Text>
              </View>
              <View style={styles.barTrack}>
                <View style={[styles.bar, { width: `${(c.garments / maxCat) * 100}%` }]} />
              </View>
            </View>
          );
        })}
      </Section>

      <Section title="Por color">
        <Swatches colors={s.byColor.map((c) => ({ name: `${colorDef(c.color).label} · ${c.garments}`, hex: colorDef(c.color).hex }))} size={26} />
      </Section>
    </ScrollView>
  );
}

function Loading({ text: label }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
      <ActivityIndicator size="small" color={theme.muted} />
      <Text style={text.small}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: 900, alignSelf: 'center' },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  strip: { flexDirection: 'row', height: 22, borderRadius: 8, overflow: 'hidden' },
  stripColor: { flex: 1 },
  kpis: { flexDirection: 'row', gap: 10 },
  kpi: { flex: 1, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 8 },
  kpiValue: { fontSize: 26, fontWeight: '800', color: theme.ink, letterSpacing: -0.5 },
  kpiLabel: { fontSize: 12, color: theme.muted, textAlign: 'center', marginTop: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 16,
    padding: 10,
    marginBottom: 8,
  },
  thumb: { width: 46, height: 56, borderRadius: 10, backgroundColor: theme.accentSoft },
  rowName: { fontSize: 15, fontWeight: '600', color: theme.ink },
  mini: { width: 44, height: 54, borderRadius: 8, backgroundColor: theme.accentSoft },
  auditThumb: { width: 72, height: 88, borderRadius: 12, backgroundColor: theme.accentSoft },
  shopColor: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: theme.accentSoft, overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4, backgroundColor: theme.ink },
});

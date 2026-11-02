import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { askStylist, type StylistLook, type StylistResult } from '../lib/api';
import type { Garment } from '../lib/types';
import { OutfitPieces } from './OutfitPieces';
import { Button, Card, Icon, Note, text, theme } from './ui';

type Props = {
  garments: Map<string, Garment>;
  /** Contexto que ya eligió la persona en la pantalla (evento, día, clima, temporada). */
  context: Omit<Parameters<typeof askStylist>[0], 'occasion'>;
  eventLabel: string;
  isSaved: (look: StylistLook) => boolean;
  onSave: (look: StylistLook, tryOn: boolean) => void;
};

/** Tarjeta del estilista con IA: describes la ocasión y propone 3 looks con tu ropa. */
export function StylistPanel({ garments, context, eventLabel, isSaved, onSave }: Props) {
  const [occasion, setOccasion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<StylistResult>();

  const ask = async () => {
    setLoading(true);
    setError(undefined);
    try {
      // Si describes la ocasión, manda tu texto; si no, el tipo de evento elegido en la pantalla.
      const t = occasion.trim();
      setResult(await askStylist(t ? { ...context, event: undefined, occasion: t } : { ...context, occasion: eventLabel }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View>
      <View style={styles.panel}>
        <View style={styles.head}>
          <View style={styles.badge}>
            <Icon name="sparkles" size={16} color={theme.highlight} />
          </View>
          <Text style={text.h2}>Tu estilista</Text>
        </View>
        <Text style={text.muted}>
          Cuéntame a dónde vas y te propongo 3 looks con tu ropa, según el clima del día, tu estilo, tu colorimetría y tu
          tipo de cuerpo.
        </Text>
        <TextInput
          value={occasion}
          onChangeText={setOccasion}
          placeholder={`Ej: cena de cumpleaños en un restaurante bonito (o vacío: ${eventLabel})`}
          placeholderTextColor={theme.faint}
          multiline
          style={styles.input}
        />
        <Button title={result ? 'Pedir otros looks' : 'Pedir looks'} icon="sparkles-outline" onPress={ask} loading={loading} />
        {loading && (
          <View style={styles.loading}>
            <ActivityIndicator color={theme.muted} size="small" />
            <Text style={text.small}>Revisando tu clóset y armando combinaciones… (20-40 s)</Text>
          </View>
        )}
        {error && <Note icon="alert-circle-outline" tone="danger" text={error} />}
      </View>

      {result && !loading && (
        <View style={{ marginTop: 16, gap: 14 }}>
          {!!result.dressCode && <Note icon="ribbon-outline" text={result.dressCode} />}
          {result.looks.map((look, i) => {
            const pieces = look.garmentIds.map((id) => garments.get(id)).filter((g): g is Garment => !!g);
            const saved = isSaved(look);
            return (
              <Card key={look.garmentIds.join('|')}>
                <Text style={text.small}>Look {i + 1}</Text>
                <Text style={[text.h3, { fontSize: 18, marginBottom: 12 }]}>{look.title}</Text>
                <OutfitPieces garments={pieces} />
                {!!look.why && <Text style={[text.body, { marginTop: 12 }]}>{look.why}</Text>}
                {look.tips.length > 0 && (
                  <View style={{ marginTop: 10, gap: 6 }}>
                    {look.tips.map((t) => (
                      <View key={t} style={styles.tip}>
                        <Icon name="checkmark" size={15} color={theme.success} />
                        <Text style={[text.muted, { flex: 1 }]}>{t}</Text>
                      </View>
                    ))}
                  </View>
                )}
                {!!look.avoid && (
                  <View style={[styles.tip, { marginTop: 8 }]}>
                    <Icon name="close" size={15} color={theme.danger} />
                    <Text style={[text.muted, { flex: 1 }]}>{look.avoid}</Text>
                  </View>
                )}
                <View style={styles.actions}>
                  <Button
                    title={saved ? 'Guardado' : 'Guardar'}
                    icon={saved ? 'checkmark' : 'bookmark-outline'}
                    variant="secondary"
                    disabled={saved}
                    small
                    style={{ flex: 1 }}
                    onPress={() => onSave(look, false)}
                  />
                  <Button title="Probármelo" icon="body-outline" small style={{ flex: 1 }} onPress={() => onSave(look, true)} />
                </View>
              </Card>
            );
          })}
          {result.missing.length > 0 && (
            <Card>
              <View style={styles.head}>
                <Icon name="bag-add-outline" size={18} color={theme.highlight} />
                <Text style={text.h3}>Para esta ocasión te faltaría</Text>
              </View>
              {result.missing.map((m) => (
                <Text key={m.item} style={[text.muted, { marginTop: 8 }]}>
                  <Text style={{ fontWeight: '600', color: theme.ink }}>{m.item}</Text>
                  {m.why ? ` — ${m.why}` : ''}
                </Text>
              ))}
            </Card>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: theme.card, borderRadius: 22, padding: 18, gap: 12, borderWidth: 1, borderColor: theme.line },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: theme.highlightSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    backgroundColor: theme.bg,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 14,
    padding: 12,
    fontSize: 15,
    color: theme.ink,
    minHeight: 64,
    textAlignVertical: 'top',
  },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tip: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
});

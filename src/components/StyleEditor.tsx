import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS } from '../lib/catalog';
import { notify } from '../lib/dialog';
import type { StyleProfile } from '../lib/types';
import { Button, Chip, Icon, Row, theme } from './ui';

const WEAR: { key: NonNullable<StyleProfile['wear']>; label: string }[] = [
  { key: 'masculino', label: 'Masculina' },
  { key: 'femenino', label: 'Femenina' },
  { key: 'neutro', label: 'Sin género' },
];
const VIBES = ['clásico', 'minimalista', 'elegante', 'urbano', 'casual relajado', 'bohemio', 'deportivo', 'romántico', 'atrevido'];
const FITS: NonNullable<StyleProfile['fit']>[] = ['ajustado', 'regular', 'holgado'];

const toggle = <T,>(list: T[] | undefined, v: T) => {
  const l = list ?? [];
  return l.includes(v) ? l.filter((x) => x !== v) : [...l, v];
};

function ColorPicker({ value, onChange }: { value?: string[]; onChange: (v: string[]) => void }) {
  return (
    <Row>
      {COLORS.filter((c) => c.key !== 'multi').map((c) => {
        const on = value?.includes(c.key);
        return (
          <Pressable
            key={c.key}
            onPress={() => onChange(toggle(value, c.key))}
            style={[styles.swatch, { backgroundColor: c.hex }, on && styles.swatchOn]}
            accessibilityLabel={c.label}
            accessibilityState={{ selected: on }}
          >
            {on && <Icon name="checkmark" size={16} color="#fff" />}
          </Pressable>
        );
      })}
    </Row>
  );
}

/** Perfil de estilo que usa el estilista con IA para personalizar sus looks. */
export function StyleEditor({ value, onSave }: { value: StyleProfile; onSave: (s: StyleProfile) => Promise<void> }) {
  const [style, setStyle] = useState<StyleProfile>(value);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<StyleProfile>) => setStyle((s) => ({ ...s, ...patch }));

  const save = async () => {
    setSaving(true);
    try {
      await onSave(style);
      notify('Listo', 'Tu estilista ya conoce tu estilo.');
    } catch (e) {
      notify('No se pudo guardar', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ gap: 14 }}>
      <View>
        <Text style={styles.label}>Ropa que usas</Text>
        <Row>
          {WEAR.map((w) => (
            <Chip key={w.key} label={w.label} selected={style.wear === w.key} onPress={() => set({ wear: style.wear === w.key ? undefined : w.key })} />
          ))}
        </Row>
      </View>
      <View>
        <Text style={styles.label}>Tu estilo (elige los que quieras)</Text>
        <Row>
          {VIBES.map((v) => (
            <Chip key={v} label={v} selected={!!style.vibes?.includes(v)} onPress={() => set({ vibes: toggle(style.vibes, v) })} />
          ))}
        </Row>
      </View>
      <View>
        <Text style={styles.label}>Colores que te favorecen</Text>
        <ColorPicker value={style.favorColors} onChange={(favorColors) => set({ favorColors })} />
      </View>
      <View>
        <Text style={styles.label}>Colores que prefieres evitar</Text>
        <ColorPicker value={style.avoidColors} onChange={(avoidColors) => set({ avoidColors })} />
      </View>
      <View>
        <Text style={styles.label}>Cortes</Text>
        <Row>
          {FITS.map((f) => (
            <Chip key={f} label={f} selected={style.fit === f} onPress={() => set({ fit: style.fit === f ? undefined : f })} />
          ))}
        </Row>
      </View>
      <View>
        <Text style={styles.label}>Algo más que deba saber tu estilista</Text>
        <TextInput
          value={style.notes ?? ''}
          onChangeText={(notes) => set({ notes })}
          placeholder="Ej: soy bajito y me gusta alargar la figura; no uso tacones; trabajo en una oficina creativa"
          placeholderTextColor={theme.muted}
          multiline
          style={styles.input}
        />
      </View>
      <Button title="Guardar mi estilo" icon="checkmark" onPress={save} loading={saving} />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', color: theme.ink, marginBottom: 8 },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchOn: { borderWidth: 3, borderColor: theme.ink },
  input: {
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
    color: theme.ink,
    minHeight: 70,
    textAlignVertical: 'top',
  },
});

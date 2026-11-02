import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, View, type StyleProp, type ViewStyle } from 'react-native';

/** Sistema de diseño: sobrio, cálido y funcional. */
export const theme = {
  bg: '#FAF8F5',
  card: '#FFFFFF',
  ink: '#1A1714',
  muted: '#77706A',
  faint: '#A8A098',
  line: '#ECE6DF',
  /** Botones principales y elementos activos. */
  accent: '#1A1714',
  /** Superficies secundarias (botones suaves, placeholders de foto). */
  accentSoft: '#F2EDE7',
  /** Acento cálido para detalles (iconos destacados, insignias). */
  highlight: '#9C6B4E',
  highlightSoft: '#F5EBE3',
  success: '#3F6B4E',
  successSoft: '#E8F0EA',
  warning: '#9A6A12',
  warningSoft: '#F8EFDC',
  danger: '#A63A2E',
  dangerSoft: '#F8E6E3',
  radius: 16,
};

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, size = 18, color = theme.ink }: { name: IconName; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} />;
}

export function Chip({
  label,
  selected,
  onPress,
  icon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
}) {
  const fg = selected ? '#fff' : theme.ink;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected && styles.chipOn, pressed && { opacity: 0.75 }]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      {icon && <Icon name={icon} size={15} color={fg} />}
      <Text style={[styles.chipText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

const BUTTON_COLORS: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: theme.accent, fg: '#fff' },
  secondary: { bg: theme.accentSoft, fg: theme.ink },
  ghost: { bg: 'transparent', fg: theme.ink, border: theme.line },
  danger: { bg: 'transparent', fg: theme.danger, border: theme.dangerSoft },
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  small,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = BUTTON_COLORS[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: c.bg, opacity: disabled ? 0.45 : pressed ? 0.82 : 1 },
        c.border && { borderWidth: 1, borderColor: c.border },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={c.fg} />
      ) : (
        <>
          {icon && <Icon name={icon} size={small ? 16 : 18} color={c.fg} />}
          <Text style={[styles.buttonText, small && { fontSize: 14 }, { color: c.fg }]} numberOfLines={1}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function Card({
  children,
  style,
  onPress,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }, style]}>
        {children}
      </Pressable>
    );
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <View style={{ marginBottom: 24 }}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'highlight' }) {
  const colors = {
    neutral: [theme.accentSoft, theme.muted],
    success: [theme.successSoft, theme.success],
    warning: [theme.warningSoft, theme.warning],
    danger: [theme.dangerSoft, theme.danger],
    highlight: [theme.highlightSoft, theme.highlight],
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: colors[0] }]}>
      <Text style={[styles.badgeText, { color: colors[1] }]}>{label}</Text>
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  children,
}: {
  icon: IconName;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name={icon} size={28} color={theme.highlight} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{text}</Text>
      {children}
    </View>
  );
}

/** Fila de muestras de color (paletas de colorimetría, compras sugeridas). */
export function Swatches({ colors, size = 28 }: { colors: { name: string; hex: string }[]; size?: number }) {
  return (
    <View style={styles.swatches}>
      {colors.map((c) => (
        <View key={c.hex + c.name} style={{ alignItems: 'center', width: size + 28 }}>
          <View style={[styles.swatch, { width: size, height: size, borderRadius: size / 2, backgroundColor: c.hex }]} />
          <Text style={styles.swatchLabel} numberOfLines={2}>
            {c.name}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Interruptor con los colores de la app (en la web, el de serie sale verde azulado). */
export function Toggle({ value, onValueChange }: { value: boolean; onValueChange: (v: boolean) => void }) {
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ true: theme.ink, false: theme.line }}
      thumbColor="#fff"
      {...({ activeThumbColor: '#fff' } as object)}
    />
  );
}

/** Texto de ayuda con ícono, para estados de carga o avisos breves. */
export function Note({ icon = 'information-circle-outline', text, tone = 'muted' }: { icon?: IconName; text: string; tone?: 'muted' | 'danger' }) {
  const color = tone === 'danger' ? theme.danger : theme.muted;
  return (
    <View style={styles.note}>
      <Icon name={icon} size={16} color={color} />
      <Text style={[styles.noteText, { color }]}>{text}</Text>
    </View>
  );
}

export const text = StyleSheet.create({
  h1: { fontSize: 28, fontWeight: '800', color: theme.ink, letterSpacing: -0.6 },
  h2: { fontSize: 20, fontWeight: '700', color: theme.ink, letterSpacing: -0.3 },
  h3: { fontSize: 16, fontWeight: '700', color: theme.ink },
  body: { fontSize: 15, color: theme.ink, lineHeight: 22 },
  muted: { fontSize: 14, color: theme.muted, lineHeight: 20 },
  small: { fontSize: 12, color: theme.muted, lineHeight: 17 },
});

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.card,
  },
  chipOn: { backgroundColor: theme.ink, borderColor: theme.ink },
  chipText: { fontSize: 14, fontWeight: '500' },
  button: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  buttonSmall: { paddingVertical: 9, paddingHorizontal: 14, minHeight: 40, borderRadius: 12 },
  buttonText: { fontSize: 16, fontWeight: '600', letterSpacing: -0.1, flexShrink: 1 },
  card: {
    backgroundColor: theme.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.line,
  },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: theme.muted, textTransform: 'uppercase', letterSpacing: 0.9 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '600' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.highlightSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: theme.ink, textAlign: 'center', letterSpacing: -0.3 },
  emptyText: { fontSize: 15, color: theme.muted, textAlign: 'center', lineHeight: 22, maxWidth: 420 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  swatch: { borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)' },
  swatchLabel: { fontSize: 10, color: theme.muted, textAlign: 'center', marginTop: 4, lineHeight: 13 },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  noteText: { flex: 1, fontSize: 13, lineHeight: 19 },
});

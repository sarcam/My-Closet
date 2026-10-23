/**
 * Tipo de cuerpo a partir de medidas (en cm), con las proporciones que usan
 * habitualmente los asesores de imagen: busto/pecho, cintura, cadera y, si se
 * tiene, contorno de hombros.
 */

export type Measurements = {
  heightCm?: number;
  shouldersCm?: number;
  bustCm?: number;
  waistCm?: number;
  hipsCm?: number;
  weightKg?: number;
};

export type BodyShape = 'reloj_de_arena' | 'triangulo' | 'triangulo_invertido' | 'rectangulo' | 'ovalo' | 'trapecio';

export type BodyResult = { shape: BodyShape; label: string; description: string };

const LABELS: Record<BodyShape, { label: string; description: string }> = {
  reloj_de_arena: {
    label: 'Reloj de arena',
    description: 'Busto y cadera equilibrados con la cintura claramente marcada.',
  },
  triangulo: {
    label: 'Triángulo (pera)',
    description: 'La cadera es más ancha que el busto y los hombros; el peso visual está en la parte inferior.',
  },
  triangulo_invertido: {
    label: 'Triángulo invertido',
    description: 'Hombros y pecho más anchos que la cadera; el peso visual está en la parte superior.',
  },
  rectangulo: {
    label: 'Rectángulo',
    description: 'Hombros, cintura y cadera con medidas parecidas; silueta recta y poca definición de cintura.',
  },
  ovalo: {
    label: 'Óvalo',
    description: 'La zona media es la más amplia; cintura igual o mayor que busto y cadera.',
  },
  trapecio: {
    label: 'Trapecio',
    description: 'Hombros algo más anchos que la cintura y la cadera, con el torso proporcionado.',
  },
};

/** Devuelve null si faltan las medidas mínimas (busto/pecho, cintura y cadera). */
export function bodyShape(m: Measurements, wear?: 'masculino' | 'femenino' | 'neutro'): BodyResult | null {
  const { bustCm: bust, waistCm: waist, hipsCm: hips } = m;
  if (!bust || !waist || !hips || bust <= 0 || waist <= 0 || hips <= 0) return null;
  // El contorno de hombros (si se tiene) define mejor la parte superior.
  const upper = m.shouldersCm && m.shouldersCm > 0 ? Math.max(bust, m.shouldersCm * 0.9) : bust;

  let shape: BodyShape;
  if (waist >= bust * 0.95 && waist >= hips * 0.95) shape = 'ovalo';
  else if (upper / hips > 1.05) shape = wear === 'masculino' && upper / hips <= 1.12 ? 'trapecio' : 'triangulo_invertido';
  else if (hips / upper > 1.05) shape = 'triangulo';
  else if (waist <= Math.min(bust, hips) * 0.75) shape = wear === 'masculino' ? 'trapecio' : 'reloj_de_arena';
  else shape = 'rectangulo';

  return { shape, ...LABELS[shape] };
}

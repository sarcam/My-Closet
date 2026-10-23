import type { IconName } from '../components/ui';
import type { Category, EventType, Season, Style, Warmth } from './types';

export const CATEGORIES: { key: Category; label: string; emoji: string }[] = [
  { key: 'top', label: 'Parte superior', emoji: '👕' },
  { key: 'bottom', label: 'Parte inferior', emoji: '👖' },
  { key: 'dress', label: 'Vestido / Enterizo', emoji: '👗' },
  { key: 'outerwear', label: 'Abrigo / Chaqueta', emoji: '🧥' },
  { key: 'socks', label: 'Medias', emoji: '🧦' },
  { key: 'shoes', label: 'Zapatos', emoji: '👟' },
  { key: 'accessory', label: 'Accesorio', emoji: '👜' },
];

export const STYLES: { key: Style; label: string }[] = [
  { key: 'casual', label: 'Casual' },
  { key: 'business', label: 'Oficina' },
  { key: 'formal', label: 'Formal' },
  { key: 'party', label: 'Fiesta' },
  { key: 'sport', label: 'Deporte' },
  { key: 'beach', label: 'Playa' },
];

export const SEASONS: { key: Season; label: string }[] = [
  { key: 'spring', label: 'Primavera' },
  { key: 'summer', label: 'Verano' },
  { key: 'autumn', label: 'Otoño' },
  { key: 'winter', label: 'Invierno' },
];

export const WARMTH: { key: Warmth; label: string }[] = [
  { key: 1, label: 'Ligera' },
  { key: 2, label: 'Media' },
  { key: 3, label: 'Abrigada' },
];

export const EVENTS: { key: EventType; label: string; emoji: string; icon: IconName; styles: Style[] }[] = [
  { key: 'casual', label: 'Día casual', emoji: '☕', icon: 'cafe-outline', styles: ['casual'] },
  { key: 'work', label: 'Trabajo', emoji: '💼', icon: 'briefcase-outline', styles: ['business', 'formal'] },
  { key: 'formal', label: 'Formal / Gala', emoji: '🥂', icon: 'wine-outline', styles: ['formal'] },
  { key: 'party', label: 'Fiesta / Noche', emoji: '🎉', icon: 'sparkles-outline', styles: ['party', 'formal'] },
  { key: 'date', label: 'Cita', emoji: '❤️', icon: 'heart-outline', styles: ['party', 'casual', 'business'] },
  { key: 'sport', label: 'Deporte', emoji: '🏃', icon: 'barbell-outline', styles: ['sport'] },
  { key: 'beach', label: 'Playa / Viaje', emoji: '🏖️', icon: 'sunny-outline', styles: ['beach', 'casual'] },
];

export type ColorDef = { key: string; label: string; hex: string; neutral: boolean };

export const COLORS: ColorDef[] = [
  { key: 'black', label: 'Negro', hex: '#1c1c1c', neutral: true },
  { key: 'white', label: 'Blanco', hex: '#f7f7f5', neutral: true },
  { key: 'gray', label: 'Gris', hex: '#9a9a9a', neutral: true },
  { key: 'beige', label: 'Beige', hex: '#d9c6a5', neutral: true },
  { key: 'brown', label: 'Café', hex: '#7a5230', neutral: true },
  { key: 'navy', label: 'Azul oscuro', hex: '#1f2f56', neutral: true },
  { key: 'denim', label: 'Denim', hex: '#4f6d8f', neutral: true },
  { key: 'blue', label: 'Azul', hex: '#2f6fd6', neutral: false },
  { key: 'lightblue', label: 'Celeste', hex: '#9cc8ec', neutral: false },
  { key: 'green', label: 'Verde', hex: '#3d8a4f', neutral: false },
  { key: 'olive', label: 'Oliva', hex: '#6b6b2f', neutral: false },
  { key: 'red', label: 'Rojo', hex: '#c62f2f', neutral: false },
  { key: 'burgundy', label: 'Vinotinto', hex: '#6d1f2f', neutral: false },
  { key: 'pink', label: 'Rosado', hex: '#ef9ab5', neutral: false },
  { key: 'purple', label: 'Morado', hex: '#7247a8', neutral: false },
  { key: 'yellow', label: 'Amarillo', hex: '#f2c94c', neutral: false },
  { key: 'orange', label: 'Naranja', hex: '#e8823a', neutral: false },
  { key: 'multi', label: 'Estampado', hex: '#b0b0b0', neutral: false },
];

export const colorDef = (key: string): ColorDef =>
  COLORS.find((c) => c.key === key) ?? COLORS[COLORS.length - 1];

export const eventDef = (key: EventType) => EVENTS.find((e) => e.key === key) ?? EVENTS[0];

export const categoryDef = (key: Category) => CATEGORIES.find((c) => c.key === key) ?? CATEGORIES[0];

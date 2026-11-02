import { colorDef, eventDef } from './catalog';
import type { Garment, Outfit, OutfitContext, Season, Warmth, WeatherSnapshot } from './types';

const DAY = 24 * 60 * 60 * 1000;

/** Pares de colores (no neutros) que combinan bien entre sí. */
const HARMONIOUS: [string, string][] = [
  ['blue', 'orange'],
  ['lightblue', 'pink'],
  ['lightblue', 'yellow'],
  ['green', 'pink'],
  ['olive', 'burgundy'],
  ['olive', 'orange'],
  ['burgundy', 'pink'],
  ['purple', 'yellow'],
  ['red', 'lightblue'],
  ['blue', 'lightblue'],
  ['green', 'olive'],
  ['blue', 'yellow'],
];

const isHarmonious = (a: string, b: string) =>
  HARMONIOUS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

/**
 * Estación según fecha y latitud. Cerca del ecuador (trópicos) no hay
 * estaciones marcadas y devolvemos null: ahí manda la temperatura.
 */
export function seasonFor(date: Date, latitude?: number): Season | null {
  if (latitude !== undefined && Math.abs(latitude) < 23.5) return null;
  const m = date.getMonth();
  const north: Season = m <= 1 || m === 11 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn';
  if (latitude === undefined || latitude >= 0) return north;
  const flip: Record<Season, Season> = { winter: 'summer', summer: 'winter', spring: 'autumn', autumn: 'spring' };
  return flip[north];
}

/** Temperatura "sentida" del día: pesa más la máxima, que es cuando estás fuera. */
export const feelsLike = (w: WeatherSnapshot) => Math.round(w.tempMax * 0.6 + w.tempMin * 0.4);

export function requiredWarmth(ctx: OutfitContext): Warmth | null {
  if (ctx.weather) {
    const t = feelsLike(ctx.weather);
    return t >= 24 ? 1 : t >= 15 ? 2 : 3;
  }
  if (ctx.season === 'summer') return 1;
  if (ctx.season === 'winter') return 3;
  if (ctx.season) return 2;
  return null;
}

function needsOuterwear(ctx: OutfitContext): string | null {
  if (!ctx.weather || ctx.event === 'beach') return null;
  if (ctx.weather.precipitationProbability >= 50)
    return `Lleva chaqueta: ${ctx.weather.precipitationProbability}% de probabilidad de lluvia`;
  if (feelsLike(ctx.weather) < 18) return `Lleva abrigo: se sienten ${feelsLike(ctx.weather)}°C`;
  return null;
}

function fitsContext(g: Garment, ctx: OutfitContext): boolean {
  const styles = g.styles.length ? g.styles : ['casual'];
  if (!eventDef(ctx.event).styles.some((s) => styles.includes(s))) return false;
  if (ctx.season && g.seasons.length && !g.seasons.includes(ctx.season)) return false;
  return true;
}

/** Puntaje individual de una prenda para el contexto (sin mirar el resto del look). */
function pieceScore(g: Garment, ctx: OutfitContext, warmth: Warmth | null, now: number): number {
  let s = 0;
  if (warmth !== null) {
    const diff = Math.abs(g.warmth - warmth);
    s += diff === 0 ? 2 : diff === 1 ? 0 : -4;
  }
  if (g.styles.includes(eventDef(ctx.event).styles[0])) s += 0.5;
  if (g.favorite) s += 0.5;
  if (g.lastWornAt && now - g.lastWornAt < 3 * DAY) s -= 1.5;
  return s;
}

function colorScore(pieces: Garment[]): { score: number; reason?: string } {
  const accents = [...new Set(pieces.map((p) => p.color).filter((c) => !colorDef(c).neutral))];
  const names = accents.map((c) => colorDef(c).label.toLowerCase());
  if (accents.length === 0) return { score: 1, reason: 'Paleta neutra, siempre segura' };
  if (accents.length === 1) return { score: 2, reason: `Un toque de color (${names[0]}) sobre neutros` };
  if (accents.includes('multi')) return { score: -2 };
  if (accents.length === 2 && isHarmonious(accents[0], accents[1]))
    return { score: 1.5, reason: `Colores que combinan: ${names.join(' + ')}` };
  if (accents.length === 2) return { score: 0 };
  return { score: -3 };
}

const top = <T>(items: T[], score: (t: T) => number, n: number) =>
  [...items].sort((a, b) => score(b) - score(a)).slice(0, n);

export type Recommendation = { outfits: Outfit[]; warnings: string[] };

export function recommendOutfits(
  closet: Garment[],
  ctx: OutfitContext,
  opts: { limit?: number; now?: number } = {},
): Recommendation {
  const limit = opts.limit ?? 5;
  const now = opts.now ?? Date.now();
  const warmth = requiredWarmth(ctx);
  const outerwearReason = needsOuterwear(ctx);
  const warnings: string[] = [];

  const candidates = closet.filter((g) => fitsContext(g, ctx));
  const ps = new Map(candidates.map((g) => [g.id, pieceScore(g, ctx, warmth, now)]));
  const score = (g: Garment) => ps.get(g.id) ?? 0;
  const byCat = (c: Garment['category'], n: number) => top(candidates.filter((g) => g.category === c), score, n);

  const tops = byCat('top', 8);
  const bottoms = byCat('bottom', 8);
  const dresses = byCat('dress', 8);
  const shoes = byCat('shoes', 4);
  const outer = byCat('outerwear', 3);
  const accessories = byCat('accessory', 3);

  const bases: Garment[][] = [...dresses.map((d) => [d])];
  for (const t of tops) for (const b of bottoms) bases.push([t, b]);

  if (!bases.length) {
    warnings.push(
      'No hay suficientes prendas para este evento. Agrega una parte superior y una inferior (o un vestido) con ese estilo.',
    );
    return { outfits: [], warnings };
  }
  if (!shoes.length) warnings.push('No tienes zapatos que encajen con este evento.');
  if (outerwearReason && !outer.length) warnings.push(`${outerwearReason}, pero no tienes una que encaje.`);

  const all: Outfit[] = [];
  for (const base of bases) {
    for (const shoe of shoes.length ? shoes : [undefined]) {
      for (const coat of [undefined, ...outer]) {
        if (!coat && outerwearReason && outer.length) continue;
        const pieces = [...base, shoe, coat].filter((g): g is Garment => !!g);
        const acc = accessories.find((a) => colorScore([...pieces, a]).score >= colorScore(pieces).score);
        if (acc) pieces.push(acc);

        const reasons: string[] = [];
        let total = pieces.reduce((s, g) => s + score(g), 0) / pieces.length;
        const color = colorScore(pieces);
        total += color.score;
        if (color.reason) reasons.push(color.reason);
        if (coat && outerwearReason) reasons.push(outerwearReason);
        if (coat && !outerwearReason && warmth === 1) total -= 1.5;
        if (ctx.weather && warmth !== null && pieces.every((p) => Math.abs(p.warmth - warmth) <= 1))
          reasons.push(`Pensado para ${feelsLike(ctx.weather)}°C`);
        const fresh = pieces.filter((p) => !p.lastWornAt || now - p.lastWornAt > 14 * DAY);
        if (fresh.length === pieces.length && pieces.some((p) => p.lastWornAt))
          reasons.push('Prendas que hace rato no usas');
        if (pieces.some((p) => p.favorite)) reasons.push('Incluye tus favoritas');

        all.push({ garmentIds: pieces.map((p) => p.id), score: Math.round(total * 100) / 100, reasons });
      }
    }
  }

  // Elegimos los mejores looks, pero que se diferencien en al menos 2 prendas.
  all.sort((a, b) => b.score - a.score);
  const picked: Outfit[] = [];
  for (const o of all) {
    if (picked.length >= limit) break;
    const distinct = picked.every((p) => o.garmentIds.filter((id) => !p.garmentIds.includes(id)).length >= 2);
    if (distinct) picked.push(o);
  }
  return { outfits: picked, warnings };
}

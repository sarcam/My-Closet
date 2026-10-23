import type OpenAI from 'openai';
import { CATEGORIES, COLORS, SEASONS, STYLES } from '../src/lib/catalog';
import type { PersonalAnalysis, StyleProfile } from '../src/lib/types';
import type { ClosetGarment } from './closet';

/** Textos que describen el clóset y a la persona para los prompts de IA. */

export const label = (list: { key: string; label: string }[], key: string) =>
  list.find((x) => x.key === key)?.label ?? key;

export function describeGarment(g: ClosetGarment): string {
  const usage =
    g.daysSinceWorn === null
      ? `nunca usada (en el clóset hace ${g.ageDays} días)`
      : `usada ${g.timesWorn} ${g.timesWorn === 1 ? 'vez' : 'veces'}, última hace ${g.daysSinceWorn} días`;
  const seasons = g.seasons.length ? g.seasons.map((s) => label(SEASONS, s)).join('/') : 'todo el año';
  return `[${g.id}] ${g.name} — ${label(CATEGORIES, g.category)}, ${label(COLORS, g.color)}, ocasiones: ${
    g.styles.map((s) => label(STYLES, s)).join('/') || 'casual'
  }, ${seasons}, abrigo ${g.warmth}/3, ${usage}${g.favorite ? ', ★ favorita' : ''}`;
}

export function describeStyle(style: StyleProfile): string {
  const parts = [
    style.wear && `viste ropa ${style.wear}`,
    style.vibes?.length && `estilo: ${style.vibes.join(', ')}`,
    style.favorColors?.length && `colores que le gustan: ${style.favorColors.map((c) => label(COLORS, c)).join(', ')}`,
    style.avoidColors?.length && `colores que evita: ${style.avoidColors.map((c) => label(COLORS, c)).join(', ')}`,
    style.fit && `prefiere cortes ${style.fit}s`,
    style.notes?.trim() && `notas: ${style.notes.trim()}`,
  ].filter(Boolean);
  return parts.length ? parts.join('; ') : 'sin preferencias registradas';
}

export function describePersonal(p?: PersonalAnalysis): string {
  if (!p) return 'Sin análisis de colorimetría ni de tipo de cuerpo todavía.';
  const lines: string[] = [];
  const m = p.measurements;
  if (m.heightCm) lines.push(`Estatura: ${m.heightCm} cm`);
  if (p.body) {
    lines.push(`Tipo de cuerpo: ${p.body.label} (${p.body.description})`);
    if (p.body.favors.length) lines.push(`Le favorece: ${p.body.favors.join('; ')}`);
    if (p.body.avoid.length) lines.push(`Evitar: ${p.body.avoid.join('; ')}`);
  }
  if (p.colorimetry) {
    const c = p.colorimetry;
    const sw = (l: { name: string; hex: string }[]) => l.map((x) => `${x.name} ${x.hex}`).join(', ');
    lines.push(`Colorimetría: ${c.season}, subtono ${c.undertone}, contraste ${c.contrast}. ${c.summary}`);
    lines.push(`Paleta que le favorece: ${sw(c.palette)}; neutros: ${sw(c.neutrals)}`);
    lines.push(`Colores que no le favorecen: ${sw(c.avoid)}; metales: ${c.metals}`);
  }
  return lines.join('\n') || 'Sin análisis de colorimetría ni de tipo de cuerpo todavía.';
}

/** Lista del clóset como contenido multimodal: una línea por prenda y, si hay, su foto en baja resolución. */
export function closetContent(garments: ClosetGarment[]): OpenAI.Responses.ResponseInputContent[] {
  const content: OpenAI.Responses.ResponseInputContent[] = [];
  for (const g of garments) {
    content.push({ type: 'input_text', text: describeGarment(g) });
    if (g.imageUrl) content.push({ type: 'input_image', image_url: g.imageUrl, detail: 'low' });
  }
  return content;
}

/** ¿OpenAI rechazó la solicitud porque no pudo descargar alguna foto? */
const isImageUrlError = (e: unknown) => {
  const err = e as { status?: number; param?: string | null; message?: string };
  return err?.status === 400 && (err.param === 'url' || /download|image.*url|url.*image/i.test(err.message ?? ''));
};

/**
 * Ejecuta la consulta con las fotos del clóset; si OpenAI no logra descargar
 * alguna, la repite solo con las descripciones en vez de fallar.
 */
export async function withImageFallback<T>(garments: ClosetGarment[], run: (g: ClosetGarment[]) => Promise<T>): Promise<T> {
  try {
    return await run(garments);
  } catch (e) {
    if (!isImageUrlError(e) || !garments.some((g) => g.imageUrl)) throw e;
    return run(garments.map(({ imageUrl: _omit, ...g }) => g));
  }
}

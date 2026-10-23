import OpenAI from 'openai';
import { SEASONS } from '../src/lib/catalog';
import type { PersonalAnalysis, StyleProfile } from '../src/lib/types';
import type { ClosetGarment } from './closet';
import { closetContent, describePersonal, describeStyle, label } from './describe';

/** Estilista con IA: propone looks completos SOLO con prendas del clóset del usuario. */

export type StylistGarment = ClosetGarment;

export type StylistRequest = {
  /** Descripción libre del evento, p. ej. "boda de día en finca, dress code cóctel". */
  occasion: string;
  event?: string;
  date?: string;
  placeName?: string;
  season?: string | null;
  weather?: { tempMax: number; tempMin: number; precipitationProbability: number; description?: string };
};

export type StylistLook = { title: string; garmentIds: string[]; why: string; tips: string[]; avoid: string };
export type StylistResult = { dressCode: string; looks: StylistLook[]; missing: { item: string; why: string }[] };

/** Máximo de prendas (con foto) que se envían al modelo en una consulta. */
export const MAX_GARMENTS = 60;

const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['dress_code', 'looks', 'missing'],
  properties: {
    dress_code: { type: 'string' },
    looks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'garment_ids', 'why', 'tips', 'avoid'],
        properties: {
          title: { type: 'string' },
          garment_ids: { type: 'array', items: { type: 'string' } },
          why: { type: 'string' },
          tips: { type: 'array', items: { type: 'string' } },
          avoid: { type: 'string' },
        },
      },
    },
    missing: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['item', 'why'],
        properties: { item: { type: 'string' }, why: { type: 'string' } },
      },
    },
  },
} as const;

const INSTRUCTIONS = `Eres un estilista personal profesional, con criterio de moda actual, que asesora en español con un tono cercano y concreto.
Tu trabajo: proponer exactamente 3 looks distintos para la ocasión, usando ÚNICAMENTE prendas del clóset que te paso (cada una con su id y su foto).

Reglas:
- Usa solo ids de la lista. Nunca inventes prendas dentro de un look.
- Cada look debe ser completo y realista: parte superior + parte inferior (o un vestido/enterizo), y calzado si hay. Agrega abrigo o chaqueta si hace frío (sensación < 18 °C) o puede llover (≥ 50 %). Medias y accesorios son opcionales, úsalos si suman.
- Respeta el código de vestimenta de la ocasión, el clima y la temporada.
- Aplica criterio profesional: armonía de color (neutros, monocromático, complementarios, un acento), proporciones y siluetas, texturas y pesos de tela acordes al clima, nivel de formalidad coherente entre prendas.
- Personaliza según el perfil de estilo y, si existe, el análisis personal: prioriza prendas en colores de su paleta (y cerca del rostro, nunca los colores que no le favorecen) y siluetas que favorecen su tipo de cuerpo. Menciónalo en la explicación cuando aplique.
- Rota el clóset: evita prendas usadas en los últimos 3 días y, cuando encajen con la ocasión, incluye prendas poco usadas o abandonadas (más de 90 días sin usar o nunca usadas) y dilo en la explicación.
- Los 3 looks deben diferenciarse claramente (no cambies solo un accesorio).

Para cada look:
- title: nombre corto y con personalidad.
- why: 2 a 4 frases explicando por qué funciona para esta ocasión y clima, como lo explicaría un estilista.
- tips: 2 a 4 consejos de cómo llevarlo (p. ej. remangar, meter la camisa, qué accesorio sumar, peinado, perfume no).
- avoid: un error a evitar con ese look.

dress_code: en 1 o 2 frases, cómo interpretas el código de vestimenta de la ocasión.
missing: hasta 3 prendas que harían falta en el clóset para esta ocasión (o lista vacía), con el porqué. No recomiendes marcas.`;

function describeContext(req: StylistRequest): string {
  const w = req.weather;
  return [
    `Ocasión: ${req.occasion.trim() || 'día a día'}${req.event ? ` (tipo de evento: ${req.event})` : ''}`,
    req.date && `Fecha: ${req.date}`,
    req.placeName && `Lugar: ${req.placeName}`,
    w &&
      `Clima: máx ${w.tempMax} °C, mín ${w.tempMin} °C, ${w.precipitationProbability} % de probabilidad de lluvia${
        w.description ? `, ${w.description}` : ''
      }`,
    `Temporada: ${req.season ? label(SEASONS, req.season) : 'clima tropical sin estaciones marcadas (manda la temperatura)'}`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** Descarta ids inventados o repetidos y looks vacíos. */
export function sanitizeResult(raw: unknown, validIds: Set<string>): StylistResult {
  const r = (raw ?? {}) as {
    dress_code?: string;
    looks?: { title?: string; garment_ids?: string[]; why?: string; tips?: string[]; avoid?: string }[];
    missing?: { item?: string; why?: string }[];
  };
  const looks = (r.looks ?? [])
    .map((l) => ({
      title: (l.title ?? '').trim() || 'Look',
      garmentIds: [...new Set((l.garment_ids ?? []).filter((id) => validIds.has(id)))],
      why: (l.why ?? '').trim(),
      tips: (l.tips ?? []).map((t) => t.trim()).filter(Boolean),
      avoid: (l.avoid ?? '').trim(),
    }))
    .filter((l) => l.garmentIds.length > 0);
  return {
    dressCode: (r.dress_code ?? '').trim(),
    looks,
    missing: (r.missing ?? [])
      .filter((m) => m.item?.trim())
      .map((m) => ({ item: m.item!.trim(), why: (m.why ?? '').trim() })),
  };
}

export async function styleLooks(
  req: StylistRequest,
  garments: StylistGarment[],
  style: StyleProfile,
  personal?: PersonalAnalysis,
): Promise<StylistResult> {
  const content: OpenAI.Responses.ResponseInputContent[] = [
    {
      type: 'input_text',
      text: `${describeContext(req)}\n\nPerfil de estilo: ${describeStyle(style)}\n\nAnálisis personal:\n${describePersonal(personal)}\n\nClóset (${garments.length} prendas):`,
    },
    ...closetContent(garments),
  ];

  const openai = new OpenAI();
  const res = await openai.responses.create({
    model: process.env.OPENAI_STYLIST_MODEL || 'gpt-5.5',
    reasoning: { effort: 'low' },
    instructions: INSTRUCTIONS,
    input: [{ role: 'user', content }],
    text: { format: { type: 'json_schema', name: 'looks', schema, strict: true } },
  });
  return sanitizeResult(JSON.parse(res.output_text), new Set(garments.map((g) => g.id)));
}

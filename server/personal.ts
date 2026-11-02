import OpenAI from 'openai';
import type { BodyResult, Measurements } from '../src/lib/body';
import type { ColorSwatch, PersonalAnalysis, StyleProfile } from '../src/lib/types';
import { describeStyle } from './describe';

/** Análisis personal con IA: colorimetría (12 estaciones) a partir de fotos y consejos según el tipo de cuerpo. */

export const SEASONS_12 = [
  'Primavera clara',
  'Primavera cálida',
  'Primavera brillante',
  'Verano claro',
  'Verano frío',
  'Verano suave',
  'Otoño suave',
  'Otoño cálido',
  'Otoño profundo',
  'Invierno profundo',
  'Invierno frío',
  'Invierno brillante',
] as const;

const swatch = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'hex'],
  properties: { name: { type: 'string' }, hex: { type: 'string', description: 'Color en formato #RRGGBB' } },
} as const;

const colorSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['season', 'undertone', 'contrast', 'summary', 'palette', 'neutrals', 'avoid', 'metals'],
  properties: {
    season: { type: 'string', enum: [...SEASONS_12] },
    undertone: { type: 'string', enum: ['cálido', 'frío', 'neutro', 'oliva'] },
    contrast: { type: 'string', enum: ['bajo', 'medio', 'alto'] },
    summary: { type: 'string' },
    palette: { type: 'array', items: swatch },
    neutrals: { type: 'array', items: swatch },
    avoid: { type: 'array', items: swatch },
    metals: { type: 'string' },
  },
} as const;

const bodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['favors', 'avoid'],
  properties: {
    favors: { type: 'array', items: { type: 'string' } },
    avoid: { type: 'array', items: { type: 'string' } },
  },
} as const;

const HEX = /^#[0-9a-f]{6}$/i;
const cleanSwatches = (l: ColorSwatch[]) =>
  l.filter((c) => HEX.test(c.hex?.trim() ?? '') && c.name?.trim()).map((c) => ({ name: c.name.trim(), hex: c.hex.trim().toUpperCase() }));

export async function analyzeColorimetry(
  photos: { bytes: Buffer; mime: string }[],
): Promise<NonNullable<PersonalAnalysis['colorimetry']>> {
  const openai = new OpenAI();
  const res = await openai.responses.create({
    model: process.env.OPENAI_STYLIST_MODEL || 'gpt-5.5',
    reasoning: { effort: 'medium' },
    instructions: `Eres asesor/a de imagen experto/a en colorimetría con el sistema de 12 estaciones.
Analiza las fotos de la persona (rostro, piel, ojos, cabello; idealmente con luz natural y sin maquillaje fuerte). Si las fotos tienen luz cálida, filtros o sombras, compénsalo con criterio y menciónalo en el resumen.
Determina: estación (una de las 12), subtono de piel, nivel de contraste entre piel, cabello y ojos.
summary: 2 a 4 frases en español explicando el porqué (rasgos que observaste) y cómo usar su paleta.
palette: 12 colores que más le favorecen, con nombre en español y hex.
neutrals: 5 neutros ideales (base del armario), con nombre y hex.
avoid: 6 colores que no le favorecen cerca del rostro, con nombre y hex.
metals: qué metales le van mejor (dorado, plateado, oro rosa, bronce) en una frase.`,
    input: [
      {
        role: 'user',
        content: [
          { type: 'input_text', text: `Estas son ${photos.length} fotos de la misma persona.` },
          ...photos.map(
            (p): OpenAI.Responses.ResponseInputContent => ({
              type: 'input_image',
              image_url: `data:${p.mime};base64,${p.bytes.toString('base64')}`,
              detail: 'high',
            }),
          ),
        ],
      },
    ],
    text: { format: { type: 'json_schema', name: 'colorimetry', schema: colorSchema, strict: true } },
  });
  const c = JSON.parse(res.output_text) as NonNullable<PersonalAnalysis['colorimetry']>;
  return { ...c, palette: cleanSwatches(c.palette), neutrals: cleanSwatches(c.neutrals), avoid: cleanSwatches(c.avoid) };
}

export async function bodyAdvice(
  body: BodyResult,
  m: Measurements,
  style: StyleProfile,
): Promise<{ favors: string[]; avoid: string[] }> {
  const measures = [
    m.heightCm && `estatura ${m.heightCm} cm`,
    m.shouldersCm && `hombros ${m.shouldersCm} cm`,
    m.bustCm && `busto/pecho ${m.bustCm} cm`,
    m.waistCm && `cintura ${m.waistCm} cm`,
    m.hipsCm && `cadera ${m.hipsCm} cm`,
  ]
    .filter(Boolean)
    .join(', ');
  const openai = new OpenAI();
  const res = await openai.responses.create({
    model: process.env.OPENAI_STYLIST_MODEL || 'gpt-5.5',
    reasoning: { effort: 'low' },
    instructions: `Eres asesor/a de imagen. Con el tipo de cuerpo y las medidas, da recomendaciones concretas y prácticas en español, sin juicios sobre el cuerpo (el objetivo es equilibrar proporciones y que la persona se sienta bien).
favors: 6 a 8 recomendaciones de siluetas, cortes, largos, escotes/cuellos, tiros de pantalón y tipos de prenda que le favorecen.
avoid: 4 a 6 cosas a evitar o usar con cuidado.
Adapta las sugerencias a la ropa que usa la persona (masculina, femenina o sin género) y a su estatura.`,
    input: `Tipo de cuerpo: ${body.label} — ${body.description}\nMedidas: ${measures}\nPerfil de estilo: ${describeStyle(style)}`,
    text: { format: { type: 'json_schema', name: 'body', schema: bodySchema, strict: true } },
  });
  const r = JSON.parse(res.output_text) as { favors: string[]; avoid: string[] };
  return { favors: r.favors.map((x) => x.trim()).filter(Boolean), avoid: r.avoid.map((x) => x.trim()).filter(Boolean) };
}

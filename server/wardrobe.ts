import OpenAI from 'openai';
import { CATEGORIES } from '../src/lib/catalog';
import type { AuditReason, ClosetAudit, PersonalAnalysis, ShoppingList, StyleProfile } from '../src/lib/types';
import type { ClosetGarment } from './closet';
import { closetContent, describePersonal, describeStyle } from './describe';

/** Auditoría del clóset y compras sugeridas, con criterio de asesor de imagen. */

const REASONS: AuditReason[] = ['poco_uso', 'colorimetria', 'tipo_cuerpo', 'repetida', 'estilo'];

const auditSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'items'],
  properties: {
    summary: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['garment_id', 'verdict', 'reasons', 'explanation'],
        properties: {
          garment_id: { type: 'string' },
          verdict: { type: 'string', enum: ['sacar', 'revisar'] },
          reasons: { type: 'array', items: { type: 'string', enum: REASONS } },
          explanation: { type: 'string' },
        },
      },
    },
  },
} as const;

const shoppingSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'items'],
  properties: {
    summary: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'category', 'color_name', 'hex', 'why', 'priority', 'pairs_with'],
        properties: {
          name: { type: 'string' },
          category: { type: 'string', enum: CATEGORIES.map((c) => c.key) },
          color_name: { type: 'string' },
          hex: { type: 'string', description: 'Color en formato #RRGGBB' },
          why: { type: 'string' },
          priority: { type: 'string', enum: ['alta', 'media', 'baja'] },
          pairs_with: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
} as const;

const header = (garments: ClosetGarment[], total: number, style: StyleProfile, personal?: PersonalAnalysis) =>
  `Perfil de estilo: ${describeStyle(style)}\n\nAnálisis personal:\n${describePersonal(personal)}\n\nClóset (${garments.length}${
    total > garments.length ? ` de ${total}` : ''
  } prendas):`;

/** Filtra ids inventados y deja una sola entrada por prenda. */
export function sanitizeAudit(raw: unknown, validIds: Set<string>): Omit<ClosetAudit, 'createdAt'> {
  const r = (raw ?? {}) as { summary?: string; items?: { garment_id?: string; verdict?: string; reasons?: string[]; explanation?: string }[] };
  const seen = new Set<string>();
  const items: ClosetAudit['items'] = [];
  for (const i of r.items ?? []) {
    if (!i.garment_id || !validIds.has(i.garment_id) || seen.has(i.garment_id)) continue;
    seen.add(i.garment_id);
    items.push({
      garmentId: i.garment_id,
      verdict: i.verdict === 'sacar' ? 'sacar' : 'revisar',
      reasons: (i.reasons ?? []).filter((x): x is AuditReason => REASONS.includes(x as AuditReason)),
      explanation: (i.explanation ?? '').trim(),
    });
  }
  // Primero las que conviene sacar.
  items.sort((a, b) => Number(b.verdict === 'sacar') - Number(a.verdict === 'sacar'));
  return { summary: (r.summary ?? '').trim(), items };
}

export async function auditCloset(
  garments: ClosetGarment[],
  total: number,
  style: StyleProfile,
  personal?: PersonalAnalysis,
): Promise<Omit<ClosetAudit, 'createdAt'>> {
  const openai = new OpenAI();
  const res = await openai.responses.create({
    model: process.env.OPENAI_STYLIST_MODEL || 'gpt-5.5',
    reasoning: { effort: 'low' },
    instructions: `Eres asesor/a de imagen haciendo una depuración del armario de una persona. Revisa cada prenda (con su foto y su historial de uso) y señala SOLO las que conviene sacar definitivamente o revisar. No incluyas las que deben quedarse.
Motivos posibles (reasons):
- poco_uso: nunca usada tras más de 60 días en el clóset, o más de 180 días sin usarse.
- colorimetria: su color, cerca del rostro, no favorece a la persona según su análisis de colorimetría.
- tipo_cuerpo: su corte no favorece el tipo de cuerpo de la persona.
- repetida: hay otra prenda casi igual que cumple la misma función y se usa más.
- estilo: no encaja con el estilo de la persona ni con ninguna ocasión de su vida.
verdict "sacar" cuando hay motivos claros (p. ej. poco uso + no favorece); "revisar" cuando hay dudas o tiene arreglo (p. ej. un color que no favorece pero sirve lejos del rostro, como pantalón o zapatos).
Sé respetuoso/a y concreto/a: explanation en 1 o 2 frases en español, y si tiene arreglo dilo (combinarla lejos del rostro, llevarla a un sastre, etc.). Si no hay análisis de colorimetría o de cuerpo, no uses esos motivos.
Si nada amerita salir, devuelve items vacío.
summary: 2 o 3 frases con el diagnóstico general del armario (equilibrio de colores, prendas base, qué sobra y qué falta).`,
    input: [
      { role: 'user', content: [{ type: 'input_text', text: header(garments, total, style, personal) }, ...closetContent(garments)] },
    ],
    text: { format: { type: 'json_schema', name: 'audit', schema: auditSchema, strict: true } },
  });
  return sanitizeAudit(JSON.parse(res.output_text), new Set(garments.map((g) => g.id)));
}

const HEX = /^#[0-9a-f]{6}$/i;

export function sanitizeShopping(raw: unknown, validIds: Set<string>): Omit<ShoppingList, 'createdAt'> {
  const r = (raw ?? {}) as {
    summary?: string;
    items?: { name?: string; category?: string; color_name?: string; hex?: string; why?: string; priority?: string; pairs_with?: string[] }[];
  };
  const cats = new Set(CATEGORIES.map((c) => c.key as string));
  const order = { alta: 0, media: 1, baja: 2 } as const;
  const items = (r.items ?? [])
    .filter((i) => i.name?.trim() && i.category && cats.has(i.category))
    .map((i) => ({
      name: i.name!.trim(),
      category: i.category as ShoppingList['items'][number]['category'],
      colorName: (i.color_name ?? '').trim(),
      hex: HEX.test(i.hex?.trim() ?? '') ? i.hex!.trim().toUpperCase() : '#B0B0B0',
      why: (i.why ?? '').trim(),
      priority: (['alta', 'media', 'baja'].includes(i.priority ?? '') ? i.priority : 'media') as 'alta' | 'media' | 'baja',
      pairsWith: [...new Set((i.pairs_with ?? []).filter((id) => validIds.has(id)))],
    }))
    .sort((a, b) => order[a.priority] - order[b.priority]);
  return { summary: (r.summary ?? '').trim(), items };
}

export async function suggestPurchases(
  garments: ClosetGarment[],
  total: number,
  style: StyleProfile,
  personal?: PersonalAnalysis,
): Promise<Omit<ShoppingList, 'createdAt'>> {
  const openai = new OpenAI();
  const res = await openai.responses.create({
    model: process.env.OPENAI_STYLIST_MODEL || 'gpt-5.5',
    reasoning: { effort: 'low' },
    instructions: `Eres asesor/a de imagen y personal shopper. Propón entre 6 y 10 prendas NUEVAS para comprar que:
1) favorezcan el tipo de cuerpo y la colorimetría de la persona (usa colores de su paleta o neutros, nunca de su lista a evitar);
2) llenen huecos reales del armario (básicos que faltan, prendas puente que multiplican combinaciones) y encajen con su estilo;
3) combinen con lo que ya tiene: en pairs_with pon ids de prendas del clóset con las que combina.
No repitas lo que ya tiene. No recomiendes marcas ni tiendas.
name: prenda concreta en español (p. ej. "Pantalón de tiro alto y pierna recta en lana fría").
why: 1 o 2 frases sobre por qué le favorece y qué resuelve.
priority: alta para básicos que más looks desbloquean.
summary: 2 frases con la estrategia de compra.`,
    input: [
      { role: 'user', content: [{ type: 'input_text', text: header(garments, total, style, personal) }, ...closetContent(garments)] },
    ],
    text: { format: { type: 'json_schema', name: 'shopping', schema: shoppingSchema, strict: true } },
  });
  return sanitizeShopping(JSON.parse(res.output_text), new Set(garments.map((g) => g.id)));
}

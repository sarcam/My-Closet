import OpenAI, { toFile } from 'openai';
import { CATEGORIES, COLORS, SEASONS, STYLES } from '../src/lib/catalog';

/** Llamadas a OpenAI para catalogar prendas. Separadas de los endpoints para poder probarlas. */

export type DetectMode = 'single' | 'outfit';

const itemSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'category', 'color', 'styles', 'seasons', 'warmth', 'description'],
  properties: {
    name: { type: 'string', description: 'Nombre corto en español, p. ej. "Camisa de lino blanca".' },
    category: { type: 'string', enum: CATEGORIES.map((c) => c.key) },
    color: { type: 'string', enum: COLORS.map((c) => c.key) },
    styles: { type: 'array', items: { type: 'string', enum: STYLES.map((s) => s.key) } },
    seasons: { type: 'array', items: { type: 'string', enum: SEASONS.map((s) => s.key) } },
    warmth: { type: 'integer', enum: [1, 2, 3] },
    description: {
      type: 'string',
      description:
        'English description precise enough to find and recreate this exact item in the photo: type, color, fabric, pattern, details and where it is in the image.',
    },
  },
} as const;

const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['items'],
  properties: { items: { type: 'array', items: itemSchema } },
} as const;

/** Varias fotos: cada prenda dice en qué foto (1..N) se ve mejor, para recortarla de ahí. */
const multiSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['items'],
  properties: {
    items: {
      type: 'array',
      items: {
        ...itemSchema,
        required: [...itemSchema.required, 'photo'],
        properties: { ...itemSchema.properties, photo: { type: 'integer', description: 'Número de la foto (desde 1) donde mejor se ve.' } },
      },
    },
  },
} as const;

const COLOR_GUIDE = COLORS.map((c) => `${c.key} (${c.label})`).join(', ');

const OUTFIT_GUIDE = `La foto muestra a una persona con un outfit completo (o la ropa extendida). Devuelve un item por CADA prenda, calzado y accesorio, aunque solo se vea una parte. Recorre el cuerpo de arriba a abajo para no omitir nada:
1. Cabeza: gorra, sombrero, gafas, aretes.
2. Parte superior, capa por capa y por separado: capa exterior (abrigo, chaqueta, blazer), capa media (suéter, cárdigan, chaleco, sobrecamisa) y capa base (camisa, blusa, camiseta). Si se asoma un cuello, puño o borde de otra prenda debajo, también cuenta.
3. Parte inferior: pantalón, jean, falda o short (o el vestido/enterizo si cubre ambas partes).
4. Medias o calcetines, si se ven aunque sea un poco entre el pantalón y el zapato.
5. Calzado.
6. Accesorios: cinturón, bolso, reloj, pulseras, collares, bufanda, corbata.
No inventes prendas que no se ven y no dupliques una misma prenda.`;

const MULTI_GUIDE = `

Recibes VARIAS fotos de la misma persona o de su ropa. Lista cada prenda única UNA sola vez aunque aparezca en varias fotos (misma prenda = mismo tipo, color, estampado y detalles). En photo indica el número de la foto donde mejor y más completa se ve. En description describe la prenda como se ve en ESA foto.`;

const instructions = (mode: DetectMode) => `Eres un estilista profesional catalogando el clóset de una persona.
${mode === 'single' ? 'La foto muestra UNA prenda o accesorio. Devuelve exactamente un item.' : OUTFIT_GUIDE}

Reglas para cada item:
- category: top (camisas, blusas, camisetas, suéteres, cárdiganes, chalecos), bottom (pantalones, jeans, faldas, shorts), dress (vestidos, enterizos), outerwear (chaquetas, abrigos, blazers), socks (medias, calcetines), shoes, accessory (bolsos, cinturones, gorras, joyería, gafas, relojes, bufandas, corbatas).
- name: nombre corto en español que distinga la prenda, p. ej. "Suéter gris de cuello redondo".
- color: el color dominante, eligiendo el más cercano de: ${COLOR_GUIDE}. Usa "multi" solo para estampados sin color dominante.
- styles: todas las ocasiones donde funciona (casual, business=oficina, formal, party=fiesta, sport=deporte, beach=playa).
- seasons: deja la lista vacía si sirve todo el año; si no, las temporadas donde funciona.
- warmth: 1 = ligera (calor), 2 = media, 3 = abrigada (frío).
- description: en inglés, tan precisa que permita encontrar y recrear exactamente esa prenda: tipo, color, tela, estampado, detalles y en qué parte de la foto está (p. ej. "worn under the blazer, only the collar is visible").`;

export type Photo = { bytes: Buffer; mime: string };
export type DetectedItem = Record<string, unknown> & { photo: number };

/**
 * Detecta las prendas de una o varias fotos. Con varias fotos, cada prenda
 * aparece una sola vez aunque salga en varias, con el número de la foto
 * (desde 0) donde mejor se ve.
 */
export async function detectGarments(photos: Photo[], mode: DetectMode): Promise<DetectedItem[]> {
  const multi = mode === 'outfit' && photos.length > 1;
  const content: OpenAI.Responses.ResponseInputContent[] = [
    { type: 'input_text', text: multi ? `Analiza estas ${photos.length} fotos, numeradas desde 1.` : 'Analiza esta foto.' },
  ];
  photos.forEach((p, i) => {
    if (multi) content.push({ type: 'input_text', text: `Foto ${i + 1}:` });
    content.push({ type: 'input_image', image_url: `data:${p.mime};base64,${p.bytes.toString('base64')}`, detail: 'high' });
  });

  const openai = new OpenAI();
  const res = await openai.responses.create({
    model: process.env.OPENAI_VISION_MODEL || 'gpt-5.4-mini',
    instructions: instructions(mode) + (multi ? MULTI_GUIDE : ''),
    input: [{ role: 'user', content }],
    text: { format: { type: 'json_schema', name: 'garments', schema: multi ? multiSchema : schema, strict: true } },
  });
  const { items } = JSON.parse(res.output_text) as { items: (Record<string, unknown> & { photo?: number })[] };
  const out = items.map((i) => ({
    ...i,
    // El modelo numera desde 1; devolvemos el índice desde 0 y lo acotamos.
    photo: multi ? Math.min(photos.length - 1, Math.max(0, Math.round(Number(i.photo) || 1) - 1)) : 0,
  }));
  return mode === 'single' ? out.slice(0, 1) : out;
}

export async function cutoutImage(bytes: Buffer, mime: string, description: string): Promise<Buffer> {
  const prompt = `Product photo extraction. From the reference photo, isolate this item: ${description}.

Create a clean e-commerce catalog photo of ONLY that item, centered, fully visible, front view, laid flat or on an invisible mannequin, on a pure white (#FFFFFF) background with a soft natural shadow.

Strict rules:
- Reproduce the item exactly as it appears in the reference: same color, fabric texture, pattern, print, logos, buttons, stitching and proportions. Do not redesign or "improve" it.
- Remove the person, other clothes, hands, hangers and the original background.
- If part of the item is hidden in the reference, complete it plausibly and consistently with what is visible.
- No text, watermarks or extra objects.`;

  const openai = new OpenAI();
  const res = await openai.images.edit({
    model: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2',
    image: await toFile(bytes, mime === 'image/png' ? 'reference.png' : 'reference.jpg', { type: mime }),
    prompt,
    size: '1024x1024',
    quality: 'medium',
    output_format: 'jpeg',
    output_compression: 90,
  });
  const b64 = res.data?.[0]?.b64_json;
  if (!b64) throw new Error('OpenAI no devolvió una imagen.');

  return Buffer.from(b64, 'base64');
}

import OpenAI, { toFile } from 'openai';
import { authenticate, BUCKET, download, handle, HttpError, json, upload } from '../server/common';

/**
 * POST /api/tryon  { lookId }
 * Header: Authorization: Bearer <token de sesión de Supabase>
 *
 * Viste la foto del usuario con las prendas del look y guarda el resultado en
 * Supabase Storage. Todas las consultas usan el token del usuario, así que las
 * reglas RLS garantizan que solo accede a sus propios datos.
 */

type GarmentRow = { id: string; image_path: string; name: string; category: string; color: string };
type Photo = { bytes: Buffer; label: string; category?: string };

const CATEGORY_EN: Record<string, string> = {
  top: 'top (shirt, blouse, t-shirt or sweater)',
  bottom: 'bottom (pants, jeans, skirt or shorts)',
  dress: 'dress or jumpsuit',
  outerwear: 'outer layer (jacket, coat or blazer) worn over the top',
  shoes: 'shoes',
  socks: 'socks',
  accessory: 'accessory',
};

export const POST = handle(async (request) => {
  const { db, user } = await authenticate(request);

  const { lookId } = (await request.json().catch(() => ({}))) as { lookId?: string };
  if (!lookId) throw new HttpError(400, 'Falta lookId.');

  const { data: look, error: lookError } = await db.from('looks').select('*').eq('id', lookId).single();
  if (lookError || !look) throw new HttpError(404, 'No encontré ese look.');

  const [{ data: garments }, { data: profile }] = await Promise.all([
    db.from('garments').select('id, image_path, name, category, color').in('id', look.garment_ids),
    db.from('profiles').select('photo_path').maybeSingle(),
  ]);
  if (!profile?.photo_path) throw new HttpError(400, 'Primero sube tu foto en la pestaña "Mi perfil".');
  if (!garments?.length) throw new HttpError(400, 'El look no tiene prendas.');

  const person = await download(db, profile.photo_path);
  const photos: Photo[] = await Promise.all(
    (garments as GarmentRow[]).map(async (g) => ({
      bytes: await download(db, g.image_path),
      label: `${g.name} — ${CATEGORY_EN[g.category] ?? g.category}`,
      category: g.category,
    })),
  );

  const provider = (process.env.TRYON_PROVIDER ?? 'openai').toLowerCase();
  const result = provider === 'fashn' ? await tryOnFashn(person, photos) : await tryOnOpenAI(person, photos);

  const path = `${user.id}/tryon-${Date.now()}.png`;
  await upload(db, path, result, 'image/png');

  const { error: updError } = await db.from('looks').update({ tryon_path: path }).eq('id', lookId);
  if (updError) throw new Error(updError.message);
  if (look.tryon_path) await db.storage.from(BUCKET).remove([look.tryon_path]);

  return json(200, { tryonPath: path });
});

// ---------- OpenAI (ChatGPT) ----------

async function tryOnOpenAI(person: Buffer, garments: Photo[]): Promise<Buffer> {
  if (!process.env.OPENAI_API_KEY) throw new Error('Falta OPENAI_API_KEY en el servidor.');
  const openai = new OpenAI();

  const list = garments.map((g, i) => `- Image ${i + 2}: ${g.label}`).join('\n');
  const prompt = `Virtual try-on. Image 1 is a real photo of a person. The other images are clothing items from their wardrobe:
${list}

Create a photorealistic, full-body photo of the SAME person from image 1 wearing exactly these clothing items together as one outfit.

Strict rules:
- Do not change the person in any way: identical face, facial features, expression, skin tone, hair, body shape, weight, height, proportions and pose.
- Keep the same background, framing, camera angle and lighting as image 1.
- Only replace the clothing. Reproduce each item's real color, fabric, pattern, logos and cut as shown in its photo, with a natural fit for this person's body.
- Layer the outer layer over the top if there is one. If an item is not visible in the pose, keep it consistent with the outfit.
- Do not add any clothing, accessories, text or watermarks that were not provided.`;

  const res = await openai.images.edit({
    model: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2',
    image: [
      await toFile(person, 'person.jpg', { type: 'image/jpeg' }),
      ...(await Promise.all(garments.map((g, i) => toFile(g.bytes, `garment-${i + 1}.jpg`, { type: 'image/jpeg' })))),
    ],
    prompt,
    size: '1024x1536',
    quality: 'high',
    output_format: 'png',
  });
  const b64 = res.data?.[0]?.b64_json;
  if (!b64) throw new Error('OpenAI no devolvió una imagen.');
  return Buffer.from(b64, 'base64');
}

// ---------- FASHN (alternativa especializada) ----------

const FASHN_CATEGORY: Record<string, string> = {
  top: 'tops',
  outerwear: 'tops',
  bottom: 'bottoms',
  dress: 'one-pieces',
};
const FASHN_ORDER = ['dress', 'bottom', 'top', 'outerwear'];

async function tryOnFashn(person: Buffer, garments: Photo[]): Promise<Buffer> {
  const key = process.env.FASHN_API_KEY;
  if (!key) throw new Error('Falta FASHN_API_KEY en el servidor.');
  const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const dataUri = (b: Buffer) => `data:image/jpeg;base64,${b.toString('base64')}`;

  const steps = garments
    .filter((g) => g.category && g.category in FASHN_CATEGORY)
    .sort((a, b) => FASHN_ORDER.indexOf(a.category!) - FASHN_ORDER.indexOf(b.category!));
  if (!steps.length) throw new Error('FASHN solo prueba ropa (superior, inferior, vestidos y chaquetas).');

  let current = dataUri(person);
  for (const g of steps) {
    const start = await fetch('https://api.fashn.ai/v1/run', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model_name: 'tryon-v1.6',
        inputs: {
          model_image: current,
          garment_image: dataUri(g.bytes),
          category: FASHN_CATEGORY[g.category!],
          mode: 'quality',
          return_base64: true,
        },
      }),
    }).then((r) => r.json());
    if (start.error) throw new Error(start.error.message ?? JSON.stringify(start.error));

    const deadline = Date.now() + 90_000;
    let output: string | undefined;
    while (!output) {
      if (Date.now() > deadline) throw new Error('FASHN tardó demasiado.');
      await new Promise((r) => setTimeout(r, 2500));
      const status = await fetch(`https://api.fashn.ai/v1/status/${start.id}`, { headers }).then((r) => r.json());
      if (status.status === 'failed') throw new Error(status.error?.message ?? 'FASHN falló.');
      if (status.status === 'completed') output = status.output[0];
    }
    current = output;
  }
  return Buffer.from(current.slice(current.indexOf(',') + 1), 'base64');
}

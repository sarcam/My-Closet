import { cutoutImage } from '../server/ai';
import { assertOwnPath, authenticate, download, handle, HttpError, json, mimeOf, upload } from '../server/common';

/**
 * POST /api/cutout  { imagePath, description }
 *
 * Genera una foto limpia de una prenda (tipo catálogo, fondo blanco) a partir
 * de la foto original, que puede ser la prenda sola o un outfit completo del
 * que se extrae solo la prenda descrita. La foto original no se toca.
 */
export const POST = handle(async (request) => {
  const { db, user } = await authenticate(request);
  const body = (await request.json().catch(() => ({}))) as { imagePath?: string; description?: string };
  const path = assertOwnPath(user, body.imagePath);
  const description = (body.description ?? '').trim().slice(0, 600) || 'the main clothing item';
  if (!process.env.OPENAI_API_KEY) throw new HttpError(500, 'Falta OPENAI_API_KEY en el servidor.');

  const result = await cutoutImage(await download(db, path), mimeOf(path), description);
  const out = `${user.id}/garment-cut-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  await upload(db, out, result, 'image/jpeg');
  return json(200, { path: out });
});

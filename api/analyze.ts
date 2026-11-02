import { detectGarments } from '../server/ai';
import { assertOwnPath, authenticate, download, handle, HttpError, json, mimeOf } from '../server/common';

/**
 * POST /api/analyze  { imagePath | imagePaths[], mode: 'single' | 'outfit' }
 *
 * Mira la foto con un modelo de visión y devuelve las prendas detectadas con
 * sus etiquetas (tipo, color, ocasiones, temporada, abrigo) usando los mismos
 * valores que la app, para prellenar el formulario.
 */

/** Fotos por análisis: suficientes para varios outfits sin pasar el límite de la solicitud a OpenAI. */
const MAX_PHOTOS = 8;

export const POST = handle(async (request) => {
  const { db, user } = await authenticate(request);
  const body = (await request.json().catch(() => ({}))) as { imagePath?: string; imagePaths?: unknown; mode?: string };
  const mode = body.mode === 'outfit' ? 'outfit' : 'single';
  const raw = Array.isArray(body.imagePaths) ? body.imagePaths : [body.imagePath];
  if (raw.length > MAX_PHOTOS) throw new HttpError(400, `Máximo ${MAX_PHOTOS} fotos a la vez.`);
  const paths = raw.map((p) => assertOwnPath(user, p));
  if (!process.env.OPENAI_API_KEY) throw new HttpError(500, 'Falta OPENAI_API_KEY en el servidor.');

  const photos = await Promise.all(paths.map(async (p) => ({ bytes: await download(db, p), mime: mimeOf(p) })));
  const items = await detectGarments(mode === 'single' ? photos.slice(0, 1) : photos, mode);
  if (!items.length) throw new HttpError(422, 'No encontré prendas en la foto. Prueba con otra más clara.');
  return json(200, { items });
});

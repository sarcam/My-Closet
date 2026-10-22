import { detectGarments } from '../server/ai';
import { assertOwnPath, authenticate, download, handle, HttpError, json, mimeOf } from '../server/common';

/**
 * POST /api/analyze  { imagePath, mode: 'single' | 'outfit' }
 *
 * Mira la foto con un modelo de visión y devuelve las prendas detectadas con
 * sus etiquetas (tipo, color, ocasiones, temporada, abrigo) usando los mismos
 * valores que la app, para prellenar el formulario.
 */
export const POST = handle(async (request) => {
  const { db, user } = await authenticate(request);
  const body = (await request.json().catch(() => ({}))) as { imagePath?: string; mode?: string };
  const path = assertOwnPath(user, body.imagePath);
  const mode = body.mode === 'outfit' ? 'outfit' : 'single';
  if (!process.env.OPENAI_API_KEY) throw new HttpError(500, 'Falta OPENAI_API_KEY en el servidor.');

  const items = await detectGarments(await download(db, path), mimeOf(path), mode);
  if (!items.length) throw new HttpError(422, 'No encontré prendas en la foto. Prueba con otra más clara.');
  return json(200, { items });
});

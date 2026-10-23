import { loadCloset } from '../server/closet';
import { authenticate, handle, HttpError, json } from '../server/common';
import { withImageFallback } from '../server/describe';
import { MAX_GARMENTS, styleLooks, type StylistRequest } from '../server/stylist';

/**
 * POST /api/stylist  { occasion, event?, date?, placeName?, season?, weather? }
 *
 * Le pide al estilista con IA 3 looks para la ocasión, usando solo las prendas
 * del clóset del usuario (con sus fotos), su historial de uso, su perfil de
 * estilo y su análisis personal (colorimetría y tipo de cuerpo).
 */
export const POST = handle(async (request) => {
  const { db } = await authenticate(request);
  const body = (await request.json().catch(() => ({}))) as Partial<StylistRequest>;
  const req: StylistRequest = {
    occasion: String(body.occasion ?? '').slice(0, 500),
    event: body.event ? String(body.event).slice(0, 40) : undefined,
    date: body.date ? String(body.date).slice(0, 10) : undefined,
    placeName: body.placeName ? String(body.placeName).slice(0, 80) : undefined,
    season: body.season ?? null,
    weather: body.weather,
  };
  if (!req.occasion.trim() && !req.event) throw new HttpError(400, 'Cuéntame a dónde vas.');
  if (!process.env.OPENAI_API_KEY) throw new HttpError(500, 'Falta OPENAI_API_KEY en el servidor.');

  const { garments, style, insights } = await loadCloset(db, { images: true, max: MAX_GARMENTS, season: req.season });
  if (garments.length < 2) throw new HttpError(400, 'Agrega al menos una parte superior y una inferior para que pueda armar looks.');

  const result = await withImageFallback(garments, (g) => styleLooks(req, g, style, insights.personal));
  if (!result.looks.length) throw new HttpError(422, 'El estilista no pudo armar looks con tu clóset para esta ocasión.');
  return json(200, result);
});

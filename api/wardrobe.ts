import { loadCloset, saveInsights } from '../server/closet';
import { authenticate, handle, HttpError, json } from '../server/common';
import { withImageFallback } from '../server/describe';
import { auditCloset, suggestPurchases } from '../server/wardrobe';

/**
 * POST /api/wardrobe  { kind: 'audit' | 'shopping' }
 *
 * audit: qué prendas conviene sacar o revisar (poco uso, colorimetría, tipo de cuerpo…).
 * shopping: prendas nuevas que favorecen y llenan huecos del armario.
 * El resultado se guarda en profiles.insights para verlo después sin volver a pagar la consulta.
 */

/** Máximo de prendas con foto que se envían en una consulta. */
const MAX = 80;

export const POST = handle(async (request) => {
  const { db, user } = await authenticate(request);
  const { kind } = (await request.json().catch(() => ({}))) as { kind?: string };
  if (kind !== 'audit' && kind !== 'shopping') throw new HttpError(400, 'Tipo de análisis inválido.');
  if (!process.env.OPENAI_API_KEY) throw new HttpError(500, 'Falta OPENAI_API_KEY en el servidor.');

  const { garments, total, style, insights } = await loadCloset(db, { images: true, max: MAX });
  if (!garments.length) throw new HttpError(400, 'Primero agrega prendas a tu clóset.');

  const createdAt = new Date().toISOString();
  if (kind === 'audit') {
    const audit = { ...(await withImageFallback(garments, (g) => auditCloset(g, total, style, insights.personal))), createdAt };
    await saveInsights(db, user.id, { audit });
    return json(200, audit);
  }
  const shopping = { ...(await withImageFallback(garments, (g) => suggestPurchases(g, total, style, insights.personal))), createdAt };
  await saveInsights(db, user.id, { shopping });
  return json(200, shopping);
});

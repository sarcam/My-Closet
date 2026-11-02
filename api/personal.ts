import { bodyShape, type Measurements } from '../src/lib/body';
import type { PersonalAnalysis } from '../src/lib/types';
import { saveInsights } from '../server/closet';
import { assertOwnPath, authenticate, download, handle, HttpError, json, mimeOf } from '../server/common';
import { analyzeColorimetry, bodyAdvice } from '../server/personal';

/**
 * POST /api/personal  { photoPaths: string[], measurements }
 *
 * Colorimetría a partir de 1 a 4 fotos y tipo de cuerpo a partir de las
 * medidas (cualquiera de los dos puede faltar). Guarda el resultado en
 * profiles.insights.personal y lo devuelve.
 */

const num = (v: unknown, min: number, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10) / 10 : undefined;
};

export const POST = handle(async (request) => {
  const { db, user } = await authenticate(request);
  const body = (await request.json().catch(() => ({}))) as { photoPaths?: unknown; measurements?: Record<string, unknown> };
  const photoPaths = (Array.isArray(body.photoPaths) ? body.photoPaths : []).slice(0, 4).map((p) => assertOwnPath(user, p));
  const raw = body.measurements ?? {};
  const measurements: Measurements = {
    heightCm: num(raw.heightCm, 100, 230),
    shouldersCm: num(raw.shouldersCm, 60, 180),
    bustCm: num(raw.bustCm, 50, 200),
    waistCm: num(raw.waistCm, 40, 200),
    hipsCm: num(raw.hipsCm, 50, 200),
    weightKg: num(raw.weightKg, 30, 250),
  };
  if (!photoPaths.length && !measurements.bustCm)
    throw new HttpError(400, 'Sube al menos una foto o tus medidas para hacer el análisis.');
  if (!process.env.OPENAI_API_KEY) throw new HttpError(500, 'Falta OPENAI_API_KEY en el servidor.');

  const { data: profile } = await db.from('profiles').select('style, insights').maybeSingle();
  const style = profile?.style ?? {};
  const shape = bodyShape(measurements, style.wear);

  const [colorimetry, advice] = await Promise.all([
    photoPaths.length
      ? Promise.all(photoPaths.map(async (p) => ({ bytes: await download(db, p), mime: mimeOf(p) }))).then(analyzeColorimetry)
      : Promise.resolve(profile?.insights?.personal?.colorimetry),
    shape ? bodyAdvice(shape, measurements, style) : Promise.resolve(undefined),
  ]);

  const personal: PersonalAnalysis = {
    photoPaths: photoPaths.length ? photoPaths : (profile?.insights?.personal?.photoPaths ?? []),
    measurements,
    body: shape && advice ? { ...shape, ...advice } : undefined,
    colorimetry: colorimetry ?? undefined,
    updatedAt: new Date().toISOString(),
  };
  await saveInsights(db, user.id, { personal });
  return json(200, personal);
});

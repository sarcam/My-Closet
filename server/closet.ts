import type { SupabaseClient } from '@supabase/supabase-js';
import type { Insights, StyleProfile } from '../src/lib/types';
import { BUCKET } from './common';

/** Carga el clóset del usuario (con historial de uso y, si se pide, las fotos) para las funciones de IA. */

export type ClosetGarment = {
  id: string;
  name: string;
  category: string;
  color: string;
  styles: string[];
  seasons: string[];
  warmth: number;
  favorite: boolean;
  /** Días desde que se agregó al clóset. */
  ageDays: number;
  timesWorn: number;
  /** Días desde la última vez que se usó; null si nunca. */
  daysSinceWorn: number | null;
  /** URL firmada temporal de la foto: OpenAI la descarga directamente (la solicitud queda liviana). */
  imageUrl?: string;
};

type GarmentRow = {
  id: string;
  image_path: string;
  name: string;
  category: string;
  color: string;
  styles: string[];
  seasons: string[];
  warmth: number;
  favorite: boolean;
  created_at: string;
};

const DAY = 24 * 60 * 60 * 1000;
/** Lo justo para que OpenAI descargue las fotos durante la consulta. */
const IMAGE_URL_TTL = 15 * 60;

export async function loadCloset(
  db: SupabaseClient,
  opts: { images: boolean; max: number; season?: string | null },
): Promise<{ garments: ClosetGarment[]; total: number; style: StyleProfile; insights: Insights }> {
  const [{ data: rows, error }, { data: wears }, { data: profile }] = await Promise.all([
    db.from('garments').select('id, image_path, name, category, color, styles, seasons, warmth, favorite, created_at'),
    db.from('wear_log').select('garment_id, worn_on'),
    db.from('profiles').select('style, insights').maybeSingle(),
  ]);
  if (error) throw new Error(error.message);
  const all = (rows ?? []) as GarmentRow[];

  // Si el clóset es muy grande, priorizamos lo que sirve en la temporada y lo más reciente.
  const inSeason = (g: GarmentRow) => !opts.season || !g.seasons.length || g.seasons.includes(opts.season);
  const chosen = [...all]
    .sort((a, b) => Number(inSeason(b)) - Number(inSeason(a)) || Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, opts.max);

  const usage = new Map<string, { count: number; last: number }>();
  for (const w of (wears ?? []) as { garment_id: string; worn_on: string }[]) {
    const u = usage.get(w.garment_id) ?? { count: 0, last: 0 };
    u.count++;
    u.last = Math.max(u.last, Date.parse(`${w.worn_on}T12:00:00Z`));
    usage.set(w.garment_id, u);
  }

  // Sin foto, la IA se guía por la descripción de la prenda.
  const urls = new Map<string, string>();
  if (opts.images && chosen.length) {
    const { data } = await db.storage.from(BUCKET).createSignedUrls(chosen.map((g) => g.image_path), IMAGE_URL_TTL);
    for (const d of data ?? []) if (d.path && d.signedUrl) urls.set(d.path, d.signedUrl);
  }

  const now = Date.now();
  const garments = chosen.map((g): ClosetGarment => {
    const u = usage.get(g.id);
    return {
      id: g.id,
      name: g.name,
      category: g.category,
      color: g.color,
      styles: g.styles,
      seasons: g.seasons,
      warmth: g.warmth,
      favorite: g.favorite,
      ageDays: Math.max(0, Math.floor((now - Date.parse(g.created_at)) / DAY)),
      timesWorn: u?.count ?? 0,
      daysSinceWorn: u ? Math.max(0, Math.floor((now - u.last) / DAY)) : null,
      imageUrl: urls.get(g.image_path),
    };
  });

  return {
    garments,
    total: all.length,
    style: (profile?.style ?? {}) as StyleProfile,
    insights: (profile?.insights ?? {}) as Insights,
  };
}

/** Guarda una parte de los análisis (personal, auditoría o compras) sin pisar las demás. */
export async function saveInsights(db: SupabaseClient, userId: string, patch: Partial<Insights>) {
  const { data } = await db.from('profiles').select('insights').maybeSingle();
  const insights = { ...((data?.insights ?? {}) as Insights), ...patch };
  const { error } = await db
    .from('profiles')
    .upsert({ user_id: userId, insights, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  return insights;
}

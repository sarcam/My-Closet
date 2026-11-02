import type { Category, Garment } from './types';

export type Wear = { garmentId: string; wornOn: string /* YYYY-MM-DD */ };

export type GarmentUsage = {
  garment: Garment;
  count: number;
  lastWorn?: number;
  daysSince?: number;
  /** Días desde que la prenda se agregó al clóset. */
  ageDays: number;
};

export type ClosetStats = {
  totalGarments: number;
  wearsLast30: number;
  /** % de prendas usadas en los últimos 90 días. */
  activeShare: number;
  mostWorn: GarmentUsage[];
  /** Usadas alguna vez, pero no en los últimos ABANDONED_DAYS días. */
  abandoned: GarmentUsage[];
  /** Nunca usadas y con más de NEW_DAYS días en el clóset. */
  neverWorn: GarmentUsage[];
  byCategory: { category: Category; garments: number; wears: number }[];
  byColor: { color: string; garments: number }[];
};

const DAY = 24 * 60 * 60 * 1000;
export const ABANDONED_DAYS = 90;
export const NEW_DAYS = 14;

const dayStart = (iso: string) => Date.parse(`${iso}T12:00:00`);

export function computeStats(garments: Garment[], wears: Wear[], now = Date.now()): ClosetStats {
  const usage = new Map<string, GarmentUsage>(
    garments.map((g) => [g.id, { garment: g, count: 0, ageDays: Math.max(0, Math.floor((now - g.createdAt) / DAY)) }]),
  );
  let wearsLast30 = 0;
  for (const w of wears) {
    const u = usage.get(w.garmentId);
    if (!u) continue;
    const t = dayStart(w.wornOn);
    u.count++;
    if (!u.lastWorn || t > u.lastWorn) u.lastWorn = t;
    if (now - t <= 30 * DAY) wearsLast30++;
  }
  // Días calendario: comparamos contra el mediodía de hoy, igual que los registros.
  const today = new Date(now);
  today.setHours(12, 0, 0, 0);
  const all = [...usage.values()].map((u) => ({
    ...u,
    daysSince: u.lastWorn ? Math.max(0, Math.round((today.getTime() - u.lastWorn) / DAY)) : undefined,
  }));

  const active = all.filter((u) => u.daysSince !== undefined && u.daysSince <= ABANDONED_DAYS).length;

  const byCategory = new Map<Category, { category: Category; garments: number; wears: number }>();
  const byColor = new Map<string, number>();
  for (const u of all) {
    const c = byCategory.get(u.garment.category) ?? { category: u.garment.category, garments: 0, wears: 0 };
    c.garments++;
    c.wears += u.count;
    byCategory.set(u.garment.category, c);
    byColor.set(u.garment.color, (byColor.get(u.garment.color) ?? 0) + 1);
  }

  return {
    totalGarments: garments.length,
    wearsLast30,
    activeShare: garments.length ? Math.round((active / garments.length) * 100) : 0,
    mostWorn: all
      .filter((u) => u.count > 0)
      .sort((a, b) => b.count - a.count || (b.lastWorn ?? 0) - (a.lastWorn ?? 0))
      .slice(0, 5),
    abandoned: all
      .filter((u) => u.daysSince !== undefined && u.daysSince > ABANDONED_DAYS)
      .sort((a, b) => b.daysSince! - a.daysSince!),
    neverWorn: all
      .filter((u) => u.count === 0 && u.ageDays > NEW_DAYS)
      .sort((a, b) => a.garment.createdAt - b.garment.createdAt),
    byCategory: [...byCategory.values()].sort((a, b) => b.garments - a.garments),
    byColor: [...byColor.entries()].map(([color, n]) => ({ color, garments: n })).sort((a, b) => b.garments - a.garments),
  };
}

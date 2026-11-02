import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeStats } from '../stats';
import type { Garment } from '../types';

const NOW = Date.parse('2026-10-22T12:00:00');
const DAY = 24 * 60 * 60 * 1000;
const iso = (daysAgo: number) => new Date(NOW - daysAgo * DAY).toISOString().slice(0, 10);

let n = 0;
const g = (p: Partial<Garment> & Pick<Garment, 'category'>): Garment => ({
  id: `g${++n}`,
  imagePath: 'x',
  imageUri: '',
  name: p.category,
  color: 'black',
  styles: [],
  seasons: [],
  warmth: 2,
  favorite: false,
  createdAt: NOW - 200 * DAY,
  ...p,
});

test('cuenta usos, más usadas, abandonadas y nunca usadas', () => {
  const shirt = g({ category: 'top', color: 'white' });
  const jeans = g({ category: 'bottom', color: 'denim' });
  const coat = g({ category: 'outerwear' });
  const unworn = g({ category: 'shoes' });
  const brandNew = g({ category: 'accessory', createdAt: NOW - 3 * DAY });

  const s = computeStats(
    [shirt, jeans, coat, unworn, brandNew],
    [
      { garmentId: shirt.id, wornOn: iso(1) },
      { garmentId: shirt.id, wornOn: iso(10) },
      { garmentId: shirt.id, wornOn: iso(40) },
      { garmentId: jeans.id, wornOn: iso(2) },
      { garmentId: coat.id, wornOn: iso(150) },
      { garmentId: 'borrada', wornOn: iso(1) },
    ],
    NOW,
  );

  assert.equal(s.totalGarments, 5);
  assert.equal(s.wearsLast30, 3);
  assert.deepEqual(s.mostWorn.map((u) => [u.garment.id, u.count]), [
    [shirt.id, 3],
    [jeans.id, 1],
    [coat.id, 1],
  ]);
  assert.deepEqual(s.abandoned.map((u) => u.garment.id), [coat.id]);
  assert.equal(s.abandoned[0].daysSince, 150);
  assert.deepEqual(s.neverWorn.map((u) => u.garment.id), [unworn.id]);
  assert.equal(s.activeShare, 40);
  assert.equal(s.byCategory.find((c) => c.category === 'top')?.wears, 3);
  assert.equal(s.byColor[0].color, 'black');
});

test('clóset vacío', () => {
  const s = computeStats([], [], NOW);
  assert.equal(s.activeShare, 0);
  assert.equal(s.mostWorn.length, 0);
});

test('cuenta días calendario, no periodos de 24 horas', () => {
  const shirt = g({ category: 'top' });
  const earlyMorning = new Date('2026-10-22T03:00:00').getTime();
  const s = computeStats([shirt], [{ garmentId: shirt.id, wornOn: '2026-10-21' }], earlyMorning);
  assert.equal(s.mostWorn[0].daysSince, 1);
  const sameDay = computeStats([shirt], [{ garmentId: shirt.id, wornOn: '2026-10-22' }], new Date('2026-10-22T23:00:00').getTime());
  assert.equal(sameDay.mostWorn[0].daysSince, 0);
});

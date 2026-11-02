import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recommendOutfits, requiredWarmth, seasonFor } from '../recommend';
import type { Garment, WeatherSnapshot } from '../types';

let n = 0;
const g = (p: Partial<Garment> & Pick<Garment, 'category'>): Garment => ({
  id: `g${++n}`,
  imageUri: 'file://x.jpg',
  name: p.category,
  color: 'black',
  styles: ['casual'],
  seasons: [],
  warmth: 2,
  favorite: false,
  createdAt: 0,
  ...p,
});

const weather = (tempMax: number, tempMin: number, rain = 0): WeatherSnapshot => ({
  date: '2026-10-21',
  tempMax,
  tempMin,
  precipitationProbability: rain,
  weatherCode: 0,
  latitude: 6.2,
});

test('estaciones según hemisferio y trópico', () => {
  assert.equal(seasonFor(new Date('2026-07-15'), 40), 'summer');
  assert.equal(seasonFor(new Date('2026-07-15'), -34), 'winter');
  assert.equal(seasonFor(new Date('2026-07-15'), 6.2), null);
});

test('abrigo requerido según temperatura', () => {
  assert.equal(requiredWarmth({ event: 'casual', season: null, weather: weather(30, 22) }), 1);
  assert.equal(requiredWarmth({ event: 'casual', season: null, weather: weather(20, 12) }), 2);
  assert.equal(requiredWarmth({ event: 'casual', season: null, weather: weather(8, 2) }), 3);
});

test('filtra por evento y arma superior + inferior + zapatos', () => {
  const closet = [
    g({ category: 'top', color: 'white' }),
    g({ category: 'bottom', color: 'denim' }),
    g({ category: 'shoes' }),
    g({ category: 'top', styles: ['formal'] }),
  ];
  const { outfits } = recommendOutfits(closet, { event: 'casual', season: null });
  assert.equal(outfits.length, 1);
  assert.deepEqual(outfits[0].garmentIds.sort(), [closet[0].id, closet[1].id, closet[2].id].sort());
});

test('con lluvia exige chaqueta si la hay', () => {
  const closet = [g({ category: 'top' }), g({ category: 'bottom' }), g({ category: 'outerwear' })];
  const { outfits } = recommendOutfits(closet, { event: 'casual', season: null, weather: weather(20, 14, 80) });
  assert.ok(outfits.every((o) => o.garmentIds.includes(closet[2].id)));
});

test('prefiere prendas ligeras con calor', () => {
  const light = g({ category: 'top', warmth: 1 });
  const warm = g({ category: 'top', warmth: 3 });
  const closet = [warm, light, g({ category: 'bottom', warmth: 1 })];
  const { outfits } = recommendOutfits(closet, { event: 'casual', season: null, weather: weather(32, 24) });
  assert.ok(outfits[0].garmentIds.includes(light.id));
});

test('respeta la temporada de cada prenda', () => {
  const closet = [g({ category: 'dress', seasons: ['winter'] }), g({ category: 'dress', seasons: ['summer'] })];
  const { outfits } = recommendOutfits(closet, { event: 'casual', season: 'summer' });
  assert.deepEqual(outfits.map((o) => o.garmentIds), [[closet[1].id]]);
});

test('avisa cuando faltan prendas', () => {
  const { outfits, warnings } = recommendOutfits([g({ category: 'top' })], { event: 'casual', season: null });
  assert.equal(outfits.length, 0);
  assert.ok(warnings.length > 0);
});

test('evita combinar tres colores fuertes', () => {
  const closet = [
    g({ category: 'top', color: 'red' }),
    g({ category: 'top', color: 'white' }),
    g({ category: 'bottom', color: 'green' }),
    g({ category: 'shoes', color: 'yellow' }),
  ];
  const { outfits } = recommendOutfits(closet, { event: 'casual', season: null });
  assert.ok(outfits[0].garmentIds.includes(closet[1].id));
});

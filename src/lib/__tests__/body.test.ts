import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bodyShape } from '../body';

const shape = (bust: number, waist: number, hips: number, extra = {}, wear?: 'masculino' | 'femenino') =>
  bodyShape({ bustCm: bust, waistCm: waist, hipsCm: hips, ...extra }, wear)?.shape;

test('clasifica las siluetas clásicas', () => {
  assert.equal(shape(92, 64, 94), 'reloj_de_arena');
  assert.equal(shape(86, 70, 102), 'triangulo');
  assert.equal(shape(104, 80, 92), 'triangulo_invertido');
  assert.equal(shape(90, 78, 92), 'rectangulo');
  assert.equal(shape(100, 104, 102), 'ovalo');
});

test('usa los hombros para la parte superior y etiquetas masculinas', () => {
  assert.equal(shape(96, 82, 96, { shouldersCm: 120 }), 'triangulo_invertido');
  assert.equal(shape(100, 84, 94, {}, 'masculino'), 'trapecio');
  assert.equal(shape(100, 72, 98, {}, 'masculino'), 'trapecio');
});

test('sin medidas mínimas no hay resultado', () => {
  assert.equal(bodyShape({ bustCm: 90, hipsCm: 95 }), null);
  assert.equal(bodyShape({ bustCm: 90, waistCm: 0, hipsCm: 95 }), null);
});

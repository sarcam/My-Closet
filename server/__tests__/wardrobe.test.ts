import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sanitizeAudit, sanitizeShopping } from '../wardrobe';

test('auditoría: ids válidos, sin repetir, motivos conocidos y primero las que salen', () => {
  const r = sanitizeAudit(
    {
      summary: ' Mucho negro ',
      items: [
        { garment_id: 'a', verdict: 'revisar', reasons: ['colorimetria', 'inventado'], explanation: 'x' },
        { garment_id: 'b', verdict: 'sacar', reasons: ['poco_uso'], explanation: 'y' },
        { garment_id: 'b', verdict: 'revisar', reasons: [], explanation: 'dup' },
        { garment_id: 'zzz', verdict: 'sacar', reasons: [], explanation: 'no existe' },
      ],
    },
    new Set(['a', 'b']),
  );
  assert.equal(r.summary, 'Mucho negro');
  assert.deepEqual(r.items.map((i) => [i.garmentId, i.verdict]), [
    ['b', 'sacar'],
    ['a', 'revisar'],
  ]);
  assert.deepEqual(r.items[1].reasons, ['colorimetria']);
});

test('compras: categoría válida, hex válido, combina solo con prendas reales, ordenado por prioridad', () => {
  const r = sanitizeShopping(
    {
      summary: 's',
      items: [
        { name: 'Blazer', category: 'outerwear', color_name: 'Camel', hex: '#c19a6b', why: 'w', priority: 'media', pairs_with: ['a', 'x'] },
        { name: 'Jean', category: 'bottom', color_name: 'Índigo', hex: 'azul', why: 'w', priority: 'alta', pairs_with: [] },
        { name: 'Cosa', category: 'nave', color_name: '', hex: '#000000', why: '', priority: 'alta', pairs_with: [] },
      ],
    },
    new Set(['a']),
  );
  assert.deepEqual(r.items.map((i) => i.name), ['Jean', 'Blazer']);
  assert.equal(r.items[0].hex, '#B0B0B0');
  assert.equal(r.items[1].hex, '#C19A6B');
  assert.deepEqual(r.items[1].pairsWith, ['a']);
});

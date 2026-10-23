import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sanitizeResult } from '../stylist';

test('descarta ids inventados, repetidos y looks vacíos', () => {
  const r = sanitizeResult(
    {
      dress_code: ' Cóctel de día ',
      looks: [
        { title: 'Uno', garment_ids: ['a', 'b', 'a', 'zzz'], why: 'x', tips: [' t1 ', ''], avoid: 'y' },
        { title: 'Vacío', garment_ids: ['zzz'], why: '', tips: [], avoid: '' },
      ],
      missing: [{ item: ' Blazer beige ', why: 'para elevar' }, { item: '', why: 'nada' }],
    },
    new Set(['a', 'b', 'c']),
  );
  assert.equal(r.dressCode, 'Cóctel de día');
  assert.equal(r.looks.length, 1);
  assert.deepEqual(r.looks[0].garmentIds, ['a', 'b']);
  assert.deepEqual(r.looks[0].tips, ['t1']);
  assert.deepEqual(r.missing, [{ item: 'Blazer beige', why: 'para elevar' }]);
});

test('respuesta vacía no rompe', () => {
  assert.deepEqual(sanitizeResult(null, new Set()), { dressCode: '', looks: [], missing: [] });
});

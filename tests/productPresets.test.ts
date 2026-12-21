import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_WAX_INVENTORY, INITIAL_SESSIONS } from '../db';
import { productPresets } from '../src/lib/productPresets';

test('a structure test offers structures, with the ones used before first', () => {
  const presets = productPresets('Structure', DEFAULT_WAX_INVENTORY, INITIAL_SESSIONS, 'no');
  assert.ok(presets[0].startsWith('Lineær'));
  assert.ok(presets.includes('Uten struktur'));
  assert.ok(!presets.includes('Klister'));
});

test('a glide wax test keeps custom products and leaves out kick wax', () => {
  const presets = productPresets('Paraffin', [...DEFAULT_WAX_INVENTORY, 'Min blanding'], [], 'no');
  assert.deepEqual(presets, ['Glider kald', 'Glider middels', 'Glider varm', 'Min blanding']);
});

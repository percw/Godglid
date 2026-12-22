import test from 'node:test';
import assert from 'node:assert/strict';
import { soloResult, soloRunsPlanned, soloSkiAt } from '../src/lib/soloTest';

const skiIds = ['A', 'B', 'C'];

test('every second round runs in reverse order', () => {
  assert.equal(Array.from({ length: 9 }, (_, i) => soloSkiAt(skiIds, i)).join(''), 'ABCCBAABC');
});

test('snow that steadily gets faster does not change the gaps', () => {
  const glide: Record<string, number> = { A: 40, B: 41, C: 39.5 };
  const lengths = Array.from({ length: 6 }, (_, i) => glide[soloSkiAt(skiIds, i)] + i * 0.8);
  const { standings } = soloResult({ skiIds, lengths })!;
  assert.deepEqual(standings.map((s) => [s.ski_id, s.diff_cm]), [['B', 0], ['A', 100], ['C', 150]]);
});

test('a result needs both directions', () => {
  assert.equal(soloResult({ skiIds, lengths: [40, 41, 39] }), null);
  assert.equal(soloResult({ skiIds, lengths: [] }), null);
  assert.equal(soloRunsPlanned({ skiIds, lengths: [] }), 6);
  assert.equal(soloRunsPlanned({ skiIds, lengths: [1, 2, 3, 4, 5, 6] }), 6);
  assert.equal(soloRunsPlanned({ skiIds, lengths: [1, 2, 3, 4, 5, 6, 7] }), 12);
});

test('a lead smaller than the variation is not called clear', () => {
  const two = ['A', 'B'];
  assert.equal(soloResult({ skiIds: two, lengths: [40, 40.3, 39.2, 40.4] })!.clear, false);
  assert.equal(soloResult({ skiIds: two, lengths: [42, 40, 40.1, 42.1] })!.clear, true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { soloResult, soloRunsPlanned, soloIdAt } from '../src/lib/soloTest';

const ids = ['A', 'B', 'C'];

test('every second round runs in reverse order', () => {
  assert.equal(Array.from({ length: 9 }, (_, i) => soloIdAt(ids, i)).join(''), 'ABCCBAABC');
});

test('snow that steadily gets faster does not change the gaps', () => {
  const glide: Record<string, number> = { A: 40, B: 41, C: 39.5 };
  const lengths = Array.from({ length: 6 }, (_, i) => glide[soloIdAt(ids, i)] + i * 0.8);
  const { standings } = soloResult({ ids, lengths })!;
  assert.deepEqual(standings.map((s) => [s.id, s.diff_cm]), [['B', 0], ['A', 100], ['C', 150]]);
});

test('a result needs both directions', () => {
  assert.equal(soloResult({ ids, lengths: [40, 41, 39] }), null);
  assert.equal(soloResult({ ids, lengths: [] }), null);
  assert.equal(soloRunsPlanned(ids, 0), 6);
  assert.equal(soloRunsPlanned(ids, 6), 6);
  assert.equal(soloRunsPlanned(ids, 7), 12);
});

test('a lead smaller than the variation is not called clear', () => {
  const two = ['A', 'B'];
  assert.equal(soloResult({ ids: two, lengths: [40, 40.3, 39.2, 40.4] })!.clear, false);
  assert.equal(soloResult({ ids: two, lengths: [42, 40, 40.1, 42.1] })!.clear, true);
});

test('a zero test takes away the head start a pair had before the product went on', () => {
  const run = (glide: Record<string, number>) => Array.from({ length: 6 }, (_, i) => glide[soloIdAt(ids, i)]);
  const before = run({ A: 41, B: 40, C: 40 });
  const lengths = run({ A: 41.5, B: 41.2, C: 40 });
  assert.equal(soloResult({ ids, lengths })!.standings[0].id, 'A');
  assert.deepEqual(
    soloResult({ ids, lengths, before })!.standings.map((s) => [s.id, s.diff_cm]),
    [['B', 0], ['A', 70], ['C', 120]]
  );
  assert.equal(soloResult({ ids, lengths, before: before.slice(1) }), null);
});

test('variation in the zero test makes the result less certain', () => {
  const two = ['A', 'B'];
  const lengths = [42, 40, 40.1, 42.1];
  assert.equal(soloResult({ ids: two, lengths, before: [40, 40, 40, 40] })!.clear, true);
  assert.equal(soloResult({ ids: two, lengths, before: [38, 42, 38, 42] })!.clear, false);
});

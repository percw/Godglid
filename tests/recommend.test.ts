import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INITIAL_SESSIONS, INITIAL_SKIS } from '../db';
import { knockoutResults, knockoutRounds, setEntrants, setRunWinner } from '../src/lib/knockout';
import {
  bestKickWax,
  recommendAcross,
  recommendGlide,
  recommendKick,
  recommendProduct,
  suggestNextTest,
} from '../src/lib/recommend';
import type { TestSession } from '../types';

const skis = INITIAL_SKIS;
const glide = (id: string, temp: number, gaps: Record<string, number>): TestSession => ({
  ...INITIAL_SESSIONS[0],
  id,
  protocol: 'Glide',
  session_type: 'Fleet',
  air_temp: temp,
  results: Object.entries(gaps).map(([ski_id, diff_cm], i) => ({ id: `${id}${i}`, ski_id, diff_cm, rank: i + 1 })),
});

test('the recommended pair follows the temperature', () => {
  assert.equal(recommendGlide(skis, INITIAL_SESSIONS, 'Skate', -14)!.best.id, 'S1');
  assert.equal(recommendGlide(skis, INITIAL_SESSIONS, 'Skate', -6)!.best.id, 'S3');
  assert.equal(recommendGlide(skis, INITIAL_SESSIONS, 'Skate', 1)!.best.id, 'S6');
});

test('beating strong pairs counts for more than beating weak ones', () => {
  const sessions = [
    glide('a', -5, { S1: 0, S2: 40 }),
    glide('b', -5, { S3: 0, S1: 20 }),
    glide('c', -5, { S4: 0, S2: 5 }),
  ];
  const ranking = recommendGlide(skis, sessions, 'Skate', -5)!.ranking.map((c) => c.id);
  assert.deepEqual(ranking, ['S3', 'S1', 'S4', 'S2']);
});

test('one test, or tests in other weather, never gives a sure answer', () => {
  assert.notEqual(recommendGlide(skis, [glide('a', -5, { S1: 0, S2: 80 })], 'Skate', -5)!.certainty, 'sure');
  const cold = ['a', 'b', 'c'].map((id) => glide(id, -20, { S1: 0, S2: 80 }));
  assert.equal(recommendGlide(skis, cold, 'Skate', 0)!.certainty, 'unsure');
  assert.equal(recommendGlide(skis, cold, 'Skate', -20)!.certainty, 'sure');
});

test('kick, structure and wax are answered from their own tests', () => {
  assert.equal(recommendKick(skis, INITIAL_SESSIONS, -5)!.best.id, 'K3');
  assert.equal(recommendProduct(INITIAL_SESSIONS, 'Structure', -5)!.best.id, 'Lineær 0,5 mm');
  assert.deepEqual(bestKickWax(INITIAL_SESSIONS, -7)!.layers, ['Grunnvoks', 'Festevoks kald']);
  assert.equal(bestKickWax(INITIAL_SESSIONS, -30), null);
  assert.equal(recommendGlide(skis, [], 'Skate', -5), null);
});

test('the next test covers untested pairs first, then close rivals', () => {
  const some = recommendGlide(skis, [glide('a', -5, { S1: 0, S2: 5 })], 'Skate', -5);
  assert.deepEqual(suggestNextTest(skis, 'Skate', some), { skiIds: ['S1', 'S3', 'S4', 'S5'], reason: 'untested' });
  const two = skis.filter((s) => ['S1', 'S2'].includes(s.id));
  assert.deepEqual(suggestNextTest(two, 'Skate', some), { skiIds: ['S1', 'S2'], reason: 'close' });
});

test('knockout gaps are summed along the runs', () => {
  const state = {
    slots: ['A', 'B', 'C', 'D'],
    winners: { r1_0: 'A', r1_1: 'C', r2_0: 'C' },
    gaps: { r1_0: 10, r1_1: 30, r2_0: 5 },
  };
  assert.deepEqual(
    knockoutResults(state)!.map((r) => [r.ski_id, r.diff_cm, r.rank]),
    [['C', 0, 1], ['A', 5, 2], ['B', 15, 3], ['D', 30, 4]]
  );
  assert.equal(knockoutResults({ ...state, winners: { r1_0: 'A', r1_1: 'C' } }), null);
  // Swapping a pair after the round was decided must not leave the old winner in the final
  assert.equal(knockoutResults({ ...state, slots: ['A', 'B', 'E', 'D'] }), null);
});

test('any number of pairs can meet in duels, and nobody rests twice in a row', () => {
  for (let n = 2; n <= 9; n++) {
    let state = { slots: Array.from({ length: n }, (_, i) => `P${i}`), winners: {}, gaps: {} };
    let duels = 0;
    for (;;) {
      const next = knockoutRounds(state).flat().find((m) => !m.winner);
      if (!next) break;
      assert.ok(next.a && next.b);
      state = setRunWinner(state, next.id, next.b);
      duels++;
    }
    assert.equal(duels, n - 1);
    assert.equal(knockoutResults(state)!.length, n);
  }
  const five = knockoutRounds({ slots: ['A', 'B', 'C', 'D', 'E'], winners: { r1_0: 'A', r1_1: 'C' }, gaps: {} });
  assert.deepEqual(five[1].map((m) => [m.a, m.b]), [['E', 'A']]);
});

test('correcting a duel only drops the later duels it changes', () => {
  const state = {
    slots: ['A', 'B', 'C', 'D'],
    winners: { r1_0: 'A', r1_1: 'C', r2_0: 'C' },
    gaps: { r1_0: 10, r1_1: 30, r2_0: 5 },
  };
  const corrected = setRunWinner(state, 'r1_0', 'B');
  assert.deepEqual(corrected.winners, { r1_0: 'B', r1_1: 'C' });
  assert.equal(corrected.gaps.r1_1, 30);
  // A fifth pair moves everyone in round 2, but round 1 stands
  assert.deepEqual(setEntrants(state, ['A', 'B', 'C', 'D', 'E']).winners, { r1_0: 'A', r1_1: 'C' });
  assert.deepEqual(setEntrants(state, ['A', 'B', 'C']).winners, { r1_0: 'A' });
});

test('brands are compared across owners, and few pairs are never called certain', () => {
  const pair = (id: string, brand: string, owner_id: string) => ({ ...skis[0], id, brand, owner_id, technique: 'Skate' as const });
  const park = ['A', 'B', 'C'].flatMap((o, i) => [pair(`f${i}`, 'Fischer', o), pair(`m${i}`, i ? 'Madshus' : 'madshus ', o)]);
  const tests = [0, 1, 2].map((i) => glide(`g${i}`, -5, { [`f${i}`]: 0, [`m${(i + 1) % 3}`]: 25 }));
  const all = recommendAcross('brand', park, tests, 'Skate', -5)!;
  assert.deepEqual(all.ranking.map((c) => [c.id.toLowerCase(), c.pairs, c.tests]), [['fischer', 3, 3], ['madshus', 3, 3]]);
  assert.notEqual(all.certainty, 'unsure');
  // The same pairs again and again say something about the pairs, not the brand
  const same = [1, 2, 3, 4].map((i) => glide(`s${i}`, -5, { f0: 0, m0: 25 }));
  assert.equal(recommendAcross('brand', park, same, 'Skate', -5)!.certainty, 'unsure');
  // Pairs of one brand only cannot be compared by brand
  assert.equal(recommendAcross('brand', park, [glide('x', -5, { f0: 0, f1: 9 })], 'Skate', -5), null);
});

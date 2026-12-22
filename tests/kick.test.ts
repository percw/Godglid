import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeFleetElo, computeFleetAuthority, computeKickRanking } from '../src/lib/analyticsEngine';
import { recommendKickWax } from '../src/lib/recommend';
import type { Ski, TestResult, TestSession } from '../types';

const ski = (id: string): Ski => ({
  id,
  owner_id: 'a1',
  brand: 'Test',
  model: '',
  technique: 'Classic',
  construction: 'Universal',
  grind: '',
  structure: '',
  is_active: true,
  created_at: '2026-01-01',
});

const session = (id: string, protocol: 'Glide' | 'Kick', results: Partial<TestResult>[]): TestSession => ({
  id,
  date: '2026-01-10',
  location: 'Test',
  session_type: 'Fleet',
  test_mode: 'Hardware',
  protocol,
  air_temp: -5,
  snow_temp: -6,
  humidity: 80,
  snow_type: 'Old',
  grain_shape: null,
  track_state: null,
  notes: '',
  results: results.map((r, i) => ({ id: `${id}-${i}`, rank: i + 1, diff_cm: 0, ...r })),
});

const skis = [ski('grippy'), ski('fast')];
const kick = session('k1', 'Kick', [
  { ski_id: 'grippy', kick_score: 9, glide_score: 5 },
  { ski_id: 'fast', kick_score: 4, glide_score: 9 },
]);
const glide = session('g1', 'Glide', [{ ski_id: 'fast' }, { ski_id: 'grippy', diff_cm: 60 }]);

test('kick tests do not change the glide ranking', () => {
  assert.deepEqual(computeFleetElo(skis, [glide, kick]), computeFleetElo(skis, [glide]));
  assert.deepEqual(computeFleetAuthority(skis, [glide, kick]), computeFleetAuthority(skis, [glide]));
});

test('kick ranking uses kick scores and ignores glide tests', () => {
  const ranking = computeKickRanking(skis, [glide, kick]);
  assert.deepEqual(ranking.map((m) => [m.ski.id, m.tests, m.avgKick]), [
    ['grippy', 1, 9],
    ['fast', 1, 4],
  ]);
});

test('results without a kick score are left out', () => {
  assert.deepEqual(
    computeKickRanking(skis, [session('k2', 'Kick', [{ ski_id: 'grippy' }, { ski_id: 'fast', kick_score: 8 }])]),
    []
  );
});

test('kick waxes are ranked, and one pair is not enough to trust a wax', () => {
  const wax = (id: string, blueSki: string, redSki: string) =>
    session(id, 'Kick', [
      { ski_id: blueSki, kick_score: 9, kick_top: 'Blue' },
      { ski_id: redSki, kick_score: 5, kick_top: ' Red ' },
    ]);
  const swapped = recommendKickWax([wax('a', 'grippy', 'fast'), wax('b', 'fast', 'grippy'), wax('c', 'fast', 'grippy')], -5)!;
  assert.deepEqual([swapped.best.id, swapped.runnerUp?.id, swapped.certainty], ['Blue', 'Red', 'sure']);
  const samePairs = recommendKickWax([wax('a', 'grippy', 'fast'), wax('b', 'grippy', 'fast'), wax('c', 'grippy', 'fast')], -5)!;
  assert.equal(samePairs.certainty, 'unsure');
});

test('the same kick wax on every pair says nothing about the wax', () => {
  const same = session('s', 'Kick', [
    { ski_id: 'grippy', kick_score: 9, kick_top: 'Blue' },
    { ski_id: 'fast', kick_score: 4, kick_top: 'Blue' },
  ]);
  assert.equal(recommendKickWax([same], -5), null);
});

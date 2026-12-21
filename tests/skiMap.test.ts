import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INITIAL_SESSIONS, INITIAL_SKIS } from '../db';
import { buildSkiMap, filledColumns } from '../src/lib/skiMap';
import type { TestSession } from '../types';

const glide = (id: string, temp: number, results: Record<string, number>): TestSession => ({
  ...INITIAL_SESSIONS[0],
  id,
  protocol: 'Glide',
  session_type: 'Fleet',
  air_temp: temp,
  results: Object.entries(results).map(([ski_id, diff_cm], i) => ({ id: `${id}${i}`, ski_id, diff_cm, rank: i + 1 })),
});

test('the map names a pair only near temperatures that were tested', () => {
  const rows = buildSkiMap(INITIAL_SKIS, [1, 2, 3].map((n) => glide(`t${n}`, -6, { S1: 0, S2: 40 })));
  const at = (temp: number) => rows.find((r) => r.temp === temp)!.skate;
  assert.deepEqual(at(-6), { id: 'S1', unsure: false });
  assert.equal(at(-20), null);
  assert.deepEqual(filledColumns(rows), ['skate']);
});

test('one test is marked as unsure, and no tests give an empty map', () => {
  const rows = buildSkiMap(INITIAL_SKIS, [glide('t', -6, { S1: 0, S2: 5 })]);
  assert.equal(rows.find((r) => r.temp === -6)!.skate!.unsure, true);
  assert.deepEqual(filledColumns(buildSkiMap(INITIAL_SKIS, [])), []);
});

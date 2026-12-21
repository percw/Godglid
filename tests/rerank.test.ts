import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INITIAL_SESSIONS } from '../db';
import { rerank } from '../src/lib/rerank';
import type { TestResult, TestSession } from '../types';

const make = (protocol: 'Glide' | 'Kick', results: Partial<TestResult>[]): TestSession => ({
  ...INITIAL_SESSIONS[0],
  session_type: 'Fleet',
  protocol,
  results: results.map((r, i) => ({ id: `r${i}`, rank: i + 1, diff_cm: 0, ...r })),
});
const summary = (s: TestSession) => s.results.map((r) => [r.ski_id, r.rank, r.diff_cm]);

test('corrected cm give a new winner at 0 cm', () => {
  const fixed = rerank(make('Glide', [{ ski_id: 'A', diff_cm: 20 }, { ski_id: 'B', diff_cm: 5 }, { ski_id: 'C', diff_cm: 5 }]));
  assert.deepEqual(summary(fixed), [['B', 1, 0], ['C', 2, 0], ['A', 3, 15]]);
});

test('kick tests are ordered by kick, then glide', () => {
  const fixed = rerank(
    make('Kick', [{ ski_id: 'A', kick_score: 6 }, { ski_id: 'B', kick_score: 9, glide_score: 4 }, { ski_id: 'C', kick_score: 9, glide_score: 7 }])
  );
  assert.deepEqual(fixed.results.map((r) => r.ski_id), ['C', 'B', 'A']);
});

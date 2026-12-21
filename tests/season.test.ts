import test from 'node:test';
import assert from 'node:assert/strict';
import type { TestSession } from '../types';
import { seasonStartYear, summarizeSeason } from '../src/lib/season';

const glide = (date: string, location: string, air: number | null, gaps: Record<string, number>): TestSession =>
  ({
    id: date + location,
    date,
    location,
    session_type: 'Fleet',
    protocol: 'Glide',
    air_temp: air,
    snow_temp: null,
    results: Object.entries(gaps).map(([ski_id, diff_cm], i) => ({ id: ski_id, ski_id, diff_cm, rank: i + 1 })),
  }) as unknown as TestSession;

test('a season runs from July to June', () => {
  assert.equal(seasonStartYear('2026-12-21'), 2026);
  assert.equal(seasonStartYear('2027-03-01'), 2026);
  assert.equal(seasonStartYear('2027-07-01'), 2027);
});

test('season summary counts only the newest season', () => {
  const summary = summarizeSeason([
    glide('2026-02-01', 'Gammel', -25, { A: 0, B: 1 }),
    glide('2026-12-01', 'Skogen', -4, { A: 0, B: 10 }),
    glide('2027-01-05', 'skogen ', -12, { B: 0, A: 5, C: 30 }),
    glide('2027-01-09', 'Fjellet', null, { A: 0, C: 20 }),
  ])!;
  assert.equal(summary.tests, 3);
  assert.equal(summary.pairs, 3);
  assert.equal(summary.places, 2);
  assert.deepEqual(summary.coldest, { temp: -12, location: 'skogen ' });
  assert.deepEqual(summary.topSki, { id: 'A', wins: 2, tests: 3 });
  assert.deepEqual(summary.closest, { winner: 'B', loser: 'A', gapCm: 5 });
});

test('a tie is nobody\'s win, and no tests give no season', () => {
  const summary = summarizeSeason([glide('2026-12-01', 'Skogen', -4, { A: 0, B: 0 })])!;
  assert.equal(summary.topSki, null);
  assert.equal(summary.closest, null);
  assert.equal(summarizeSeason([]), null);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { acrossTests, compareEntries, gapFromTimes, glideOutMetres, parseEntries, type ReferenceTest } from '../src/lib/comparability';
import { buildFindings } from '../src/lib/findings';
import { OPEN_TESTS } from '../src/lib/openTests';

const make = (part: Partial<ReferenceTest>): ReferenceTest => ({
  id: 't', title: 't', kind: 'Glide', measure: 'cm', entries: [], ...part,
});

test('measured cm stay as measured, and the best one is the zero point', () => {
  const rows = compareEntries(make({ glideM: 50, entries: [{ name: 'B', value: 30 }, { name: 'A', value: 5 }] }));
  assert.deepEqual(rows.map((r) => [r.entry.name, r.place, r.beaten]), [['A', 1, 100], ['B', 2, 0]]);
  assert.deepEqual(rows[1].distance, { low: 25, high: 25, basis: 'measured' });
  assert.deepEqual(rows[1].percent, { low: 0.5, high: 0.5 });
});

test('the time estimate contains the true gap for any start speed', () => {
  const metres = 40;
  const best = 7.33;
  const other = 7.64;
  const { low, high } = gapFromTimes(best, other, metres);
  for (const share of [0, 0.25, 0.5, 0.75, 1]) {
    const start = (share * metres) / best;
    const acceleration = (2 * (metres - start * other)) / other ** 2;
    const gap = (metres - (start * best + (acceleration * best ** 2) / 2)) * 100;
    assert.ok(gap >= low - 1e-9 && gap <= high + 1e-9, `${gap} outside ${low} to ${high}`);
  }
});

test('the glide-out formula matches a step by step simulation', () => {
  let speed = 5;
  let metres = 0;
  const step = 0.0005;
  while (speed > 0) {
    metres += speed * step;
    speed -= (0.03 * 9.81 + (0.5 * 1.3 * 0.35 * speed ** 2) / 80) * step;
  }
  assert.ok(Math.abs(metres - glideOutMetres(0.03)) < 0.05);
});

test('rankings, scores and grip tests never get a distance', () => {
  const entries = [{ name: 'A', value: 1 }, { name: 'B', value: 2 }];
  for (const part of [{ measure: 'rank' }, { measure: 'score' }, { kind: 'Kick', measure: 'cm' }, { measure: 'seconds' }] as const) {
    assert.ok(compareEntries(make({ ...part, entries })).every((r) => r.distance === null));
  }
  assert.equal(compareEntries(make({ measure: 'score', entries }))[0].entry.name, 'B');
});

test('ties share the place and count as half', () => {
  const rows = compareEntries(make({ entries: [{ name: 'A', value: 0 }, { name: 'B', value: 0 }, { name: 'C', value: 9 }] }));
  assert.deepEqual(rows.map((r) => [r.place, r.beaten]), [[1, 75], [1, 75], [3, 0]]);
});

test('in Oberhof only the fine structure is clearly behind the best', () => {
  const rows = compareEntries(OPEN_TESTS.find((t) => t.id === 'oberhof-2021')!);
  assert.deepEqual(rows.map((r) => r.clear), [null, false, false, false, true]);
});

test('only products in two or more tests are compared across tests', () => {
  const a = make({ entries: [{ name: 'Rex', value: 0 }, { name: 'Swix', value: 5 }] });
  const b = make({ measure: 'rank', entries: [{ name: 'rex ', value: 1 }, { name: 'Rode', value: 2 }] });
  assert.deepEqual(acrossTests([a, b]), [{ name: 'Rex', beaten: 100, tests: 2 }]);
});

test('pasted lines are read, and unclear lines are reported', () => {
  const { entries, unread } = parseEntries('1. Rex NF21 0\nSwix PS6: +12,5 cm\nRode;30\nStar\n', 'cm');
  assert.deepEqual(entries, [{ name: 'Rex NF21', value: 0 }, { name: 'Swix PS6', value: 12.5 }, { name: 'Rode', value: 30 }]);
  assert.deepEqual(unread, ['Star']);
  assert.deepEqual(parseEntries('1. Swix V30\n2. Rode', 'rank').entries, [{ name: 'Swix V30', value: 1 }, { name: 'Rode', value: 2 }]);
});

test('an equals sign ties a line with the one above', () => {
  assert.deepEqual(parseEntries('A\nB\n= C\nD', 'rank').entries.map((e) => e.value), [1, 2, 2, 4]);
});

test('the findings follow from the published tables', () => {
  const text = Object.fromEntries(buildFindings().map((f) => [f.testId, f.text.no]));
  assert.match(text['silicone-wet-5'], /23 % mer .* 8 % mindre/);
  assert.match(text['silicone-dry-10'], /24 % høyere på våt snø, mot 5 %/);
  assert.match(text['oberhof-2021'], /1,6 til 3,2 meter/);
  assert.match(text['grip-wax-glide-2025'], /2,6 %/);
});

test('every open test has a source and an open licence', () => {
  assert.ok(OPEN_TESTS.every((t) => t.source?.url.startsWith('https://') && t.source.licence?.startsWith('CC BY')));
});

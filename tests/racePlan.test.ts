import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INITIAL_SESSIONS, INITIAL_SKIS } from '../db';
import { buildRacePlan, racePlanText } from '../src/lib/racePlan';
import { readScannedTable, unknownPairs } from '../src/lib/scannedTables';
import { pickDailyForecast, type VenueForecastResponse } from '../src/lib/weatherService';

const request = { venue: 'Sjusjøen', date: '2027-01-09', start: '10:00', airTemp: -6, technique: 'Skate' as const };

test('a race plan packs the best pairs with wax and structure from the tests', () => {
  const plan = buildRacePlan(INITIAL_SKIS, INITIAL_SESSIONS, request, 'no');
  assert.equal(plan.items.length, 3);
  assert.equal(plan.items[0].ski_id, 'S3');
  assert.equal(plan.items[0].wax_note, 'Topping varm');
  assert.equal(plan.items[0].structure_note, 'Lineær 0,5 mm');
  const text = racePlanText(plan, INITIAL_SKIS, 'no').split('\n');
  assert.deepEqual(text.slice(0, 3), [
    'Sjusjøen 10:00, 9.1.2027',
    'Start 10:00, ventet −6 °C i lufta',
    '1. #S3: Topping varm, Lineær 0,5 mm',
  ]);
});

test('kick wax is only in the plan for classic', () => {
  const classic = buildRacePlan(INITIAL_SKIS, INITIAL_SESSIONS, { ...request, technique: 'Classic' }, 'no');
  assert.match(classic.items[0].wax_note!, /Festevoks/);
  assert.deepEqual(buildRacePlan(INITIAL_SKIS, [], request, 'no').items, []);
});

test('scanned tables become separate tests, and new pairs are listed once', () => {
  const fleet = { category: 'Fleet', rows: [{ rank: 2, ski_id: '99', diff_cm: 10 }, { rank: 1, ski_id: 'S1', diff_cm: 0 }] };
  const structure = { category: 'Struktur', rows: [{ rank: 1, bib: '1', product_name: 'Fin', diff_cm: 0 }] };
  assert.deepEqual(readScannedTable(fleet, INITIAL_SKIS).results.map((r) => r.ski_id), ['S1', '99']);
  const read = readScannedTable(structure, INITIAL_SKIS, 1);
  assert.deepEqual([read.isProduct, read.category], [true, 'Structure']);
  assert.deepEqual(unknownPairs([fleet, fleet, structure], INITIAL_SKIS), ['99']);
});

test('start times that have passed are left out', () => {
  const slots = ['08:00', '10:00', '12:00'].map((hourLabel, i) => ({
    hourLabel,
    isoTime: `2027-01-09T${hourLabel}`,
    airTemp: -8 + i,
  }));
  const days = [{ dateKey: '2027-01-09', totalSnowCm: 0, slots }] as unknown as VenueForecastResponse['days'];
  const [day] = pickDailyForecast(days, '2027-01-09T09:00');
  assert.deepEqual(day.hours, [{ label: '10:00', airTemp: -7 }, { label: '12:00', airTemp: -6 }]);
});

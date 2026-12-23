import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildAnonymizedCommunityPayload } from '../src/lib/communityService';
import { buildInsight, findReversals, fromCommunity, fromReference, productKey, wantedTest, type EvidenceTest } from '../src/lib/evidence';
import { OPEN_TESTS } from '../src/lib/openTests';
import type { CommunityTest, TestSession } from '../types';

let id = 0;
const shared = (by: string, cm: Record<string, number>, extra: Partial<CommunityTest> = {}): CommunityTest => ({
  id: `t${id++}`, contributorUid: by, contributorAlias: by, region: '', location: 'Sted', date: '2027-01-01',
  sessionType: 'Product', productCategory: 'Paraffin', protocol: 'Glide', technique: 'Skate', isBlindTest: false,
  airTemp: -4, snowTemp: null, humidity: null, snowType: 'New', winningLabel: '', visibility: 'community',
  entries: Object.entries(cm).map(([label, diffCm], i) => ({ rank: i + 1, label, diffCm })),
  ...extra,
});
const use = (tests: CommunityTest[]) => tests.map(fromCommunity).filter((t): t is EvidenceTest => t !== null);
const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
const open = OPEN_TESTS.map((t) => fromReference(t, 'published')).filter((t): t is EvidenceTest => t !== null);

test('the same product gets one key, different products do not', () => {
  assert.equal(productKey('Rex NF21 Blue'), productKey('rex  nf21, blå'));
  assert.equal(productKey('Lineær, fin'), productKey('Fine linear'));
  assert.equal(productKey('Krysset'), productKey('Cross-hatched'));
  assert.notEqual(productKey('HP05'), productKey('HP06'));
});

test('one test never names a winner, however big the gap was', () => {
  const insight = buildInsight(use([shared('p0', { A: 0, B: 300 })]), 'Paraffin', 'middle');
  assert.equal(insight.level, 'thin');
  assert.equal(insight.ranking[0].name, 'A');
});

test('one busy person does not decide', () => {
  const busy = Array.from({ length: 40 }, () => shared('p0', { A: 0, B: 20 }));
  assert.equal(buildInsight(use(busy), 'Paraffin', 'middle').level, 'thin');
  const withTwoMore = [...busy, shared('p1', { A: 0, B: 5 }), shared('p2', { A: 0, B: 5 })];
  assert.notEqual(buildInsight(use(withTwoMore), 'Paraffin', 'middle').level, 'clear');
});

test('many people who agree make it clear, and disagreement makes it even', () => {
  const agree = use(people(8).map((p) => shared(p, { A: 0, B: 10 })));
  const insight = buildInsight(agree, 'Paraffin', 'middle');
  assert.equal(insight.level, 'clear');
  assert.deepEqual(insight.ranking[1].behind, { cm: 10, tests: 8 });
  assert.equal(insight.ranking[1].inTopGroup, false);
  const split = use(people(8).map((p, i) => shared(p, i % 2 ? { A: 0, B: 10 } : { B: 0, A: 10 })));
  assert.equal(buildInsight(split, 'Paraffin', 'middle').level, 'even');
});

test('beating a strong product counts for more than beating a weak one', () => {
  const tests = use([
    ...people(6).map((p) => shared(p, { Strong: 0, Weak: 10 })),
    shared('x', { New1: 0, Strong: 5 }),
    shared('y', { New2: 0, Weak: 5 }),
  ]);
  const order = buildInsight(tests, 'Paraffin', 'middle').ranking.map((c) => c.name);
  assert.ok(order.indexOf('New1') < order.indexOf('New2'));
});

test('equal products are rarely called clear', () => {
  let seed = 3;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let clear = 0;
  for (let i = 0; i < 400; i++) {
    const tests = use(people(20).map((p) => shared(p, random() < 0.5 ? { A: 0, B: 5 } : { B: 0, A: 5 })));
    if (buildInsight(tests, 'Paraffin', 'middle').level === 'clear') clear++;
  }
  assert.ok(clear <= 24, `${clear} of 400`);
});

test('tests without a temperature or a product name are left out', () => {
  assert.equal(fromCommunity(shared('p', { A: 0, B: 1 }, { airTemp: null })), null);
  assert.equal(fromCommunity(shared('p', { 'Product 1': 0, 'Product 2': 1 })), null);
  assert.equal(fromCommunity(shared('p', { 'Grind LJ01 · Skate': 0, 'Test Pair B': 1 }, { protocol: 'Kick' })), null);
});

test('shared grinds are compared by grind, and one grind against itself is not a test', () => {
  const entries = (a: string, b: string) => [{ rank: 1, label: 'x', grind: a, diffCm: 0 }, { rank: 2, label: 'y', grind: b, diffCm: 4 }];
  const grind = { sessionType: 'Fleet' as const, productCategory: null };
  assert.equal(fromCommunity(shared('p', {}, { ...grind, entries: entries('LJ01', 'lj01') })), null);
  assert.equal(fromCommunity(shared('p', {}, { ...grind, entries: entries('LJ01', 'V2') }))?.topic, 'Grind');
});

test('users and studies meet when they tested the same structure', () => {
  const own = use([shared('p', { 'Grov lineær': 0, 'Fin lineær': 12 }, { productCategory: 'Structure' })]);
  const insight = buildInsight([...own, ...open], 'Structure', 'middle');
  const coarse = insight.ranking.find((c) => c.key === productKey('Grov lineær'))!;
  assert.equal(coarse.sources, 2);
  assert.equal(insight.ranking.at(-1)!.key, productKey('Fin lineær'));
  // The study measured seconds, so only the shared test gives cm
  assert.equal(insight.ranking[0].key, coarse.key);
  assert.deepEqual(insight.ranking.at(-1)!.behind, { cm: 12, tests: 1 });
});

test('open studies alone never name a winner, and the winner that changes is found', () => {
  for (const condition of ['cold', 'middle', 'warm'] as const) {
    assert.equal(buildInsight(open, 'Paraffin', condition).level, 'thin');
  }
  const reversal = findReversals(open, 'Paraffin')[0];
  assert.equal(typeof reversal.a === 'string' ? '' : reversal.b && reversal.aWins, 'warm');
});

test('products that never met are not ranked against each other', () => {
  const tests = use([shared('p0', { A: 0, B: 5 }), shared('p1', { A: 0, B: 5 }), shared('p2', { C: 0, D: 5 })]);
  const insight = buildInsight(tests, 'Paraffin', 'middle');
  assert.deepEqual(insight.ranking.map((c) => c.name), ['A', 'B']);
  assert.deepEqual(insight.apart, [['C', 'D']]);
  // A test between the groups joins them
  const joined = buildInsight([...tests, ...use([shared('p3', { B: 0, C: 5 })])], 'Paraffin', 'middle');
  assert.deepEqual(joined.ranking.map((c) => c.name).sort(), ['A', 'B', 'C', 'D']);
  assert.deepEqual(joined.apart, []);
});

test('the missing test comes from the widest gap in other conditions', () => {
  const wanted = wantedTest(open, buildInsight(open, 'Structure', 'cold'));
  assert.equal(wanted?.reason, 'untested');
  assert.equal(wanted?.from, 'middle');
  assert.equal(wantedTest(open, buildInsight(open, 'Topping', 'cold')), null);
});

test('kick wax is shared by name, and still without the ski number', () => {
  const session = {
    id: 's', date: '2027-01-01', location: 'Sted', session_type: 'Fleet', test_mode: 'Chemistry', protocol: 'Kick',
    air_temp: -4, snow_temp: null, humidity: null, snow_type: 'New', notes: 'hemmelig',
    results: [
      { id: '1', ski_id: 'P-77', rank: 1, diff_cm: 0, kick_score: 8, kick_base: 'Voks A', kick_top: 'Voks B' },
      { id: '2', ski_id: 'P-78', rank: 2, diff_cm: 0, kick_score: 6, kick_base: 'Voks C' },
    ],
  } as TestSession;
  const { communityTest } = buildAnonymizedCommunityPayload(session, [], { contributorUid: 'u', contributorAlias: 'a', region: 'r' });
  assert.deepEqual(communityTest.entries.map((e) => e.label), ['Voks A + Voks B', 'Voks C']);
  assert.doesNotMatch(JSON.stringify(communityTest), /P-77|hemmelig/);
  assert.equal(fromCommunity(communityTest)?.topic, 'Kick');
});

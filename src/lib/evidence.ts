import type { CommunityTest } from '../../types';
import { isClearDifference, type LocalText, type Measure, type ReferenceTest } from './comparability';

/**
 * Combines tests by different people, with different measurements, into what we know.
 *
 * The unit is a duel: two products inside the same test, on the same snow, on the same day. A duel ends in
 * a win or a tie however it was measured, so cm, seconds, friction and plain order can be combined without
 * converting anything. Results from different tests are never compared directly.
 */
export type Topic = 'Structure' | 'Paraffin' | 'Topping' | 'Grind' | 'Kick';
export type Condition = 'cold' | 'middle' | 'warm';
export type Origin = 'shared' | 'published' | 'device';

export const TOPICS: Topic[] = ['Structure', 'Paraffin', 'Topping', 'Grind', 'Kick'];
export const CONDITIONS: Condition[] = ['cold', 'middle', 'warm'];

type Name = string | LocalText;

interface Duel {
  a: string;
  b: string;
  /** 1 when a won, 0 when b won, 0.5 for a tie. */
  score: number;
  /** Centimetres a was ahead, only when it was measured in cm. */
  cm: number | null;
}

export interface EvidenceTest {
  id: string;
  origin: Origin;
  /** Who stands behind it: the contributor, or the publication. */
  by: string;
  topic: Topic;
  condition: Condition;
  temp: number;
  measure: Measure;
  title: Name;
  detail: string;
  url?: string;
  names: Map<string, Name>;
  duels: Duel[];
}

/** Same limits as the filter in the community feed. */
export function conditionOf(temp: number): Condition {
  if (temp <= -8) return 'cold';
  return temp <= -1 ? 'middle' : 'warm';
}

const SAME_WORD: Record<string, string> = {
  yellow: 'gul', blue: 'blå', red: 'rød', green: 'grønn', violet: 'fiolett', purple: 'fiolett', lilla: 'fiolett',
  black: 'svart', white: 'hvit', linear: 'lineær', fine: 'fin', medium: 'middels', coarse: 'grov',
  cross: 'kryss', krysset: 'kryss', angled: 'skrå', structure: 'struktur',
};

/**
 * The same product written in different ways gets the same key: capitals, punctuation, word order and
 * Norwegian or English colours do not matter. Anything else counts as another product, because a wrong
 * merge would be worse than a missed one.
 */
export function productKey(name: string): string {
  return name
    .normalize('NFC')
    .toLowerCase()
    .replace('no structure', 'uten struktur')
    .replace('cross-hatched', 'cross')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => (Object.hasOwn(SAME_WORD, word) ? SAME_WORD[word] : word))
    .sort()
    .join(' ');
}

const isNamed = (value?: string | null): value is string =>
  !!value?.trim() && !['unknown', 'ukjent', 'none', 'x', '-'].includes(value.trim().toLowerCase());

/** Labels made from the ski, for pairs shared without a product name. They say nothing about a wax. */
const isSkiLabel = (label: string) => /^(Grind|Test Pair|Product) |(^| · )(Skate|Classic)( · |$)/.test(label);

interface Entry {
  name: Name;
  value: number;
  sd?: number;
}

function toDuels(
  entries: Entry[],
  measure: Measure,
  runs?: number
): Pick<EvidenceTest, 'names' | 'duels'> | null {
  // The same product on several pairs in one test counts once, with its average
  const groups = new Map<string, Entry[]>();
  for (const entry of entries) {
    const key = productKey(typeof entry.name === 'string' ? entry.name : entry.name.no);
    if (key) groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  if (groups.size < 2) return null;
  const merged = [...groups].map(([key, group]) => ({
    key,
    name: group[0].name,
    value: group.reduce((sum, e) => sum + e.value, 0) / group.length,
    sd: group.length === 1 ? group[0].sd : undefined,
  }));
  const sign = measure === 'score' || measure === 'metres' ? 1 : -1;
  const duels: Duel[] = [];
  merged.forEach((a, i) =>
    merged.slice(i + 1).forEach((b) => {
      const ahead = sign * (a.value - b.value);
      // A published difference within normal variation is a tie, whatever the averages say
      const tie = ahead === 0 || isClearDifference(a, b, runs) === false;
      duels.push({ a: a.key, b: b.key, score: tie ? 0.5 : ahead > 0 ? 1 : 0, cm: measure === 'cm' ? ahead : null });
    })
  );
  return { names: new Map(merged.map((e) => [e.key, e.name])), duels };
}

export function fromCommunity(test: CommunityTest): EvidenceTest | null {
  const kick = test.protocol === 'Kick';
  const temp = test.airTemp ?? test.snowTemp;
  const topic: Topic | null = kick
    ? 'Kick'
    : test.sessionType === 'Fleet'
    ? 'Grind'
    : test.productCategory && test.productCategory !== 'Other'
    ? test.productCategory
    : null;
  if (!topic || temp === null) return null;
  // Kick is scored by feel, so only the order counts
  const measure: Measure = kick ? 'rank' : 'cm';
  const entries = test.entries.flatMap((e): Entry[] => {
    const name = topic === 'Grind' ? e.grind : isSkiLabel(e.label) ? null : e.label;
    return isNamed(name) ? [{ name: name.trim(), value: kick ? e.rank : e.diffCm }] : [];
  });
  const duels = toDuels(entries, measure);
  return (
    duels && {
      id: test.id,
      origin: 'shared',
      by: test.contributorUid,
      topic,
      condition: conditionOf(temp),
      temp,
      measure,
      title: test.location,
      detail: [test.date, test.contributorAlias].join(' · '),
      ...duels,
    }
  );
}

export function fromReference(test: ReferenceTest, origin: 'published' | 'device'): EvidenceTest | null {
  const topic = test.topic ?? (origin === 'device' && test.kind !== 'Glide' ? test.kind : null);
  const temp = test.airTemp ?? test.snowTemp;
  if (!topic || temp === undefined) return null;
  const duels = toDuels(test.entries, test.measure, test.runs);
  return (
    duels && {
      id: test.id,
      origin,
      by: test.source?.url || (origin === 'device' ? 'device' : test.id),
      topic,
      condition: conditionOf(temp),
      temp,
      measure: test.measure,
      title: test.title,
      detail: test.source?.label ?? '',
      url: test.source?.url,
      ...duels,
    }
  );
}

/** Fewer tests or sources than this, and we only tell what the tests showed. */
export const NEEDED = 3;
const SURE = 0.975;
const LIKELY = 0.9;

export type Level = 'none' | 'thin' | 'even' | 'likely' | 'clear';

export interface Contender {
  key: string;
  name: Name;
  wins: number;
  ties: number;
  losses: number;
  tests: number;
  sources: number;
  /** False when it is clearly behind the leader. */
  inTopGroup: boolean;
  /** Median cm behind the leader where they met and it was measured. Negative when it was ahead. */
  behind: { cm: number; tests: number } | null;
}

export interface Insight {
  topic: Topic;
  condition: Condition;
  level: Level;
  tests: EvidenceTest[];
  sources: number;
  /** Everything that met, directly or through others. */
  ranking: Contender[];
  /** Products that never met the ones in the ranking, so nobody knows how they compare. */
  apart: Name[][];
}

const normalCdf = (x: number): number => {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const tail =
    (Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI)) *
    t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x > 0 ? 1 - tail : tail;
};

function invert(matrix: number[][]): number[][] {
  const n = matrix.length;
  const m = matrix.map((row, i) => [...row, ...row.map((_, j) => (i === j ? 1 : 0))]);
  for (let i = 0; i < n; i++) {
    // Positive definite because of the prior, so the pivot is never zero
    const pivot = m[i][i];
    for (let j = 0; j < 2 * n; j++) m[i][j] /= pivot;
    for (let r = 0; r < n; r++) {
      const factor = m[r][i];
      if (r === i || factor === 0) continue;
      for (let j = 0; j < 2 * n; j++) m[r][j] -= factor * m[i][j];
    }
  }
  return m.map((row) => row.slice(n));
}

/**
 * Bradley-Terry model with a normal prior: beating a strong product counts for more than beating a weak one,
 * and everything starts out equal until the duels say otherwise.
 */
function fit(keys: string[], tests: EvidenceTest[]) {
  const index = new Map(keys.map((key, i) => [key, i]));
  const perSource = new Map<string, number>();
  for (const t of tests) perSource.set(t.by, (perSource.get(t.by) ?? 0) + 1);
  const duels = tests.flatMap((t) => {
    // Ten products give 45 duels but not 45 independent answers. The limit of five was found by simulation:
    // it keeps equal products from being called clear in more than about 5 of 100 cases.
    // One person or publication has one vote, however many tests it did, because the same skis tend to win again.
    const weight = Math.min(1, 5 / t.names.size) / perSource.get(t.by)!;
    return t.duels.map((d) => ({ a: index.get(d.a)!, b: index.get(d.b)!, score: d.score, weight }));
  });

  const strength = keys.map(() => 0);
  let covariance: number[][] = [];
  for (let round = 0; round < 25; round++) {
    const gradient = strength.map((s) => -s);
    const precision = keys.map((_, i) => keys.map((_, j) => (i === j ? 1 : 0)));
    for (const { a, b, score, weight } of duels) {
      const p = 1 / (1 + Math.exp(strength[b] - strength[a]));
      gradient[a] += weight * (score - p);
      gradient[b] -= weight * (score - p);
      const curve = weight * p * (1 - p);
      precision[a][a] += curve;
      precision[b][b] += curve;
      precision[a][b] -= curve;
      precision[b][a] -= curve;
    }
    covariance = invert(precision);
    const step = covariance.map((row) => row.reduce((sum, v, j) => sum + v * gradient[j], 0));
    step.forEach((s, i) => (strength[i] += s));
    if (Math.max(...step.map(Math.abs)) < 1e-6) break;
  }
  /** How likely it is that a really is better than b. */
  const chance = (a: string, b: string) => {
    const [i, j] = [index.get(a)!, index.get(b)!];
    const variance = covariance[i][i] + covariance[j][j] - 2 * covariance[i][j];
    return normalCdf((strength[i] - strength[j]) / Math.sqrt(variance));
  };
  return { strengthOf: (key: string) => strength[index.get(key)!], chance };
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

/** Duels between two products, seen from the first one. */
function meetings(tests: EvidenceTest[], a: string, b: string): { score: number; cm: number | null }[] {
  return tests.flatMap((t) =>
    t.duels.flatMap((d) => {
      if (d.a === a && d.b === b) return [{ score: d.score, cm: d.cm }];
      if (d.a === b && d.b === a) return [{ score: 1 - d.score, cm: d.cm === null ? null : -d.cm }];
      return [];
    })
  );
}

/** Splits the tests into groups that share products. Between groups there is nothing to compare. */
function connected(tests: EvidenceTest[]): EvidenceTest[][] {
  const groups: { keys: Set<string>; tests: EvidenceTest[] }[] = [];
  for (const test of tests) {
    const joined = groups.filter((g) => [...test.names.keys()].some((key) => g.keys.has(key)));
    for (const g of joined) groups.splice(groups.indexOf(g), 1);
    groups.push({
      keys: new Set([...test.names.keys(), ...joined.flatMap((g) => [...g.keys])]),
      tests: [...joined.flatMap((g) => g.tests), test],
    });
  }
  const sources = (group: EvidenceTest[]) => new Set(group.map((t) => t.by)).size;
  const decided = (group: EvidenceTest[]) => group.flatMap((t) => t.duels).filter((d) => d.score !== 0.5).length;
  return groups
    .map((g) => g.tests)
    .sort((a, b) => sources(b) - sources(a) || b.length - a.length || decided(b) - decided(a));
}

export function buildInsight(all: EvidenceTest[], topic: Topic, condition: Condition): Insight {
  const every = all.filter((t) => t.topic === topic && t.condition === condition);
  const sources = new Set(every.map((t) => t.by)).size;
  if (every.length === 0) return { topic, condition, level: 'none', tests: every, sources, ranking: [], apart: [] };
  const [tests, ...others] = connected(every);
  const apart = others.map((group) => [...new Map(group.flatMap((t) => [...t.names])).values()]);

  const names = new Map<string, Name>();
  for (const t of tests) {
    // Names in both languages come first, so the list can follow the language of the app
    for (const [key, name] of t.names) if (!names.has(key) || typeof name !== 'string') names.set(key, name);
  }
  const { strengthOf, chance } = fit([...names.keys()], tests);
  const order = [...names.keys()].sort((a, b) => strengthOf(b) - strengthOf(a));
  const [leader, second] = order;

  const ranking = order.map((key): Contender => {
    const tested = tests.filter((t) => t.names.has(key));
    const scores = tested.flatMap((t) => t.duels.flatMap((d) => (d.a === key ? [d.score] : d.b === key ? [1 - d.score] : [])));
    const gaps = key === leader ? [] : meetings(tests, leader, key).flatMap((m) => (m.cm === null ? [] : [m.cm]));
    return {
      key,
      name: names.get(key)!,
      wins: scores.filter((s) => s === 1).length,
      ties: scores.filter((s) => s === 0.5).length,
      losses: scores.filter((s) => s === 0).length,
      tests: tested.length,
      sources: new Set(tested.map((t) => t.by)).size,
      inTopGroup: key === leader || chance(leader, key) < SURE,
      behind: gaps.length ? { cm: median(gaps), tests: gaps.length } : null,
    };
  });

  const best = ranking[0];
  const lead = chance(leader, second);
  const level: Level =
    best.tests < NEEDED || best.sources < NEEDED ? 'thin' : lead >= SURE ? 'clear' : lead >= LIKELY ? 'likely' : 'even';
  return { topic, condition, level, tests: every, sources, ranking, apart };
}

export interface Reversal {
  a: Name;
  b: Name;
  /** Where a beat b, and where b beat a. */
  aWins: Condition;
  bWins: Condition;
  tests: number;
}

/** Pairs where the winner changes with the conditions. */
export function findReversals(all: EvidenceTest[], topic: Topic): Reversal[] {
  const tests = all.filter((t) => t.topic === topic);
  const names = new Map(tests.flatMap((t) => [...t.names]));
  const keys = [...names.keys()];
  const found: Reversal[] = [];
  keys.forEach((a, i) =>
    keys.slice(i + 1).forEach((b) => {
      const sides = CONDITIONS.map((condition) => {
        const met = meetings(tests.filter((t) => t.condition === condition), a, b);
        const wins = met.filter((m) => m.score === 1).length;
        const losses = met.filter((m) => m.score === 0).length;
        return { condition, tests: met.length, lead: wins - losses };
      });
      const up = sides.find((s) => s.lead > 0);
      const down = sides.find((s) => s.lead < 0);
      if (up && down) {
        found.push({ a: names.get(a)!, b: names.get(b)!, aWins: up.condition, bWins: down.condition, tests: up.tests + down.tests });
      }
    })
  );
  return found.sort((x, y) => y.tests - x.tests);
}

export interface WantedTest {
  a: Name;
  b: Name;
  /** `untested`: only tested in other conditions. `repeat`: too few have tested it. `close`: cannot be told apart yet. */
  reason: 'untested' | 'repeat' | 'close';
  /** Where the pair was tested, for `untested`. */
  from?: Condition;
}

/** The test that would teach us most about this topic in these conditions. */
export function wantedTest(all: EvidenceTest[], insight: Insight): WantedTest | null {
  const { topic, condition, level, ranking, tests } = insight;
  if (level === 'clear') return null;
  if (level === 'none') {
    const known = CONDITIONS.filter((c) => c !== condition)
      .map((c) => buildInsight(all, topic, c))
      .filter((i) => i.ranking.length > 1)
      .sort((a, b) => b.tests.length - a.tests.length)[0];
    // The widest gap elsewhere is where a change of conditions would show best
    return known ? { a: known.ranking[0].name, b: known.ranking.at(-1)!.name, reason: 'untested', from: known.condition } : null;
  }
  const [leader, ...rest] = ranking;
  const rival = rest.find((c) => meetings(tests, leader.key, c.key).length > 0) ?? rest[0];
  if (level === 'thin') return { a: leader.name, b: rival.name, reason: 'repeat' };
  const close = rest
    .filter((c) => c.inTopGroup)
    .sort((a, b) => meetings(tests, leader.key, a.key).length - meetings(tests, leader.key, b.key).length)[0];
  return { a: leader.name, b: (close ?? rival).name, reason: 'close' };
}

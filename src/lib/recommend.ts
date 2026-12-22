import type { Ski, TestResult, TestSession } from '../../types';
import { isSessionInCurrentGrindEra } from './analyticsEngine';

/** How far apart in °C two tests can be and still say much about each other. */
const TEMP_SCALE = 4;
/** Imaginary average tests added to each candidate, so one lucky run does not win. */
const PRIOR_WEIGHT = 0.7;

export type Certainty = 'sure' | 'likely' | 'unsure';

export interface Candidate {
  id: string;
  /** Centimetres (or kick points) better than the average candidate. Higher is better. */
  advantage: number;
  tests: number;
  /** Tests counted by how close their temperature is; 1 = one test in exactly these conditions. */
  relevantTests: number;
}

export interface Recommendation {
  best: Candidate;
  runnerUp: Candidate | null;
  /** How much better the best is than the runner-up, in cm or kick points. */
  lead: number;
  certainty: Certainty;
  ranking: Candidate[];
}

export const sessionTemp = (s: TestSession): number | null => s.air_temp ?? s.snow_temp;

function temperatureWeight(session: TestSession, temp: number): number {
  const t = sessionTemp(session);
  if (t === null) return 0.2;
  return Math.exp(-0.5 * ((t - temp) / TEMP_SCALE) ** 2);
}

/**
 * Ranks candidates that were tested in different line-ups. Beating strong pairs counts for more than
 * beating weak ones: each test gets its own level, estimated together with the candidates.
 */
function rank(
  sessions: TestSession[],
  temp: number,
  keyOf: (r: TestResult, s: TestSession) => string | undefined,
  valueOf: (r: TestResult) => number | undefined,
  leadNeeded: number
): Recommendation | null {
  const tests = sessions
    .map((s) => {
      // The same wax on several pairs counts once, with its average
      const values = new Map<string, number[]>();
      for (const r of s.results) {
        const key = keyOf(r, s);
        const value = valueOf(r);
        if (key && value !== undefined) values.set(key, [...(values.get(key) ?? []), value]);
      }
      const entries = Array.from(values, ([key, all]) => ({
        key,
        value: all.reduce((sum, v) => sum + v, 0) / all.length,
      }));
      return { weight: temperatureWeight(s, temp), entries, level: 0 };
    })
    .filter((t) => t.entries.length >= 2);
  if (tests.length === 0) return null;

  const strength = new Map<string, number>();
  const totals = new Map<string, { sum: number; weight: number; tests: number }>();
  for (let round = 0; round < 30; round++) {
    totals.clear();
    for (const t of tests) {
      t.level =
        t.entries.reduce((sum, e) => sum + e.value - (strength.get(e.key) ?? 0), 0) / t.entries.length;
      for (const e of t.entries) {
        const total = totals.get(e.key) || { sum: 0, weight: 0, tests: 0 };
        total.sum += t.weight * (e.value - t.level);
        total.weight += t.weight;
        total.tests++;
        totals.set(e.key, total);
      }
    }
    for (const [key, t] of totals) strength.set(key, t.sum / (t.weight + PRIOR_WEIGHT));
  }

  const ranking = Array.from(totals, ([id, t]) => ({
    id,
    advantage: strength.get(id)!,
    tests: t.tests,
    relevantTests: t.weight,
  })).sort((a, b) => b.advantage - a.advantage);

  const [best, runnerUp = null] = ranking;
  const lead = runnerUp ? best.advantage - runnerUp.advantage : 0;
  const support = Math.min(best.relevantTests, runnerUp?.relevantTests ?? 0);
  const certainty: Certainty =
    support >= 2 && lead >= leadNeeded ? 'sure' : support >= 0.8 && lead >= leadNeeded / 2 ? 'likely' : 'unsure';
  return { best, runnerUp, lead, certainty, ranking };
}

const isKick = (s: TestSession) => s.session_type !== 'Product' && s.protocol === 'Kick';
const isGlide = (s: TestSession) => s.session_type !== 'Product' && s.protocol !== 'Kick';

function currentPair(skis: Ski[], technique: Ski['technique']) {
  const byId = new Map(skis.filter((s) => s.is_active && s.technique === technique).map((s) => [s.id, s]));
  return (r: TestResult, s: TestSession) => {
    const ski = r.ski_id ? byId.get(r.ski_id) : undefined;
    return ski && isSessionInCurrentGrindEra(ski, s.date) ? ski.id : undefined;
  };
}

export function recommendGlide(skis: Ski[], sessions: TestSession[], technique: Ski['technique'], temp: number) {
  return rank(sessions.filter(isGlide), temp, currentPair(skis, technique), (r) => -(r.diff_cm || 0), 10);
}

export function recommendKick(skis: Ski[], sessions: TestSession[], temp: number) {
  return rank(sessions.filter(isKick), temp, currentPair(skis, 'Classic'), (r) => r.kick_score, 1);
}

export function recommendProduct(
  sessions: TestSession[],
  category: NonNullable<TestSession['product_category']>,
  temp: number
) {
  return rank(
    sessions.filter((s) => s.session_type === 'Product' && s.product_category === category),
    temp,
    (r) => r.product_name?.trim() || undefined,
    (r) => -(r.diff_cm || 0),
    10
  );
}

const kickLayers = (r: TestResult) =>
  [r.kick_base, r.kick_middle, r.kick_top].map((l) => l?.trim()).filter((l): l is string => !!l);
const kickWaxName = (r: TestResult) => kickLayers(r).join(' + ') || undefined;

/** Ranks kick waxes that were compared in the same test. */
export function recommendKickWax(sessions: TestSession[], temp: number): Recommendation | null {
  const tests = sessions.filter(isKick);
  const rec = rank(tests, temp, kickWaxName, (r) => r.kick_score, 1);
  if (!rec) return null;
  // On one pair only, good grip may come from the ski and not the wax
  const pairs = new Set(tests.flatMap((s) => s.results.filter((r) => kickWaxName(r) === rec.best.id).map((r) => r.ski_id)));
  return pairs.size < 2 ? { ...rec, certainty: 'unsure' } : rec;
}

export interface KickWaxTip {
  layers: string[];
  kick: number;
  temp: number | null;
  date: string;
}

/** The wax behind the best kick score logged within 4 °C. It is an example to start from, not a ranking. */
export function bestKickWax(sessions: TestSession[], temp: number): KickWaxTip | null {
  let best: KickWaxTip | null = null;
  for (const s of sessions.filter(isKick)) {
    const t = sessionTemp(s);
    if (t === null || Math.abs(t - temp) > TEMP_SCALE) continue;
    for (const r of s.results) {
      const layers = kickLayers(r);
      if (layers.length === 0 || r.kick_score === undefined) continue;
      if (!best || r.kick_score > best.kick || (r.kick_score === best.kick && s.date > best.date)) {
        best = { layers, kick: r.kick_score, temp: t, date: s.date };
      }
    }
  }
  return best;
}

export interface NextTest {
  skiIds: string[];
  reason: 'untested' | 'close';
}

/** The test that would settle most: untested pairs against the favourite, or the closest rivals. */
export function suggestNextTest(
  skis: Ski[],
  technique: Ski['technique'],
  glide: Recommendation | null
): NextTest | null {
  const active = skis.filter((s) => s.is_active && s.technique === technique);
  if (active.length < 2) return null;
  const ranked = new Set(glide?.ranking.map((c) => c.id));
  const untested = active.filter((s) => !ranked.has(s.id)).map((s) => s.id);
  if (untested.length > 0) {
    const ids = glide ? [glide.best.id, ...untested] : untested;
    return { skiIds: ids.slice(0, 4), reason: 'untested' };
  }
  if (glide?.runnerUp && glide.certainty !== 'sure') {
    const rivals = glide.ranking.filter((c) => glide.best.advantage - c.advantage <= Math.max(15, glide.lead));
    return { skiIds: rivals.slice(0, 4).map((c) => c.id), reason: 'close' };
  }
  return null;
}

export interface GroupCandidate extends Candidate {
  /** Different pairs behind the result. */
  pairs: number;
}

const isNamed = (value?: string) => !!value?.trim() && !['Unknown', 'None', 'X'].includes(value.trim());

/** Compares brands or grinds across everyone's pairs, from the tests where they met. */
export function recommendAcross(
  by: 'brand' | 'grind',
  skis: Ski[],
  sessions: TestSession[],
  technique: Ski['technique'],
  temp: number
): { ranking: GroupCandidate[]; certainty: Certainty; lead: number } | null {
  const byId = new Map(skis.filter((s) => s.technique === technique).map((s) => [s.id, s]));
  // The same grind can be written with different capitals by different people
  const names = new Map<string, string>();
  const keyOf = (r: TestResult) => {
    const ski = r.ski_id ? byId.get(r.ski_id) : undefined;
    // The grind as it was on the day of the test
    const name = ski && (by === 'brand' ? ski.brand : isNamed(r.grind) ? r.grind : ski.grind)?.trim();
    if (!name || !isNamed(name)) return undefined;
    const key = name.toLowerCase();
    if (!names.has(key)) names.set(key, name);
    return key;
  };
  const tests = sessions.filter(isGlide);
  const rec = rank(tests, temp, keyOf, (r) => -(r.diff_cm || 0), 10);
  if (!rec) return null;

  const pairs = new Map<string, Set<string>>();
  for (const s of tests) {
    // A test between pairs of one brand says nothing about brands
    if (new Set(s.results.map(keyOf).filter(Boolean)).size < 2) continue;
    for (const r of s.results) {
      const key = keyOf(r);
      if (key) pairs.set(key, (pairs.get(key) ?? new Set()).add(r.ski_id!));
    }
  }
  const ranking = rec.ranking.map((c) => ({ ...c, id: names.get(c.id)!, pairs: pairs.get(c.id)?.size ?? 0 }));
  // One fast pair is not a fast brand
  const fewPairs = ranking.slice(0, 2).some((c) => c.pairs < 3);
  return { ranking, lead: rec.lead, certainty: fewPairs ? 'unsure' : rec.certainty };
}

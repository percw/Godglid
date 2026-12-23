import type { Topic } from './evidence';

/**
 * Puts tests with different measurements side by side without inventing results.
 * The share of opponents beaten works for every test. A distance is only given when it was measured,
 * or when it follows from a measured time or friction, and then it is marked as an estimate.
 */
export type Measure = 'cm' | 'metres' | 'seconds' | 'friction' | 'score' | 'rank';
export type TestKind = 'Glide' | 'Kick' | 'Structure';

export interface LocalText {
  no: string;
  en: string;
}

export interface ReferenceEntry {
  name: string | LocalText;
  /** Average in the unit of the test. For `cm` it is the gap behind the best, for `rank` the place. */
  value: number;
  /** Standard deviation between runs, when it was published. */
  sd?: number;
}

export interface ReferenceTest {
  id: string;
  title: string | LocalText;
  kind: TestKind;
  /** What was compared. Tests with a topic and a temperature count in the community insight. */
  topic?: Topic;
  measure: Measure;
  /** Metres glided: the timed stretch, or how far the best one went. */
  glideM?: number;
  /** Runs per entry behind each average. */
  runs?: number;
  airTemp?: number;
  snowTemp?: number;
  note?: LocalText;
  source?: { label: string; url: string; licence?: string };
  entries: ReferenceEntry[];
}

export interface Distance {
  /** Lowest and highest gap in cm that fit the measurement. Equal when it was measured. */
  low: number;
  high: number;
  basis: 'measured' | 'estimated';
}

export interface ComparedEntry {
  entry: ReferenceEntry;
  place: number;
  /** Percent of the opponents beaten in this test. A tie counts as half. */
  beaten: number;
  distance: Distance | null;
  /** The gap in percent of the glide, when the glide length is known. */
  percent: { low: number; high: number } | null;
  /** False when the gap to the best is within normal variation, null when that cannot be checked. */
  clear: boolean | null;
}

/** Flat glide-out used to turn friction into a distance. */
export const REFERENCE_GLIDE = { speed: 5, mass: 80, dragArea: 0.35, airDensity: 1.3, gravity: 9.81 };

const higherIsBetter = (measure: Measure) => measure === 'score' || measure === 'metres';

/** Metres a skier glides on the flat before stopping, with friction and air drag. */
export function glideOutMetres(friction: number): number {
  const { speed, mass, dragArea, airDensity, gravity } = REFERENCE_GLIDE;
  const drag = 0.5 * airDensity * dragArea;
  return (mass / (2 * drag)) * Math.log(1 + (drag * speed ** 2) / (friction * mass * gravity));
}

/**
 * How far behind the slower one is when the faster one finishes, in cm.
 * Holds for a steady acceleration from an unknown start speed: lowest when the faster one kept the same
 * speed all the way, highest when both started from a standstill.
 */
export function gapFromTimes(best: number, other: number, metres: number): { low: number; high: number } {
  const ratio = best / other;
  return { low: metres * ratio * (1 - ratio) * 100, high: metres * (1 - ratio ** 2) * 100 };
}

/** Two-sided 95 % t-values for 1 to 10 degrees of freedom. */
const T_95 = [12.71, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23];

/** Welch's t-test on published averages. Null when the variation or the number of runs is unknown. */
export function isClearDifference(a: ReferenceEntry, b: ReferenceEntry, runs?: number): boolean | null {
  if (a.sd === undefined || b.sd === undefined || !runs || runs < 2) return null;
  const va = a.sd ** 2 / runs;
  const vb = b.sd ** 2 / runs;
  const difference = Math.abs(a.value - b.value);
  if (va + vb === 0) return difference > 0;
  const freedom = ((va + vb) ** 2 * (runs - 1)) / (va ** 2 + vb ** 2);
  const limit = T_95[Math.min(T_95.length, Math.floor(freedom)) - 1];
  return difference / Math.sqrt(va + vb) > limit;
}

function distanceBehind(test: ReferenceTest, best: ReferenceEntry, entry: ReferenceEntry): Distance | null {
  // A distance says how well skis glide. It says nothing about how well they grip.
  if (test.kind === 'Kick') return null;
  switch (test.measure) {
    case 'cm':
    case 'metres': {
      const cm = Math.abs(entry.value - best.value) * (test.measure === 'metres' ? 100 : 1);
      return { low: cm, high: cm, basis: 'measured' };
    }
    case 'seconds':
      if (!test.glideM || best.value <= 0) return null;
      return { ...gapFromTimes(best.value, entry.value, test.glideM), basis: 'estimated' };
    case 'friction': {
      if (best.value <= 0) return null;
      const gap = (a: number, b: number) => Math.max(0, glideOutMetres(a) - glideOutMetres(b)) * 100;
      if (entry === best) return { low: 0, high: 0, basis: 'estimated' };
      const sdBest = best.sd ?? 0;
      const sd = entry.sd ?? 0;
      return {
        low: gap(best.value + sdBest, entry.value - sd),
        high: gap(best.value - sdBest, entry.value + sd),
        basis: 'estimated',
      };
    }
    default:
      return null;
  }
}

export function compareEntries(test: ReferenceTest): ComparedEntry[] {
  const sign = higherIsBetter(test.measure) ? -1 : 1;
  const sorted = [...test.entries].sort((a, b) => sign * (a.value - b.value));
  const best = sorted[0];
  if (!best) return [];
  const glide =
    test.measure === 'friction' ? glideOutMetres(best.value) : test.measure === 'metres' ? best.value : test.glideM;

  return sorted.map((entry) => {
    const ahead = sorted.filter((other) => sign * (other.value - entry.value) < 0).length;
    const tied = sorted.filter((other) => other !== entry && other.value === entry.value).length;
    const behind = sorted.length - 1 - ahead - tied;
    const distance = distanceBehind(test, best, entry);
    return {
      entry,
      place: ahead + 1,
      beaten: sorted.length > 1 ? (100 * (behind + tied / 2)) / (sorted.length - 1) : 0,
      distance,
      percent: distance && glide ? { low: distance.low / glide, high: distance.high / glide } : null,
      clear: entry === best ? null : isClearDifference(best, entry, test.runs),
    };
  });
}

const key = (name: ReferenceEntry['name']) => (typeof name === 'string' ? name : name.no).trim().toLowerCase();

/** Average share beaten for everything that took part in at least two of the tests. */
export function acrossTests(tests: ReferenceTest[]): { name: ReferenceEntry['name']; beaten: number; tests: number }[] {
  const found = new Map<string, { name: ReferenceEntry['name']; shares: number[] }>();
  for (const test of tests) {
    if (test.entries.length < 2) continue;
    for (const { entry, beaten } of compareEntries(test)) {
      const item = found.get(key(entry.name)) ?? { name: entry.name, shares: [] };
      item.shares.push(beaten);
      found.set(key(entry.name), item);
    }
  }
  return [...found.values()]
    .filter((item) => item.shares.length > 1)
    .map(({ name, shares }) => ({ name, beaten: shares.reduce((a, b) => a + b, 0) / shares.length, tests: shares.length }))
    .sort((a, b) => b.beaten - a.beaten);
}

/** Reads one entry per line: "Rex NF21 12,5". For `rank` the order of the lines is the result, and "=" first on a line ties it with the line above. */
export function parseEntries(text: string, measure: Measure): { entries: ReferenceEntry[]; unread: string[] } {
  const entries: ReferenceEntry[] = [];
  const unread: string[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim().replace(/^\d+[.)]\s+/, '');
    if (!line) continue;
    if (measure === 'rank') {
      const tied = line.startsWith('=') && entries.length > 0;
      const name = line.replace(/^=\s*/, '');
      if (name) entries.push({ name, value: tied ? entries[entries.length - 1].value : entries.length + 1 });
      continue;
    }
    const match = line.match(/^(.*?)[\s;,:]+\+?(\d+(?:[.,]\d+)?)\s*(?:cm|m|s|sek|sec)?\.?$/i);
    if (match?.[1]) entries.push({ name: match[1], value: Number(match[2].replace(',', '.')) });
    else unread.push(line);
  }
  return { entries, unread };
}

const OWN_TESTS_KEY = 'godglid_reference_tests_v1';

/** Tests typed in on this device. They are never synced or shared. */
export function loadOwnReferenceTests(): ReferenceTest[] {
  try {
    const stored = JSON.parse(localStorage.getItem(OWN_TESTS_KEY) ?? '[]');
    return Array.isArray(stored) ? stored.filter((t) => t && t.id && Array.isArray(t.entries)) : [];
  } catch {
    return [];
  }
}

/** False when the device refused to store them. */
export function saveOwnReferenceTests(tests: ReferenceTest[]): boolean {
  try {
    localStorage.setItem(OWN_TESTS_KEY, JSON.stringify(tests));
    return true;
  } catch {
    return false;
  }
}

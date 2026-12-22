import type { TestResult, TestSession } from '../../types';

/**
 * A glide test done alone: every pair glides from the same mark, and the glide length is measured.
 * Every second round runs in reverse order (A B C, C B A), so snow that steadily gets faster or slower
 * affects all pairs equally.
 */
export interface SoloTest {
  /** Pairs, or the names of the products when `category` is set. */
  ids: string[];
  /** Glide lengths in metres, in the order they were run. */
  lengths: number[];
  /** Set when waxes or structures are tested, one on each pair. */
  category?: NonNullable<TestSession['product_category']>;
  /** Zero test: the same skis measured before the products went on. Undefined when it is skipped. */
  before?: number[];
}

export const EMPTY_SOLO: SoloTest = { ids: [], lengths: [] };

export interface SoloResult {
  standings: (Pick<TestResult, 'rank' | 'diff_cm'> & { id: string; averageM: number })[];
  /** False when the lead is no larger than the normal variation between runs. */
  clear: boolean;
}

export function soloIdAt(ids: string[], run: number): string {
  const position = run % ids.length;
  const reversed = Math.floor(run / ids.length) % 2 === 1;
  return ids[reversed ? ids.length - 1 - position : position];
}

/** Number of runs until the next balanced stop: two more rounds. */
export function soloRunsPlanned(ids: string[], runsDone: number): number {
  const block = ids.length * 2;
  return Math.max(1, Math.ceil(runsDone / block)) * block;
}

/** True when every pair has been run equally often in both directions. */
export const isBalanced = (ids: string[], runsDone: number): boolean =>
  ids.length >= 2 && runsDone > 0 && runsDone % (ids.length * 2) === 0;

/** Two-sided 80 % t-values by degrees of freedom; 1.3 beyond the table. */
const T_80 = [3.08, 1.89, 1.64, 1.53, 1.48, 1.44, 1.41, 1.4, 1.38, 1.37];

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/** Average length per pair, and the variation left when the pair and the round are accounted for. */
function analyse(ids: string[], lengths: number[]) {
  const pairs = ids.length;
  const rounds = lengths.length / pairs;
  const total = mean(lengths);
  const roundMeans = Array.from({ length: rounds }, (_, r) => mean(lengths.slice(r * pairs, (r + 1) * pairs)));
  const means = new Map(ids.map((id) => [id, mean(lengths.filter((_, run) => soloIdAt(ids, run) === id))]));
  const squares = lengths.reduce((sum, length, run) => {
    const expected = means.get(soloIdAt(ids, run))! + roundMeans[Math.floor(run / pairs)] - total;
    return sum + (length - expected) ** 2;
  }, 0);
  return { rounds, total, means, squares, freedom: (pairs - 1) * (rounds - 1) };
}

/**
 * Null until every pair has been run equally often in both directions.
 * With a zero test, the head start each pair had before the products went on is taken away.
 */
export function soloResult({ ids, lengths, before }: SoloTest): SoloResult | null {
  if (!isBalanced(ids, lengths.length) || (before && !isBalanced(ids, before.length))) return null;
  const main = analyse(ids, lengths);
  const zero = before && analyse(ids, before);

  const squares = main.squares + (zero?.squares ?? 0);
  const freedom = main.freedom + (zero?.freedom ?? 0);
  const perPair = 2 / main.rounds + (zero ? 2 / zero.rounds : 0);
  const uncertainty = (T_80[freedom - 1] ?? 1.3) * Math.sqrt((squares / freedom) * perPair);

  const headStart = (id: string) => (zero ? zero.means.get(id)! - zero.total : 0);
  const sorted = [...main.means]
    .map(([id, length]) => ({ id, averageM: length - headStart(id) }))
    .sort((a, b) => b.averageM - a.averageM);
  const best = sorted[0].averageM;
  return {
    standings: sorted.map((s, i) => ({ ...s, rank: i + 1, diff_cm: Math.round((best - s.averageM) * 100) })),
    clear: best - sorted[1].averageM > uncertainty,
  };
}

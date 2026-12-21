import type { TestResult } from '../../types';

/**
 * A glide test done alone: every pair glides from the same mark, and the glide length is measured.
 * Every second round runs in reverse order (A B C, C B A), so snow that steadily gets faster or slower
 * affects all pairs equally.
 */
export interface SoloTest {
  skiIds: string[];
  /** Glide lengths in metres, in the order they were run. */
  lengths: number[];
}

export interface SoloResult {
  standings: (Pick<TestResult, 'rank' | 'diff_cm'> & { ski_id: string; averageM: number })[];
  /** False when the lead is no larger than the normal variation between runs. */
  clear: boolean;
}

export function soloSkiAt(skiIds: string[], run: number): string {
  const position = run % skiIds.length;
  const reversed = Math.floor(run / skiIds.length) % 2 === 1;
  return skiIds[reversed ? skiIds.length - 1 - position : position];
}

/** Number of runs until the next balanced stop: two more rounds. */
export function soloRunsPlanned({ skiIds, lengths }: SoloTest): number {
  const block = skiIds.length * 2;
  return Math.max(1, Math.ceil(lengths.length / block)) * block;
}

/** Two-sided 80 % t-values by degrees of freedom; 1.3 beyond the table. */
const T_80 = [3.08, 1.89, 1.64, 1.53, 1.48, 1.44, 1.41, 1.4, 1.38, 1.37];

/** Null until every pair has been run equally often in both directions. */
export function soloResult({ skiIds, lengths }: SoloTest): SoloResult | null {
  const pairs = skiIds.length;
  if (pairs < 2 || lengths.length === 0 || lengths.length % (pairs * 2) !== 0) return null;
  const rounds = lengths.length / pairs;
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

  const total = mean(lengths);
  const roundMeans = Array.from({ length: rounds }, (_, r) => mean(lengths.slice(r * pairs, (r + 1) * pairs)));
  const skiMeans = new Map(
    skiIds.map((id) => [id, mean(lengths.filter((_, run) => soloSkiAt(skiIds, run) === id))])
  );

  // What is left when the pair and the round are accounted for is chance
  const squares = lengths.reduce((sum, length, run) => {
    const expected = skiMeans.get(soloSkiAt(skiIds, run))! + roundMeans[Math.floor(run / pairs)] - total;
    return sum + (length - expected) ** 2;
  }, 0);
  const freedom = (pairs - 1) * (rounds - 1);
  const uncertainty = (T_80[freedom - 1] ?? 1.3) * Math.sqrt((squares / freedom) * (2 / rounds));

  const sorted = [...skiMeans].sort((a, b) => b[1] - a[1]);
  const best = sorted[0][1];
  return {
    standings: sorted.map(([ski_id, averageM], i) => ({
      ski_id,
      averageM,
      rank: i + 1,
      diff_cm: Math.round((best - averageM) * 100),
    })),
    clear: best - sorted[1][1] > uncertainty,
  };
}

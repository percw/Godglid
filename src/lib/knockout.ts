import type { TestResult } from '../../types';

export interface KnockoutMatch {
  id: string;
  a: string;
  b: string;
  winner: string;
  /** Centimetres between the pairs in this run. */
  gapCm: number;
}

export interface KnockoutState {
  slots: string[];
  winners: Record<string, string>;
  gaps: Record<string, number>;
}

/** Rounds of a 2, 4 or 8 pair knockout. Winners chosen before a slot was changed are dropped. */
export function knockoutRounds({ slots, winners, gaps }: KnockoutState): KnockoutMatch[][] {
  const rounds: KnockoutMatch[][] = [];
  let entrants = slots;
  while (entrants.length >= 2) {
    const round: KnockoutMatch[] = [];
    for (let i = 0; i < entrants.length; i += 2) {
      const id = `r${rounds.length + 1}_${i / 2}`;
      const [a, b] = [entrants[i], entrants[i + 1]];
      const winner = winners[id] && [a, b].includes(winners[id]) ? winners[id] : '';
      round.push({ id, a, b, winner, gapCm: gaps[id] ?? 0 });
    }
    rounds.push(round);
    entrants = round.map((m) => m.winner);
  }
  return rounds;
}

/**
 * Total gap to the overall winner, summed along the runs like on a paper sheet: a pair that lost by
 * 10 cm to one that later lost the final by 5 cm ends up 15 cm behind. Null until the final is decided.
 */
export function knockoutResults(state: KnockoutState): Pick<TestResult, 'ski_id' | 'rank' | 'diff_cm'>[] | null {
  const rounds = knockoutRounds(state);
  if (rounds.length === 0 || rounds.some((round) => round.some((m) => !m.winner))) return null;

  const [final] = rounds[rounds.length - 1];
  const behind = new Map<string, number>([[final.winner, 0]]);
  for (const round of [...rounds].reverse()) {
    for (const m of round) {
      const loser = m.winner === m.a ? m.b : m.a;
      behind.set(loser, behind.get(m.winner)! + m.gapCm);
    }
  }
  return Array.from(behind, ([ski_id, diff_cm]) => ({ ski_id, diff_cm }))
    .sort((a, b) => a.diff_cm - b.diff_cm)
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

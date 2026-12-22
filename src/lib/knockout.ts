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

/**
 * Rounds of a knockout with any number of pairs. With an odd number the last pair skips the round and
 * starts in the first run of the next one. Winners that are no longer in their run are dropped.
 */
export function knockoutRounds({ slots, winners, gaps }: KnockoutState): KnockoutMatch[][] {
  const rounds: KnockoutMatch[][] = [];
  let entrants = slots;
  while (entrants.length >= 2) {
    const round: KnockoutMatch[] = [];
    for (let i = 0; i + 1 < entrants.length; i += 2) {
      const id = `r${rounds.length + 1}_${i / 2}`;
      const [a, b] = [entrants[i], entrants[i + 1]];
      const winner = winners[id] && [a, b].includes(winners[id]) ? winners[id] : '';
      round.push({ id, a, b, winner, gapCm: gaps[id] ?? 0 });
    }
    rounds.push(round);
    const resting = entrants.length % 2 ? [entrants[entrants.length - 1]] : [];
    entrants = [...resting, ...round.map((m) => m.winner)];
  }
  return rounds;
}

/** Keeps the results of the runs that still have the same two pairs after a change. */
function keepUnchangedRuns(before: KnockoutState, after: KnockoutState): KnockoutState {
  const earlier = new Map(knockoutRounds(before).flat().map((m) => [m.id, m]));
  const kept: KnockoutState = { slots: after.slots, winners: {}, gaps: {} };
  // Round by round, because dropping one result can change who meets in the next round
  for (let round = 0; ; round++) {
    const runs = knockoutRounds(kept)[round];
    if (!runs) return kept;
    for (const { id, a, b } of runs) {
      const old = earlier.get(id);
      if (!a || !b || !after.winners[id] || old?.a !== a || old.b !== b) continue;
      kept.winners[id] = after.winners[id];
      kept.gaps[id] = after.gaps[id] ?? 0;
    }
  }
}

/** Changes who takes part, without losing runs that are not affected. */
export function setEntrants(state: KnockoutState, slots: string[]): KnockoutState {
  return keepUnchangedRuns(state, { ...state, slots });
}

/** Sets the winner of a run. Later runs that the loser had reached must be run again. */
export function setRunWinner(state: KnockoutState, id: string, winner: string): KnockoutState {
  if (state.winners[id] === winner) return state;
  return keepUnchangedRuns(state, { ...state, winners: { ...state.winners, [id]: winner } });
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

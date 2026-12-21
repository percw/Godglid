import type { TestSession } from '../../types';

/** Puts results in the right order after cm or scores were corrected. The winner is always at 0 cm. */
export function rerank(session: TestSession): TestSession {
  const byRank = [...session.results].sort((a, b) => a.rank - b.rank);
  if (session.protocol === 'Kick' && session.session_type !== 'Product') {
    const score = (r: TestSession['results'][number]) => (r.kick_score ?? 0) * 100 + (r.glide_score ?? 0);
    byRank.sort((a, b) => score(b) - score(a));
    return { ...session, results: byRank.map((r, i) => ({ ...r, rank: i + 1 })) };
  }
  byRank.sort((a, b) => (a.diff_cm || 0) - (b.diff_cm || 0));
  const lead = byRank[0]?.diff_cm || 0;
  return {
    ...session,
    results: byRank.map((r, i) => ({ ...r, rank: i + 1, diff_cm: (r.diff_cm || 0) - lead })),
  };
}

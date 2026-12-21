import type { TestSession } from '../../types';
import { isGlideSession } from './analyticsEngine';
import { sessionTemp } from './recommend';

export interface SeasonSummary {
  /** Year the season starts; a season runs from July to June. */
  startYear: number;
  tests: number;
  results: number;
  pairs: number;
  places: number;
  coldest: { temp: number; location: string } | null;
  /** Pair with the most wins in glide tests, and how many it took part in. */
  topSki: { id: string; wins: number; tests: number } | null;
  /** Closest win between two pairs in a glide test. */
  closest: { winner: string; loser: string; gapCm: number } | null;
}

export function seasonStartYear(date: string): number {
  const [year, month] = date.split('-').map(Number);
  return month >= 7 ? year : year - 1;
}

/** Sums up the season of the newest test. Null when there are no tests. */
export function summarizeSeason(sessionsWithAnyDate: TestSession[]): SeasonSummary | null {
  const allSessions = sessionsWithAnyDate.filter((s) => /^\d{4}-\d{2}/.test(s.date));
  if (allSessions.length === 0) return null;
  const startYear = Math.max(...allSessions.map((s) => seasonStartYear(s.date)));
  const sessions = allSessions.filter((s) => seasonStartYear(s.date) === startYear);

  const pairs = new Set<string>();
  const tally = new Map<string, { wins: number; tests: number }>();
  let coldest: SeasonSummary['coldest'] = null;
  let closest: SeasonSummary['closest'] = null;

  for (const s of sessions) {
    const temp = sessionTemp(s);
    if (temp !== null && (!coldest || temp < coldest.temp)) coldest = { temp, location: s.location };
    s.results.forEach((r) => r.ski_id && pairs.add(r.ski_id));

    if (!isGlideSession(s)) continue;
    const ranked = s.results.filter((r) => r.ski_id).sort((a, b) => a.diff_cm - b.diff_cm);
    if (ranked.length < 2) continue;
    const gapCm = ranked[1].diff_cm - ranked[0].diff_cm;
    for (const r of ranked) {
      const t = tally.get(r.ski_id!) || { wins: 0, tests: 0 };
      t.tests++;
      if (r === ranked[0] && gapCm > 0) t.wins++;
      tally.set(r.ski_id!, t);
    }
    if (gapCm > 0 && (!closest || gapCm < closest.gapCm)) {
      closest = { winner: ranked[0].ski_id!, loser: ranked[1].ski_id!, gapCm };
    }
  }

  const [top] = Array.from(tally, ([id, t]) => ({ id, ...t }))
    .filter((t) => t.wins > 0)
    .sort((a, b) => b.wins - a.wins || a.tests - b.tests);

  return {
    startYear,
    tests: sessions.length,
    results: sessions.reduce((sum, s) => sum + s.results.length, 0),
    pairs: pairs.size,
    places: new Set(sessions.map((s) => s.location.trim().toLowerCase())).size,
    coldest,
    topSki: top ?? null,
    closest,
  };
}

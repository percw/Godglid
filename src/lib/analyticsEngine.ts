import type { Ski, TestSession } from '../../types';
import { describeSki } from './describeSki';

// --- 2027 WORLD CUP & CHAMPIONSHIP VENUE PRESETS ---
export interface LocalText {
  no: string;
  en: string;
}

export interface VenuePreset {
  id: string;
  name: string;
  country: LocalText;
  eventTag?: LocalText;
  elevationM: number;
  lat: number;
  lon: number;
  defaultAirTemp: number;
  defaultSnowTemp: number;
  defaultHumidity: number;
  defaultGrain: 'New' | 'Fine' | 'Coarse' | 'Faceted';
  defaultTrack: 'Hard' | 'Glazed' | 'Soft' | 'Wet' | 'Powder';
  climateSummary: LocalText;
}

export const VENUE_PRESETS: VenuePreset[] = [
  {
    id: 'falun-2027',
    name: 'Falun — Lugnet',
    country: { no: 'Sverige', en: 'Sweden' },
    eventTag: { no: 'VM på ski · 24. feb. til 7. mars 2027', en: 'FIS World Championships · Feb 24 – Mar 7, 2027' },
    elevationM: 190,
    lat: 60.619,
    lon: 15.661,
    defaultAirTemp: -5,
    defaultSnowTemp: -6,
    defaultHumidity: 78,
    defaultGrain: 'Fine',
    defaultTrack: 'Hard',
    climateSummary: { no: 'Innlandsklima i lavlandet. Omdannet snø som fort blir blank i sol.', en: 'Low inland climate. Transformed snow that glazes quickly in the sun.' },
  },
  {
    id: 'holmenkollen',
    name: 'Oslo — Holmenkollen',
    country: { no: 'Norge', en: 'Norway' },
    eventTag: { no: 'Verdenscup, femmila', en: 'World Cup 50km Classic/Skate' },
    elevationM: 325,
    lat: 59.964,
    lon: 10.667,
    defaultAirTemp: -1,
    defaultSnowTemp: -2,
    defaultHumidity: 88,
    defaultGrain: 'Coarse',
    defaultTrack: 'Wet',
    climateSummary: { no: 'Fuktig luft fra fjorden og ofte tåke. Våt, omdannet snø rundt null.', en: 'Humid fjord air and frequent fog. Wet, transformed snow around zero.' },
  },
  {
    id: 'ruka',
    name: 'Ruka — Kuusamo',
    country: { no: 'Finland', en: 'Finland' },
    eventTag: { no: 'Verdenscupåpning', en: 'World Cup Opener' },
    elevationM: 310,
    lat: 66.167,
    lon: 29.136,
    defaultAirTemp: -9,
    defaultSnowTemp: -10,
    defaultHumidity: 82,
    defaultGrain: 'Fine',
    defaultTrack: 'Hard',
    climateSummary: { no: 'Kaldt tidlig i sesongen. Lagret snø med skarpe, ferske krystaller på toppen.', en: 'Cold early season. Stored snow with sharp, fresh crystals on top.' },
  },
  {
    id: 'lillehammer',
    name: 'Lillehammer — Birkebeineren',
    country: { no: 'Norge', en: 'Norway' },
    eventTag: { no: 'Verdenscup, klassisk og skiathlon', en: 'World Cup Classic & Skiathlon' },
    elevationM: 485,
    lat: 61.132,
    lon: 10.506,
    defaultAirTemp: -4,
    defaultSnowTemp: -5,
    defaultHumidity: 80,
    defaultGrain: 'Fine',
    defaultTrack: 'Hard',
    climateSummary: { no: 'Tørt innlandsklima. Harde spor i motbakkene og fort ned mot stadion.', en: 'Dry inland climate. Firm tracks uphill and fast descents to the stadium.' },
  },
  {
    id: 'davos',
    name: 'Davos — Flüela',
    country: { no: 'Sveits', en: 'Switzerland' },
    eventTag: { no: 'Verdenscup i høyden', en: 'High-Altitude World Cup' },
    elevationM: 1560,
    lat: 46.803,
    lon: 9.836,
    defaultAirTemp: -7,
    defaultSnowTemp: -9,
    defaultHumidity: 62,
    defaultGrain: 'Faceted',
    defaultTrack: 'Hard',
    climateSummary: { no: 'Tørr kulde i høyden. Skarpe krystaller og lav luftfuktighet.', en: 'Dry cold at altitude. Sharp crystals and low humidity.' },
  },
  {
    id: 'toblach',
    name: 'Toblach — Nordic Arena',
    country: { no: 'Italia', en: 'Italy' },
    eventTag: { no: 'Etappe i Tour de Ski', en: 'Tour de Ski Stage' },
    elevationM: 1256,
    lat: 46.726,
    lon: 12.222,
    defaultAirTemp: -6,
    defaultSnowTemp: -8,
    defaultHumidity: 68,
    defaultGrain: 'Fine',
    defaultTrack: 'Glazed',
    climateSummary: { no: 'Kald dalbunn. Tett kunstsnø som er blank om morgenen.', en: 'Cold valley floor. Dense artificial snow, glazed in the morning.' },
  },
  {
    id: 'val-di-fiemme',
    name: 'Val di Fiemme — Lago di Tesero',
    country: { no: 'Italia', en: 'Italy' },
    eventTag: { no: 'Finale i Tour de Ski', en: 'Tour de Ski Final / Alpine Venue' },
    elevationM: 860,
    lat: 46.286,
    lon: 11.519,
    defaultAirTemp: -2,
    defaultSnowTemp: -4,
    defaultHumidity: 74,
    defaultGrain: 'Coarse',
    defaultTrack: 'Glazed',
    climateSummary: { no: 'Kunstsnø i sola. Tiner om dagen, fryser om natta og er isete om morgenen.', en: 'Artificial snow in the sun. Thaws by day, freezes at night, icy in the morning.' },
  },
  {
    id: 'canmore',
    name: 'Canmore — Nordic Centre',
    country: { no: 'Canada', en: 'Canada' },
    eventTag: { no: 'Verdenscup i Nord-Amerika', en: 'North American World Cup' },
    elevationM: 1400,
    lat: 51.093,
    lon: -115.388,
    defaultAirTemp: -8,
    defaultSnowTemp: -10,
    defaultHumidity: 58,
    defaultGrain: 'Faceted',
    defaultTrack: 'Hard',
    climateSummary: { no: 'Tørr og kald snø, men været kan slå raskt om til mildt.', en: 'Dry, cold snow, but the weather can turn mild quickly.' },
  },
  {
    id: 'custom',
    name: 'Custom / Any Venue',
    country: { no: 'Hvor som helst', en: 'Global' },
    elevationM: 350,
    lat: 60.619,
    lon: 15.661,
    defaultAirTemp: -5,
    defaultSnowTemp: -6,
    defaultHumidity: 75,
    defaultGrain: 'Fine',
    defaultTrack: 'Hard',
    climateSummary: { no: 'Svaret bygger på temperatur, fuktighet, føre og hvor nye testene er.', en: 'The answer uses temperature, humidity, snow and how recent the tests are.' },
  },
];

// --- RE-GRIND ERA HELPER ---
export function isSessionInCurrentGrindEra(ski: Ski | undefined, sessionDate: string): boolean {
  if (!ski?.current_grind_since) return true;
  return sessionDate >= ski.current_grind_since;
}

// Kick tests measure grip, so they must not decide which pair glides fastest
export function isGlideSession(session: TestSession): boolean {
  return session.session_type !== 'Product' && session.protocol !== 'Kick';
}

// --- KICK (GRIP) RANKING ---
export interface KickMetric {
  ski: Ski;
  name: string;
  tests: number;
  avgKick: number;
  avgGlide: number | null;
  /** Kick score compared with the other pairs in the same tests, pulled toward 0 when tests are few. */
  kickEdge: number;
}

export function computeKickRanking(skis: Ski[], sessions: TestSession[]): KickMetric[] {
  const PRIOR_TESTS = 2.5;
  const totals = new Map<
    string,
    { tests: number; kick: number; edge: number; glide: number; glideTests: number }
  >();

  for (const session of sessions) {
    if (session.session_type === 'Product' || session.protocol !== 'Kick') continue;
    const rated = session.results.filter((r) => r.ski_id && typeof r.kick_score === 'number');
    if (rated.length < 2) continue;
    const mean = rated.reduce((sum, r) => sum + r.kick_score!, 0) / rated.length;

    for (const r of rated) {
      const t = totals.get(r.ski_id!) || { tests: 0, kick: 0, edge: 0, glide: 0, glideTests: 0 };
      t.tests++;
      t.kick += r.kick_score!;
      t.edge += r.kick_score! - mean;
      if (typeof r.glide_score === 'number') {
        t.glide += r.glide_score;
        t.glideTests++;
      }
      totals.set(r.ski_id!, t);
    }
  }

  return skis
    .flatMap((ski) => {
      const t = totals.get(ski.id);
      if (!t) return [];
      return [
        {
          ski,
          name: ski.nickname || `#${ski.id}`,
          tests: t.tests,
          avgKick: t.kick / t.tests,
          avgGlide: t.glideTests > 0 ? t.glide / t.glideTests : null,
          kickEdge: t.edge / (t.tests + PRIOR_TESTS),
        },
      ];
    })
    .sort((a, b) => b.kickEdge - a.kickEdge || (b.avgGlide ?? 0) - (a.avgGlide ?? 0));
}

// --- PAIRWISE ELO ENGINE ---
export function computeFleetElo(
  skis: Ski[],
  sessions: TestSession[],
  options?: { onlyCurrentGrind?: boolean }
): Record<string, number> {
  const onlyCurrentGrind = options?.onlyCurrentGrind ?? true;
  const skiMap = new Map<string, Ski>(skis.map((s) => [s.id, s]));
  const ratings: Record<string, number> = {};
  skis.forEach((s) => {
    ratings[s.id] = 1500;
  });

  const chronological = [...sessions]
    .filter((s) => isGlideSession(s) && s.results.length >= 2)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  for (const session of chronological) {
    const valid = session.results.filter((r) => {
      if (!r.ski_id) return false;
      if (!onlyCurrentGrind) return true;
      return isSessionInCurrentGrindEra(skiMap.get(r.ski_id), session.date);
    });
    if (valid.length < 2) continue;

    // Scale K by field size so 10-ski sessions don't explode ratings
    const kFactor = 24 / Math.max(1, valid.length - 1);
    const deltas: Record<string, number> = {};

    for (let i = 0; i < valid.length; i++) {
      const a = valid[i];
      const idA = a.ski_id!;
      if (ratings[idA] === undefined) ratings[idA] = 1500;

      for (let j = i + 1; j < valid.length; j++) {
        const b = valid[j];
        const idB = b.ski_id!;
        if (ratings[idB] === undefined) ratings[idB] = 1500;

        const expectedA = 1 / (1 + Math.pow(10, (ratings[idB] - ratings[idA]) / 400));
        let scoreA = 0.5;
        if (a.rank < b.rank) scoreA = 1;
        else if (a.rank > b.rank) scoreA = 0;
        else if ((a.diff_cm || 0) < (b.diff_cm || 0)) scoreA = 1;
        else if ((a.diff_cm || 0) > (b.diff_cm || 0)) scoreA = 0;

        // Margin bonus (subtle log boost for decisive cm gaps)
        const cmGap = Math.abs((a.diff_cm || 0) - (b.diff_cm || 0));
        const marginMult = 1 + Math.min(0.45, Math.log1p(cmGap / 25) * 0.25);

        const delta = kFactor * marginMult * (scoreA - expectedA);
        deltas[idA] = (deltas[idA] || 0) + delta;
        deltas[idB] = (deltas[idB] || 0) - delta;
      }
    }

    for (const [id, d] of Object.entries(deltas)) {
      ratings[id] = Math.round(ratings[id] + d);
    }
  }

  return ratings;
}

// --- FLEET AUTHORITY SUMMARY STATS ---
export interface SkiAuthorityMetric {
  id: string;
  name: string;
  ski: Ski;
  totalTests: number;
  wins: number;
  podiums: number;
  raceStarts: number;
  winRate: number;
  rawAvgZ: number;
  bayesianZ: number; // Shrunk toward 0 for small samples
  elo: number;
  avgDiffCm: number;
  idealTemp: number | null;
  idealVenue: string | null;
}

export function computeFleetAuthority(
  skis: Ski[],
  sessions: TestSession[],
  options?: { onlyCurrentGrind?: boolean }
): SkiAuthorityMetric[] {
  const onlyCurrentGrind = options?.onlyCurrentGrind ?? true;
  const eloMap = computeFleetElo(skis, sessions, { onlyCurrentGrind });
  const fleetSessions = sessions.filter(isGlideSession);
  const PRIOR_K = 2.5; // Empirical Bayes shrinkage strength

  return skis
    .map((ski) => {
      let zSum = 0;
      let zCount = 0;
      let wins = 0;
      let podiums = 0;
      let raceStarts = 0;
      let diffSum = 0;
      const top3Temps: number[] = [];
      const venueScores: Record<string, { sum: number; count: number }> = {};

      for (const s of fleetSessions) {
        if (onlyCurrentGrind && !isSessionInCurrentGrindEra(ski, s.date)) continue;
        const res = s.results.find((r) => r.ski_id === ski.id);
        if (!res) continue;

        const diffs = s.results.map((r) => r.diff_cm || 0);
        if (diffs.length >= 2) {
          const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length;
          const variance = diffs.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / diffs.length;
          const sd = Math.sqrt(variance) || 1;
          zSum += ((res.diff_cm || 0) - mean) / sd;
          zCount++;
        }

        diffSum += res.diff_cm || 0;
        if (res.rank === 1) wins++;
        if (res.rank <= 3) {
          podiums++;
          if (s.air_temp !== null) top3Temps.push(s.air_temp);
        }
        if (res.is_race_pair) raceStarts++;

        const locKey = s.location.split(',')[0].trim();
        if (!venueScores[locKey]) venueScores[locKey] = { sum: 0, count: 0 };
        venueScores[locKey].sum += res.rank;
        venueScores[locKey].count++;
      }

      const rawAvgZ = zCount > 0 ? zSum / zCount : 0;
      const bayesianZ = zCount > 0 ? (zCount * rawAvgZ) / (zCount + PRIOR_K) : 0;

      let idealVenue: string | null = null;
      let bestVenueRank = Infinity;
      for (const [v, st] of Object.entries(venueScores)) {
        const avgR = st.sum / st.count;
        if (avgR < bestVenueRank || (avgR === bestVenueRank && st.count > 1)) {
          bestVenueRank = avgR;
          idealVenue = v;
        }
      }

      const idealTemp =
        top3Temps.length > 0 ? top3Temps.reduce((a, b) => a + b, 0) / top3Temps.length : null;

      return {
        id: ski.id,
        name: ski.nickname || `#${ski.id}`,
        ski,
        totalTests: zCount,
        wins,
        podiums,
        raceStarts,
        winRate: zCount > 0 ? (wins / zCount) * 100 : 0,
        rawAvgZ,
        bayesianZ,
        elo: eloMap[ski.id] ?? 1500,
        avgDiffCm: zCount > 0 ? diffSum / zCount : 0,
        idealTemp,
        idealVenue,
      };
    })
    .filter((m) => m.totalTests > 0)
    .sort((a, b) => a.bayesianZ - b.bayesianZ);
}

// --- UNIFIED 2027 RACE LAB PREDICTION ENGINE ---
export interface RacePredictionParams {
  /** Language of the explanations. English when left out. */
  lang?: 'no' | 'en';
  venuePresetId: string;
  customVenue: string;
  airTemp: number;
  snowTemp: number;
  humidity: number;
  grainShape: 'New' | 'Fine' | 'Coarse' | 'Faceted';
  trackState: 'Hard' | 'Glazed' | 'Soft' | 'Wet' | 'Powder';
  techniques: ('Skate' | 'Classic')[];
  athleteId: string; // 'ALL' or athlete id
  target: 'Ski' | 'Grind' | 'Product';
  productCategory: 'All' | 'Paraffin' | 'Topping' | 'Structure';
  minTests: number;
  recencyHalfLifeDays: number; // e.g., 180 or 365
  onlyCurrentGrind?: boolean; // Isolate post-regrind performance by default
}

export interface PredictionFactor {
  label: string;
  impact: 'positive' | 'neutral' | 'negative';
  detail: string;
}

export interface RacePredictionItem {
  id: string;
  target: 'Ski' | 'Grind' | 'Product';
  title: string;
  subtitle: string;
  ski?: Ski;
  compositeScore: number; // 0-100
  bayesianZ: number;
  elo: number;
  winRatePct: number;
  avgConditionMatchPct: number;
  projectedLagCm: number;
  sampleCount: number;
  effectiveWeight: number;
  confidencePct: number;
  physicsBonus: number;
  factors: PredictionFactor[];
  contributingSkis?: string[];
  recentBestVenue?: string;
}

function gaussian(diff: number, sigma: number): number {
  return Math.exp(-0.5 * Math.pow(diff / sigma, 2));
}

function getVenueSimilarity(sessionLoc: string, preset: VenuePreset, customVenue: string): number {
  const sLoc = (sessionLoc || '').toLowerCase();
  if (customVenue && sLoc.includes(customVenue.toLowerCase())) {
    return 1.85;
  }
  // "Falun — Lugnet" matches tests logged as "Falun" or "Lugnet"
  const names = preset.name.toLowerCase().split(' — ');
  return preset.id !== 'custom' && names.some((name) => sLoc.includes(name)) ? 1.75 : 1.0;
}

function evaluateCamberPhysics(
  ski: Ski,
  params: RacePredictionParams
): { bonus: number; factors: PredictionFactor[] } {
  let bonus = 0;
  const tx = (no: string, en: string) => (params.lang === 'no' ? no : en);
  const factors: PredictionFactor[] = [];

  // 1. Construction match
  if (params.airTemp <= -8 && ski.construction === 'Cold') {
    bonus += 6;
    factors.push({ label: tx('Kald ski', 'Cold ski'), impact: 'positive', detail: tx('Laget for tørr snø under -8 °C', 'Made for dry snow below -8 °C') });
  } else if (params.airTemp >= -1 && (ski.construction === 'Warm' || ski.construction === 'Wet')) {
    bonus += 6;
    factors.push({ label: tx('Varm ski', 'Warm ski'), impact: 'positive', detail: tx('Laget for vann i sporet rundt null', 'Made for water in the track around zero') });
  } else if (params.airTemp > -8 && params.airTemp < -1 && ski.construction === 'Universal') {
    bonus += 4;
    factors.push({ label: tx('Universalski', 'Universal ski'), impact: 'positive', detail: tx('Passer godt i denne temperaturen', 'Suits this temperature well') });
  }

  // 2. Camber DNA (FA/HR/P1/P2) match to track state
  if (typeof ski.hr === 'number' && ski.hr > 0) {
    if ((params.trackState === 'Hard' || params.trackState === 'Glazed') && ski.hr <= 2.4) {
      bonus += 4;
      factors.push({ label: tx('Lavt spenn', 'Low camber'), impact: 'positive', detail: tx(`HR ${ski.hr.toFixed(1)} mm er stabilt på hardt spor`, `HR ${ski.hr.toFixed(1)} mm is stable on a hard track`) });
    } else if ((params.trackState === 'Soft' || params.trackState === 'Wet') && ski.hr >= 2.5) {
      bonus += 4;
      factors.push({ label: tx('Høyt spenn', 'High camber'), impact: 'positive', detail: tx(`HR ${ski.hr.toFixed(1)} mm suger seg mindre fast i løs og våt snø`, `HR ${ski.hr.toFixed(1)} mm sticks less in soft and wet snow`) });
    }
  }

  return { bonus, factors };
}

const CONSTRUCTION_NAMES_NO: Record<string, string> = { Cold: 'Kald', Warm: 'Varm', Wet: 'Våt' };

const PRODUCT_NAMES_NO: Record<string, string> = {
  Paraffin: 'Glider',
  Structure: 'Struktur',
  Other: 'Annet',
};

export function run2027Prediction(
  skis: Ski[],
  sessions: TestSession[],
  params: RacePredictionParams
): RacePredictionItem[] {
  const onlyCurrentGrind = params.onlyCurrentGrind ?? true;
  const tx = (no: string, en: string) => (params.lang === 'no' ? no : en);
  const preset = VENUE_PRESETS.find((v) => v.id === params.venuePresetId) || VENUE_PRESETS[0];
  const eloMap = computeFleetElo(skis, sessions, { onlyCurrentGrind });

  // Use the latest session date as reference "now" if historical data is older, so recency decay stays meaningful
  const latestSessionMs = sessions.reduce((max, s) => {
    const t = new Date(s.date).getTime();
    return Number.isFinite(t) && t > max ? t : max;
  }, Date.now());
  const refNowMs = Math.max(Date.now(), latestSessionMs);

  // Compute multi-factor similarity weight for each session
  const weightedSessions = sessions.map((s) => {
    const airW = s.air_temp !== null ? gaussian(s.air_temp - params.airTemp, 4.5) : 0.45;
    const snowW = s.snow_temp !== null ? gaussian(s.snow_temp - params.snowTemp, 4.0) : airW;
    const humW = s.humidity !== null ? gaussian(s.humidity - params.humidity, 22) : 0.7;
    const grainW = s.grain_shape ? (s.grain_shape === params.grainShape ? 1.25 : 0.82) : 1.0;
    const trackW = s.track_state ? (s.track_state === params.trackState ? 1.25 : 0.82) : 1.0;
    const venueW = getVenueSimilarity(s.location, preset, params.customVenue);

    const ageDays = Math.max(0, (refNowMs - new Date(s.date).getTime()) / (1000 * 60 * 60 * 24));
    const recencyW = Math.exp((-Math.LN2 * ageDays) / Math.max(30, params.recencyHalfLifeDays));

    const conditionSimilarity = Math.min(1, (airW * 0.48 + snowW * 0.32 + humW * 0.2) * (grainW * trackW > 1 ? 1.08 : 0.94));
    const totalWeight = conditionSimilarity * venueW * (0.35 + 0.65 * recencyW);

    return { session: s, conditionSimilarity, venueW, totalWeight };
  });

  // --- TARGET 1: SKI PAIR PREDICTION ---
  if (params.target === 'Ski') {
    const candidates = skis.filter(
      (s) =>
        s.is_active &&
        params.techniques.includes(s.technique) &&
        (params.athleteId === 'ALL' || s.owner_id === params.athleteId)
    );

    const PRIOR_K = 2.2;
    const rows = candidates
      .map((ski) => {
        let weightedZSum = 0;
        let weightSum = 0;
        let weightedWins = 0;
        let simSum = 0;
        let rawCount = 0;
        let venueHits = 0;
        let bestVenue: string | undefined;
        let bestVenueRank = Infinity;

        for (const ws of weightedSessions) {
          if (!isGlideSession(ws.session)) continue;
          if (ws.conditionSimilarity < 0.14) continue; // Outside relevant condition envelope
          if (onlyCurrentGrind && !isSessionInCurrentGrindEra(ski, ws.session.date)) continue;

          const r = ws.session.results.find((res) => res.ski_id === ski.id);
          if (!r) continue;

          const diffs = ws.session.results.map((x) => x.diff_cm || 0);
          if (diffs.length < 2) continue;
          const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length;
          const sd = Math.sqrt(diffs.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / diffs.length) || 1;
          const z = ((r.diff_cm || 0) - mean) / sd;

          weightedZSum += z * ws.totalWeight;
          weightSum += ws.totalWeight;
          if (r.rank === 1) weightedWins += ws.totalWeight;
          simSum += ws.conditionSimilarity;
          rawCount++;

          if (ws.venueW > 1.2) venueHits++;
          if (r.rank < bestVenueRank) {
            bestVenueRank = r.rank;
            bestVenue = ws.session.location.split(',')[0].trim();
          }
        }

        if (rawCount < params.minTests || weightSum <= 0) return null;

        const weightedZ = weightedZSum / weightSum;
        const bayesianZ = (weightSum * weightedZ) / (weightSum + PRIOR_K);
        const winRate = weightedWins / weightSum;
        const elo = eloMap[ski.id] ?? 1500;
        const avgSim = simSum / rawCount;
        const physics = evaluateCamberPhysics(ski, params);

        return {
          ski,
          bayesianZ,
          winRate,
          elo,
          avgSim,
          rawCount,
          weightSum,
          venueHits,
          bestVenue,
          physics,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (rows.length === 0) return [];

    const zVals = rows.map((r) => r.bayesianZ);
    const minZ = Math.min(...zVals);
    const maxZ = Math.max(...zVals);
    const zSpan = maxZ - minZ || 1;

    const eloVals = rows.map((r) => r.elo);
    const minElo = Math.min(...eloVals);
    const maxElo = Math.max(...eloVals);
    const eloSpan = maxElo - minElo || 1;

    const scored: RacePredictionItem[] = rows
      .map((r) => {
        const normZ = (maxZ - r.bayesianZ) / zSpan; // Lower Z = faster
        const normElo = (r.elo - minElo) / eloSpan;
        const rawComposite = normZ * 54 + normElo * 20 + r.winRate * 16 + r.physics.bonus;
        const compositeScore = Math.max(1, Math.min(99, Math.round(rawComposite)));
        const confidencePct = Math.min(99, Math.round((1 - Math.exp(-r.weightSum / 3.2)) * 100));

        const factors: PredictionFactor[] = [...r.physics.factors];
        if (r.bayesianZ < -0.55) {
          factors.unshift({
            label: tx('Raskest på likt føre', 'Fastest in similar conditions'),
            impact: 'positive',
            detail: tx(`Z ${r.bayesianZ.toFixed(2)} i ${r.rawCount} tester`, `Z ${r.bayesianZ.toFixed(2)} in ${r.rawCount} tests`),
          });
        }
        if (r.elo >= 1535) {
          factors.push({
            label: tx('Slår de andre parene', 'Beats the other pairs'),
            impact: 'positive',
            detail: tx(`Elo ${r.elo} mot resten av skiparken`, `Elo ${r.elo} against the other pairs`),
          });
        }
        if (r.venueHits > 0) {
          factors.push({
            label: tx('Testet her før', 'Tested here before'),
            impact: 'positive',
            detail: tx(`Antall tester her: ${r.venueHits}`, `Tests here: ${r.venueHits}`),
          });
        }
        if (r.rawCount <= 2) {
          factors.push({
            label: tx('Få tester', 'Few tests'),
            impact: 'neutral',
            detail: tx('Svaret er usikkert til du har testet mer', 'The answer is uncertain until you test more'),
          });
        }

        return {
          id: r.ski.id,
          target: 'Ski' as const,
          title: r.ski.nickname || `#${r.ski.id}`,
          subtitle: describeSki(r.ski, (value) => tx(CONSTRUCTION_NAMES_NO[value] || value, value)),
          ski: r.ski,
          compositeScore,
          bayesianZ: r.bayesianZ,
          elo: r.elo,
          winRatePct: Math.round(r.winRate * 100),
          avgConditionMatchPct: Math.round(r.avgSim * 100),
          projectedLagCm: 0,
          sampleCount: r.rawCount,
          effectiveWeight: Number(r.weightSum.toFixed(2)),
          confidencePct,
          physicsBonus: r.physics.bonus,
          factors: factors.slice(0, 4),
          recentBestVenue: r.bestVenue,
        };
      })
      .sort((a, b) => b.compositeScore - a.compositeScore || a.bayesianZ - b.bayesianZ);

    const bestZ = scored[0].bayesianZ;
    return scored.map((item, idx) => ({
      ...item,
      projectedLagCm: idx === 0 ? 0 : Math.max(2, Math.round((item.bayesianZ - bestZ) * 42)),
    }));
  }

  // --- TARGET 2: STONE GRIND STRATEGY ---
  if (params.target === 'Grind') {
    const grindAgg: Record<
      string,
      { zSum: number; wSum: number; winsW: number; simSum: number; count: number; skis: Set<string> }
    > = {};

    for (const ws of weightedSessions) {
      if (!isGlideSession(ws.session) || ws.conditionSimilarity < 0.14) continue;
      const diffs = ws.session.results.map((x) => x.diff_cm || 0);
      if (diffs.length < 2) continue;
      const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length;
      const sd = Math.sqrt(diffs.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / diffs.length) || 1;

      for (const r of ws.session.results) {
        const ski = skis.find((k) => k.id === r.ski_id);
        if (!ski || !params.techniques.includes(ski.technique)) continue;
        if (params.athleteId !== 'ALL' && ski.owner_id !== params.athleteId) continue;
        const grind = (r.grind || ski.grind || '').trim();
        if (!grind || grind === 'None' || grind === 'X' || grind === 'Unknown') continue;

        if (!grindAgg[grind]) {
          grindAgg[grind] = { zSum: 0, wSum: 0, winsW: 0, simSum: 0, count: 0, skis: new Set() };
        }
        const z = ((r.diff_cm || 0) - mean) / sd;
        grindAgg[grind].zSum += z * ws.totalWeight;
        grindAgg[grind].wSum += ws.totalWeight;
        if (r.rank === 1) grindAgg[grind].winsW += ws.totalWeight;
        grindAgg[grind].simSum += ws.conditionSimilarity;
        grindAgg[grind].count++;
        if (r.rank <= 3) grindAgg[grind].skis.add(ski.nickname || `#${ski.id}`);
      }
    }

    const entries = Object.entries(grindAgg)
      .filter(([, v]) => v.count >= params.minTests)
      .map(([grind, v]) => {
        const rawZ = v.zSum / v.wSum;
        const bayesianZ = (v.wSum * rawZ) / (v.wSum + 2.5);
        return {
          grind,
          bayesianZ,
          winRate: v.winsW / v.wSum,
          avgSim: v.simSum / v.count,
          count: v.count,
          wSum: v.wSum,
          skis: Array.from(v.skis).slice(0, 4),
        };
      });

    if (entries.length === 0) return [];
    const minZ = Math.min(...entries.map((e) => e.bayesianZ));
    const maxZ = Math.max(...entries.map((e) => e.bayesianZ));
    const span = maxZ - minZ || 1;

    const scored: RacePredictionItem[] = entries
      .map((e) => {
        const normZ = (maxZ - e.bayesianZ) / span;
        const score = Math.max(1, Math.min(99, Math.round(normZ * 68 + e.winRate * 22)));
        const factors: PredictionFactor[] = [];
        if (e.bayesianZ < -0.3) {
          factors.unshift({
            label: tx('Raskere enn andre slip', 'Faster than other grinds'),
            impact: 'positive',
            detail: tx(`Z ${e.bayesianZ.toFixed(2)} i ${e.count} resultater`, `Z ${e.bayesianZ.toFixed(2)} in ${e.count} results`),
          });
        }
        return {
          id: e.grind,
          target: 'Grind' as const,
          title: e.grind,
          subtitle: tx('Steinslip', 'Stone grind'),
          compositeScore: score,
          bayesianZ: e.bayesianZ,
          elo: Math.round(1500 - e.bayesianZ * 60),
          winRatePct: Math.round(e.winRate * 100),
          avgConditionMatchPct: Math.round(e.avgSim * 100),
          projectedLagCm: 0,
          sampleCount: e.count,
          effectiveWeight: Number(e.wSum.toFixed(2)),
          confidencePct: Math.min(99, Math.round((1 - Math.exp(-e.wSum / 4)) * 100)),
          physicsBonus: 0,
          factors,
          contributingSkis: e.skis,
        };
      })
      .sort((a, b) => b.compositeScore - a.compositeScore);

    const bestZ = scored[0].bayesianZ;
    return scored.map((item, idx) => ({
      ...item,
      projectedLagCm: idx === 0 ? 0 : Math.max(2, Math.round((item.bayesianZ - bestZ) * 40)),
    }));
  }

  // --- TARGET 3: WAX / TOPPING / STRUCTURE PRODUCT RANKER ---
  const prodAgg: Record<
    string,
    { category: string; zSum: number; wSum: number; winsW: number; simSum: number; count: number; bestVenue?: string }
  > = {};

  for (const ws of weightedSessions) {
    if (ws.session.session_type !== 'Product') continue;
    if (params.productCategory !== 'All' && ws.session.product_category !== params.productCategory) continue;
    if (ws.conditionSimilarity < 0.1) continue;

    const diffs = ws.session.results.map((x) => x.diff_cm || 0);
    if (diffs.length < 2) continue;
    const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length;
    const sd = Math.sqrt(diffs.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / diffs.length) || 1;

    for (const r of ws.session.results) {
      const name = (r.product_name || '').trim();
      if (!name) continue;
      if (!prodAgg[name]) {
        prodAgg[name] = {
          category: ws.session.product_category || 'Paraffin',
          zSum: 0,
          wSum: 0,
          winsW: 0,
          simSum: 0,
          count: 0,
          bestVenue: ws.session.location,
        };
      }
      const z = ((r.diff_cm || 0) - mean) / sd;
      prodAgg[name].zSum += z * ws.totalWeight;
      prodAgg[name].wSum += ws.totalWeight;
      if (r.rank === 1) prodAgg[name].winsW += ws.totalWeight;
      prodAgg[name].simSum += ws.conditionSimilarity;
      prodAgg[name].count++;
    }
  }

  const prodEntries = Object.entries(prodAgg).filter(([, v]) => v.count >= Math.min(1, params.minTests));
  if (prodEntries.length === 0) return [];

  const prodStats = prodEntries.map(([name, v]) => {
    const rawZ = v.zSum / v.wSum;
    const bayesianZ = (v.wSum * rawZ) / (v.wSum + 1.5);
    return { name, ...v, bayesianZ, winRate: v.winsW / v.wSum, avgSim: v.simSum / v.count };
  });

  const minPZ = Math.min(...prodStats.map((p) => p.bayesianZ));
  const maxPZ = Math.max(...prodStats.map((p) => p.bayesianZ));
  const pSpan = maxPZ - minPZ || 1;

  const scoredProd: RacePredictionItem[] = prodStats
    .map((p) => {
      const normZ = (maxPZ - p.bayesianZ) / pSpan;
      const score = Math.max(1, Math.min(99, Math.round(normZ * 72 + p.winRate * 28)));
      return {
        id: p.name,
        target: 'Product' as const,
        title: p.name,
        subtitle: tx(PRODUCT_NAMES_NO[p.category] || p.category, p.category),
        compositeScore: score,
        bayesianZ: p.bayesianZ,
        elo: Math.round(1500 - p.bayesianZ * 55),
        winRatePct: Math.round(p.winRate * 100),
        avgConditionMatchPct: Math.round(p.avgSim * 100),
        projectedLagCm: 0,
        sampleCount: p.count,
        effectiveWeight: Number(p.wSum.toFixed(2)),
        confidencePct: Math.min(95, Math.round((1 - Math.exp(-p.wSum / 2.2)) * 100)),
        physicsBonus: 0,
        factors: [
          {
            label: tx('Mot de andre produktene', 'Against the other products'),
            impact: p.bayesianZ <= 0 ? ('positive' as const) : ('negative' as const),
            detail: tx(`Z ${p.bayesianZ.toFixed(2)} i ${p.count} tester`, `Z ${p.bayesianZ.toFixed(2)} in ${p.count} tests`),
          },
          {
            label: tx('Likt føre', 'Similar conditions'),
            impact: p.avgSim >= 0.65 ? ('positive' as const) : ('neutral' as const),
            detail: tx(`${Math.round(p.avgSim * 100)} % likt i temperatur og fuktighet`, `${Math.round(p.avgSim * 100)}% similar in temperature and humidity`),
          },
        ],
        recentBestVenue: p.bestVenue,
      };
    })
    .sort((a, b) => b.compositeScore - a.compositeScore);

  const bestPZ = scoredProd[0].bayesianZ;
  return scoredProd.map((item, idx) => ({
    ...item,
    projectedLagCm: idx === 0 ? 0 : Math.max(2, Math.round((item.bayesianZ - bestPZ) * 35)),
  }));
}

// --- HEAD-TO-HEAD SKI COMPARATOR ENGINE ---
export interface HeadToHeadMatch {
  sessionId: string;
  date: string;
  location: string;
  airTemp: number | null;
  ranks: Record<string, { rank: number; diffCm: number }>;
}

export interface HeadToHeadSummary {
  sharedSessions: HeadToHeadMatch[];
  pairwiseWins: Record<string, number>;
  avgDiffBySki: Record<string, number>;
  avgRankBySki: Record<string, number>;
  tempRangeBySki: Record<string, { min: number; max: number; sweetAvg: number | null }>;
}

export function computeHeadToHead(selectedSkis: Ski[], sessions: TestSession[]): HeadToHeadSummary {
  const ids = selectedSkis.map((s) => s.id);
  const fleetSessions = sessions.filter(isGlideSession);
  const sharedSessions: HeadToHeadMatch[] = [];
  const pairwiseWins: Record<string, number> = {};
  const diffSum: Record<string, number> = {};
  const rankSum: Record<string, number> = {};
  const counts: Record<string, number> = {};
  const tempRangeBySki: Record<string, { min: number; max: number; sweetAvg: number | null }> = {};

  ids.forEach((id) => {
    pairwiseWins[id] = 0;
    diffSum[id] = 0;
    rankSum[id] = 0;
    counts[id] = 0;

    const topTemps: number[] = [];
    const allTemps: number[] = [];
    fleetSessions.forEach((s) => {
      const r = s.results.find((res) => res.ski_id === id);
      if (r && s.air_temp !== null) {
        allTemps.push(s.air_temp);
        if (r.rank <= 3) topTemps.push(s.air_temp);
      }
    });
    tempRangeBySki[id] = {
      min: allTemps.length ? Math.min(...allTemps) : -15,
      max: allTemps.length ? Math.max(...allTemps) : 0,
      sweetAvg: topTemps.length ? topTemps.reduce((a, b) => a + b, 0) / topTemps.length : null,
    };
  });

  for (const s of fleetSessions) {
    const present = ids
      .map((id) => ({ id, res: s.results.find((r) => r.ski_id === id) }))
      .filter((x): x is { id: string; res: NonNullable<typeof x.res> } => Boolean(x.res));

    if (present.length >= 2) {
      const ranks: Record<string, { rank: number; diffCm: number }> = {};
      let bestId = present[0].id;
      let bestRank = present[0].res.rank;
      let bestDiff = present[0].res.diff_cm || 0;

      present.forEach(({ id, res }) => {
        ranks[id] = { rank: res.rank, diffCm: res.diff_cm || 0 };
        diffSum[id] += res.diff_cm || 0;
        rankSum[id] += res.rank;
        counts[id]++;

        if (res.rank < bestRank || (res.rank === bestRank && (res.diff_cm || 0) < bestDiff)) {
          bestRank = res.rank;
          bestDiff = res.diff_cm || 0;
          bestId = id;
        }
      });

      pairwiseWins[bestId]++;
      sharedSessions.push({
        sessionId: s.id,
        date: s.date,
        location: s.location,
        airTemp: s.air_temp,
        ranks,
      });
    }
  }

  const avgDiffBySki: Record<string, number> = {};
  const avgRankBySki: Record<string, number> = {};
  ids.forEach((id) => {
    avgDiffBySki[id] = counts[id] > 0 ? diffSum[id] / counts[id] : 0;
    avgRankBySki[id] = counts[id] > 0 ? rankSum[id] / counts[id] : 0;
  });

  return {
    sharedSessions: sharedSessions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    pairwiseWins,
    avgDiffBySki,
    avgRankBySki,
    tempRangeBySki,
  };
}

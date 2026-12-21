import type { Ski, TestSession } from '../../types';

// --- 2027 WORLD CUP & CHAMPIONSHIP VENUE PRESETS ---
export interface VenuePreset {
  id: string;
  name: string;
  country: string;
  eventTag?: string;
  elevationM: number;
  lat: number;
  lon: number;
  defaultAirTemp: number;
  defaultSnowTemp: number;
  defaultHumidity: number;
  defaultGrain: 'New' | 'Fine' | 'Coarse' | 'Faceted';
  defaultTrack: 'Hard' | 'Glazed' | 'Soft' | 'Wet' | 'Powder';
  climateSummary: string;
  proxyWeights: Record<string, number>; // Venue similarity weights for transfer learning
}

export const VENUE_PRESETS: VenuePreset[] = [
  {
    id: 'falun-2027',
    name: 'Falun — Lugnet',
    country: 'Sweden',
    eventTag: 'FIS World Championships · Feb 24 – Mar 7, 2027',
    elevationM: 190,
    lat: 60.619,
    lon: 15.661,
    defaultAirTemp: -5,
    defaultSnowTemp: -6,
    defaultHumidity: 78,
    defaultGrain: 'Fine',
    defaultTrack: 'Hard',
    climateSummary: 'Low-altitude Dalarna inland climate; transformed artificial/natural base that glazes quickly in sun.',
    proxyWeights: {
      Falun: 1.75,
      Lillehammer: 1.35,
      Oslo: 1.25,
      Holmenkollen: 1.25,
      Östersund: 1.3,
      Lahti: 1.3,
      Trondheim: 1.25,
      Ruka: 1.1,
    },
  },
  {
    id: 'holmenkollen',
    name: 'Oslo — Holmenkollen',
    country: 'Norway',
    eventTag: 'World Cup 50km Classic/Skate',
    elevationM: 325,
    lat: 59.964,
    lon: 10.667,
    defaultAirTemp: -1,
    defaultSnowTemp: -2,
    defaultHumidity: 88,
    defaultGrain: 'Coarse',
    defaultTrack: 'Wet',
    climateSummary: 'Maritime fjord humidity, frequent fog, high-moisture transformed tracks near 0°C.',
    proxyWeights: {
      Holmenkollen: 1.75,
      Oslo: 1.75,
      Drammen: 1.4,
      Trondheim: 1.35,
      Falun: 1.25,
      Lillehammer: 1.2,
      Lahti: 1.2,
    },
  },
  {
    id: 'ruka',
    name: 'Ruka — Kuusamo',
    country: 'Finland',
    eventTag: 'World Cup Opener',
    elevationM: 310,
    lat: 66.167,
    lon: 29.136,
    defaultAirTemp: -9,
    defaultSnowTemp: -10,
    defaultHumidity: 82,
    defaultGrain: 'Fine',
    defaultTrack: 'Hard',
    climateSummary: 'Early-season subarctic cold with stored snow base and aggressive fresh cold crystals.',
    proxyWeights: {
      Ruka: 1.75,
      Beitostølen: 1.25,
      Lillehammer: 1.15,
      Falun: 1.1,
    },
  },
  {
    id: 'lillehammer',
    name: 'Lillehammer — Birkebeineren',
    country: 'Norway',
    eventTag: 'World Cup Classic & Skiathlon',
    elevationM: 485,
    lat: 61.132,
    lon: 10.506,
    defaultAirTemp: -4,
    defaultSnowTemp: -5,
    defaultHumidity: 80,
    defaultGrain: 'Fine',
    defaultTrack: 'Hard',
    climateSummary: 'Dry inland Norwegian winter tracks; firm corduroy climbs and fast stadium descents.',
    proxyWeights: {
      Lillehammer: 1.75,
      Falun: 1.35,
      Beitostølen: 1.3,
      Ruka: 1.15,
      Canmore: 1.1,
    },
  },
  {
    id: 'davos',
    name: 'Davos — Flüela',
    country: 'Switzerland',
    eventTag: 'High-Altitude World Cup',
    elevationM: 1560,
    lat: 46.803,
    lon: 9.836,
    defaultAirTemp: -7,
    defaultSnowTemp: -9,
    defaultHumidity: 62,
    defaultGrain: 'Faceted',
    defaultTrack: 'Hard',
    climateSummary: 'High alpine dry cold, abrasive cold-crystal friction, low relative humidity.',
    proxyWeights: {
      Davos: 1.75,
      Toblach: 1.45,
      'Val di Fiemme': 1.3,
      Canmore: 1.35,
      Goms: 1.4,
      Seefeld: 1.25,
    },
  },
  {
    id: 'toblach',
    name: 'Toblach — Nordic Arena',
    country: 'Italy',
    eventTag: 'Tour de Ski Stage',
    elevationM: 1256,
    lat: 46.726,
    lon: 12.222,
    defaultAirTemp: -6,
    defaultSnowTemp: -8,
    defaultHumidity: 68,
    defaultGrain: 'Fine',
    defaultTrack: 'Glazed',
    climateSummary: 'Dolomites valley inversion cold; dense artificial ribbon with glazed morning corners.',
    proxyWeights: {
      Toblach: 1.75,
      'Val di Fiemme': 1.5,
      Davos: 1.4,
      Oberstdorf: 1.25,
      Seefeld: 1.3,
      Canmore: 1.2,
    },
  },
  {
    id: 'val-di-fiemme',
    name: 'Val di Fiemme — Lago di Tesero',
    country: 'Italy',
    eventTag: 'Tour de Ski Final / Alpine Venue',
    elevationM: 860,
    lat: 46.286,
    lon: 11.519,
    defaultAirTemp: -2,
    defaultSnowTemp: -4,
    defaultHumidity: 74,
    defaultGrain: 'Coarse',
    defaultTrack: 'Glazed',
    climateSummary: 'Sun-exposed artificial Dolomite snow; sharp freeze-thaw cycles and icy morning base.',
    proxyWeights: {
      'Val di Fiemme': 1.75,
      Toblach: 1.5,
      Davos: 1.3,
      Oberstdorf: 1.25,
      Falun: 1.15,
    },
  },
  {
    id: 'canmore',
    name: 'Canmore — Nordic Centre',
    country: 'Canada',
    eventTag: 'North American World Cup',
    elevationM: 1400,
    lat: 51.093,
    lon: -115.388,
    defaultAirTemp: -8,
    defaultSnowTemp: -10,
    defaultHumidity: 58,
    defaultGrain: 'Faceted',
    defaultTrack: 'Hard',
    climateSummary: 'Rocky Mountain continental dry snow; squeaky cold friction with chinook swings.',
    proxyWeights: {
      Canmore: 1.75,
      Davos: 1.35,
    },
  },
  {
    id: 'custom',
    name: 'Custom / Any Venue',
    country: 'Global',
    elevationM: 350,
    lat: 60.619,
    lon: 15.661,
    defaultAirTemp: -5,
    defaultSnowTemp: -6,
    defaultHumidity: 75,
    defaultGrain: 'Fine',
    defaultTrack: 'Hard',
    climateSummary: 'Equal-weight global prediction using purely snow physics, temperature, humidity, and recency.',
    proxyWeights: {},
  },
];

// --- STONE GRIND PHYSICS LIBRARY ---
interface GrindProfile {
  family: 'Fine Linear' | 'Medium Linear' | 'Coarse / Wet' | 'Universal';
  idealMinC: number;
  idealMaxC: number;
  idealHumidity: 'Low' | 'Medium' | 'High';
  trackPreference: ('Hard' | 'Glazed' | 'Soft' | 'Wet' | 'Powder')[];
}

const GRIND_LIBRARY: Record<string, GrindProfile> = {
};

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
  for (const [proxy, weight] of Object.entries(preset.proxyWeights)) {
    if (sLoc.includes(proxy.toLowerCase())) {
      return weight;
    }
  }
  return 1.0;
}

function evaluateCamberAndGrindPhysics(
  ski: Ski,
  params: RacePredictionParams
): { bonus: number; factors: PredictionFactor[] } {
  let bonus = 0;
  const factors: PredictionFactor[] = [];

  // 1. Construction match
  if (params.airTemp <= -8 && ski.construction === 'Cold') {
    bonus += 6;
    factors.push({ label: 'Cold Construction', impact: 'positive', detail: 'Matched to sub -8°C dry friction' });
  } else if (params.airTemp >= -1 && (ski.construction === 'Warm' || ski.construction === 'Wet')) {
    bonus += 6;
    factors.push({ label: 'Warm/Wet Profile', impact: 'positive', detail: 'High water-clearance camber for near-zero tracks' });
  } else if (params.airTemp > -8 && params.airTemp < -1 && ski.construction === 'Universal') {
    bonus += 4;
    factors.push({ label: 'Universal Balance', impact: 'positive', detail: 'Optimal mid-range pressure distribution' });
  }

  // 2. Stone grind physics match
  const grindKey = (ski.grind || '').trim().toUpperCase();
  const gProfile = GRIND_LIBRARY[grindKey];
  if (gProfile) {
    if (params.snowTemp >= gProfile.idealMinC && params.snowTemp <= gProfile.idealMaxC) {
      bonus += 5;
      factors.push({
        label: `Grind ${grindKey} Window`,
        impact: 'positive',
        detail: `${gProfile.family} optimal for ${gProfile.idealMinC}°C to ${gProfile.idealMaxC}°C`,
      });
    } else if (Math.abs(params.snowTemp - (gProfile.idealMinC + gProfile.idealMaxC) / 2) > 9) {
      bonus -= 4;
      factors.push({
        label: `Grind ${grindKey} Out-of-Band`,
        impact: 'negative',
        detail: `Outside nominal ${gProfile.idealMinC}°C..${gProfile.idealMaxC}°C range`,
      });
    }
    if (gProfile.trackPreference.includes(params.trackState)) {
      bonus += 3;
    }
  }

  // 3. Camber DNA (FA/HR/P1/P2) match to track state
  if (typeof ski.hr === 'number' && ski.hr > 0) {
    if ((params.trackState === 'Hard' || params.trackState === 'Glazed') && ski.hr <= 2.4) {
      bonus += 4;
      factors.push({ label: 'Low-Gap Tracking', impact: 'positive', detail: `HR ${ski.hr.toFixed(1)}mm stabilizes on ${params.trackState.toLowerCase()} base` });
    } else if ((params.trackState === 'Soft' || params.trackState === 'Wet') && ski.hr >= 2.5) {
      bonus += 4;
      factors.push({ label: 'High-Bridge Clearance', impact: 'positive', detail: `HR ${ski.hr.toFixed(1)}mm prevents suction in ${params.trackState.toLowerCase()} snow` });
    }
  }

  return { bonus, factors };
}

export function run2027Prediction(
  skis: Ski[],
  sessions: TestSession[],
  params: RacePredictionParams
): RacePredictionItem[] {
  const onlyCurrentGrind = params.onlyCurrentGrind ?? true;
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
        const physics = evaluateCamberAndGrindPhysics(ski, params);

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
            label: 'Fastest Kernel Z-Score',
            impact: 'positive',
            detail: `EB Z ${r.bayesianZ.toFixed(2)} across ${r.rawCount} matched sessions`,
          });
        }
        if (r.elo >= 1535) {
          factors.push({
            label: 'High Pairwise Elo',
            impact: 'positive',
            detail: `Elo ${r.elo} in head-to-head fleet battles`,
          });
        }
        if (r.venueHits > 0) {
          factors.push({
            label: 'Venue Proxy Proven',
            impact: 'positive',
            detail: `${r.venueHits} matched test${r.venueHits > 1 ? 's' : ''} on ${preset.name.split('—')[0].trim()} analog tracks`,
          });
        }
        if (r.rawCount <= 2) {
          factors.push({
            label: 'Shrunk Low Sample',
            impact: 'neutral',
            detail: `Only ${r.rawCount} test${r.rawCount > 1 ? 's' : ''}; Bayesian prior applied`,
          });
        }

        return {
          id: r.ski.id,
          target: 'Ski' as const,
          title: r.ski.nickname || `#${r.ski.id}`,
          subtitle: `${r.ski.brand} ${r.ski.model || ''} · ${r.ski.grind || 'Base'} · ${r.ski.construction}`.replace(/\s+/g, ' '),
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
        const gProf = GRIND_LIBRARY[grind.toUpperCase()];
        let physicsBonus = 0;
        const factors: PredictionFactor[] = [];
        if (gProf) {
          if (params.snowTemp >= gProf.idealMinC && params.snowTemp <= gProf.idealMaxC) {
            physicsBonus += 7;
            factors.push({
              label: 'Thermal Window Match',
              impact: 'positive',
              detail: `${gProf.family} calibrated for ${gProf.idealMinC}°C..${gProf.idealMaxC}°C`,
            });
          }
          if (gProf.trackPreference.includes(params.trackState)) {
            physicsBonus += 4;
            factors.push({
              label: `${params.trackState} Track Fit`,
              impact: 'positive',
              detail: 'Micro-groove drainage matches track state',
            });
          }
        }
        return {
          grind,
          bayesianZ,
          winRate: v.winsW / v.wSum,
          avgSim: v.simSum / v.count,
          count: v.count,
          wSum: v.wSum,
          skis: Array.from(v.skis).slice(0, 4),
          physicsBonus,
          factors,
        };
      });

    if (entries.length === 0) return [];
    const minZ = Math.min(...entries.map((e) => e.bayesianZ));
    const maxZ = Math.max(...entries.map((e) => e.bayesianZ));
    const span = maxZ - minZ || 1;

    const scored: RacePredictionItem[] = entries
      .map((e) => {
        const normZ = (maxZ - e.bayesianZ) / span;
        const score = Math.max(1, Math.min(99, Math.round(normZ * 68 + e.winRate * 22 + e.physicsBonus)));
        const factors = [...e.factors];
        if (e.bayesianZ < -0.3) {
          factors.unshift({
            label: 'Fleet-Wide Speed Edge',
            impact: 'positive',
            detail: `EB Z ${e.bayesianZ.toFixed(2)} across ${e.count} starts`,
          });
        }
        return {
          id: e.grind,
          target: 'Grind' as const,
          title: e.grind,
          subtitle: GRIND_LIBRARY[e.grind.toUpperCase()]?.family || 'Stone Grind Pattern',
          compositeScore: score,
          bayesianZ: e.bayesianZ,
          elo: Math.round(1500 - e.bayesianZ * 60),
          winRatePct: Math.round(e.winRate * 100),
          avgConditionMatchPct: Math.round(e.avgSim * 100),
          projectedLagCm: 0,
          sampleCount: e.count,
          effectiveWeight: Number(e.wSum.toFixed(2)),
          confidencePct: Math.min(99, Math.round((1 - Math.exp(-e.wSum / 4)) * 100)),
          physicsBonus: e.physicsBonus,
          factors: factors.slice(0, 4),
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
        subtitle: `${p.category} · Matched Product Test`,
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
            label: 'Chemistry Margin',
            impact: p.bayesianZ <= 0 ? ('positive' as const) : ('negative' as const),
            detail: `EB Z ${p.bayesianZ.toFixed(2)} across ${p.count} product test${p.count > 1 ? 's' : ''}`,
          },
          {
            label: 'Condition Fit',
            impact: p.avgSim >= 0.65 ? ('positive' as const) : ('neutral' as const),
            detail: `${Math.round(p.avgSim * 100)}% thermal & moisture match`,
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

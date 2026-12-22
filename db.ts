import type { Athlete, Ski, TeamProfile, Tester, TestResult, TestSession } from './types';

export const STORAGE_KEYS = {
  SKIS: 'godglid_demo_skis_v4',
  SESSIONS: 'godglid_demo_sessions_v4',
  ATHLETES: 'godglid_demo_athletes_v4',
  TESTERS: 'godglid_demo_testers_v4',
  TEAM: 'godglid_demo_team_v4',
  THEME: 'godglid_theme',
};

/** Starting list for new teams: generic names, since each team fills in the products it owns. */
export const DEFAULT_WAX_INVENTORY: string[] = [
  'Glider kald',
  'Glider middels',
  'Glider varm',
  'Topping kald',
  'Topping varm',
  'Grunnvoks',
  'Festevoks kald',
  'Festevoks middels',
  'Festevoks varm',
  'Klister',
];

// --- DEMO DATA ---
// Everything below is invented. Results are calculated from the made-up properties of each pair,
// so the demo has patterns to find without using anyone's real tests.

export const DEMO_TEAM: TeamProfile = {
  id: 'team_2027_demo',
  name: 'Demo Team',
  created_at: '2025-11-01T00:00:00.000Z',
  inviteCode: 'DEMO27',
  waxInventory: DEFAULT_WAX_INVENTORY,
};

export const INITIAL_ATHLETES: Athlete[] = [
  { id: 'ath_demo', name: 'Demo Skier', avatar_initials: 'DS', team: 'Demo Team' },
];

export const INITIAL_TESTERS: Tester[] = [
  { id: 'tester_1', name: 'Demo Technician', initials: 'DT' },
];

interface DemoPair {
  id: string;
  technique: Ski['technique'];
  construction: Ski['construction'];
  grind: string;
  /** Snow temperature where the pair glides best. */
  bestTemp: number;
  /** Centimetres lost even in perfect conditions. */
  baseLag: number;
  /** Grip from 1 to 10, classic pairs only. */
  grip?: number;
}

const PAIRS: DemoPair[] = [
  { id: 'S1', technique: 'Skate', construction: 'Cold', grind: 'Demo fin', bestTemp: -14, baseLag: 0 },
  { id: 'S2', technique: 'Skate', construction: 'Cold', grind: 'Demo fin', bestTemp: -11, baseLag: 14 },
  { id: 'S3', technique: 'Skate', construction: 'Universal', grind: 'Demo medium', bestTemp: -7, baseLag: 4 },
  { id: 'S4', technique: 'Skate', construction: 'Universal', grind: 'Demo medium', bestTemp: -5, baseLag: 22 },
  { id: 'S5', technique: 'Skate', construction: 'Warm', grind: 'Demo grov', bestTemp: -2, baseLag: 6 },
  { id: 'S6', technique: 'Skate', construction: 'Wet', grind: 'Demo grov', bestTemp: 0, baseLag: 0 },
  { id: 'K1', technique: 'Classic', construction: 'Cold', grind: 'Demo fin', bestTemp: -10, baseLag: 3, grip: 6 },
  { id: 'K2', technique: 'Classic', construction: 'Universal', grind: 'Demo medium', bestTemp: -5, baseLag: 0, grip: 8 },
  { id: 'K3', technique: 'Classic', construction: 'Universal', grind: 'Demo medium', bestTemp: -4, baseLag: 18, grip: 9 },
  { id: 'K4', technique: 'Classic', construction: 'Warm', grind: 'Demo grov', bestTemp: -1, baseLag: 5, grip: 5 },
];

const CAMBER: Record<string, Pick<Ski, 'fa' | 'hr' | 'p1' | 'p2'>> = {
  Cold: { fa: 76, hr: 2.1, p1: 23, p2: 25 },
  Universal: { fa: 81, hr: 2.4, p1: 19, p2: 20 },
  Warm: { fa: 85, hr: 2.7, p1: 16, p2: 17 },
  Wet: { fa: 88, hr: 2.9, p1: 14, p2: 15 },
};

export const INITIAL_SKIS: Ski[] = PAIRS.map((p) => ({
  id: p.id,
  owner_id: 'ath_demo',
  brand: 'Demo',
  model: p.technique === 'Skate' ? 'Skøyteski' : 'Klassiskski',
  technique: p.technique,
  construction: p.construction,
  grind: p.grind,
  structure: 'None',
  ...CAMBER[p.construction],
  is_active: true,
  created_at: '2025-11-01T00:00:00.000Z',
}));

/** Repeatable day-to-day variation of up to 10 cm, so the demo looks the same on every visit. */
function variation(seed: string): number {
  let hash = 7;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) % 9973;
  return hash % 11;
}

function rankByLag(entries: Array<{ lag: number } & Partial<TestResult>>, sessionId: string): TestResult[] {
  const sorted = [...entries].sort((a, b) => a.lag - b.lag);
  return sorted.map(({ lag, ...entry }, i) => ({
    ...entry,
    id: `${sessionId}-${i + 1}`,
    rank: i + 1,
    diff_cm: lag - sorted[0].lag,
  }));
}

function demoSession(
  date: string,
  location: string,
  snowTemp: number,
  kind: string,
  patch: Partial<TestSession>
): TestSession {
  return {
    id: `demo-${date}-${kind}`,
    date,
    location,
    session_type: 'Fleet',
    test_mode: 'Hardware',
    protocol: 'Glide',
    tester_name: 'Demo Technician',
    air_temp: snowTemp + 1,
    snow_temp: snowTemp,
    humidity: snowTemp > -3 ? 88 : snowTemp > -9 ? 76 : 62,
    snow_type: snowTemp > -1 ? 'Wet' : snowTemp > -9 ? 'Transformed' : 'Dry',
    grain_shape: snowTemp > -1 ? 'Coarse' : 'Fine',
    track_state: snowTemp > -1 ? 'Wet' : 'Hard',
    notes: 'Oppdiktet eksempeltest',
    results: [],
    ...patch,
  };
}

const glideLag = (pair: DemoPair, snowTemp: number, seed: string) =>
  Math.round(pair.baseLag + Math.abs(pair.bestTemp - snowTemp) * 6 + variation(pair.id + seed));

function glideTest(date: string, location: string, snowTemp: number, technique: Ski['technique']) {
  const session = demoSession(date, location, snowTemp, `glid-${technique}`, {});
  const pairs = PAIRS.filter((p) => p.technique === technique);
  session.results = rankByLag(
    pairs.map((p) => ({ ski_id: p.id, grind: p.grind, structure: 'None', lag: glideLag(p, snowTemp, date) })),
    session.id
  );
  session.results[0].is_race_pair = true;
  return session;
}

function kickTest(date: string, location: string, snowTemp: number) {
  const session = demoSession(date, location, snowTemp, 'feste', { protocol: 'Kick' });
  session.results = PAIRS.flatMap((p) => {
    if (p.grip === undefined) return [];
    // Two waxes are compared, and the pairs swap wax from test to test
    const coldWax = (Number(p.id.slice(1)) + Number(date.slice(5, 7))) % 2 === 0;
    const rightWax = coldWax === snowTemp < -5;
    const kick = Math.min(10, Math.max(1, p.grip + (variation(p.id + date) % 3) - (rightWax ? 0 : 2)));
    const glide = Math.max(1, 9 - Math.round(glideLag(p, snowTemp, date) / 15));
    return [
      {
        ski_id: p.id,
        grind: p.grind,
        kick_score: kick,
        glide_score: glide,
        kick_base: 'Grunnvoks',
        kick_top: coldWax ? 'Festevoks kald' : 'Festevoks middels',
      },
    ];
  })
    .sort((a, b) => b.kick_score - a.kick_score || b.glide_score - a.glide_score)
    .map((r, i) => ({ ...r, id: `${session.id}-${i + 1}`, rank: i + 1, diff_cm: 0 }));
  return session;
}

/** Compares structures or waxes on one pair; lags are given directly. */
function productTest(
  date: string,
  location: string,
  snowTemp: number,
  category: NonNullable<TestSession['product_category']>,
  lags: Record<string, number>
) {
  const session = demoSession(date, location, snowTemp, category.toLowerCase(), {
    session_type: 'Product',
    test_mode: category === 'Structure' ? 'Hardware' : 'Chemistry',
    product_category: category,
  });
  session.results = rankByLag(
    Object.entries(lags).map(([product_name, lag], i) => ({
      ski_id: 'S3',
      product_name,
      bib: String(i + 1),
      lag,
    })),
    session.id
  );
  return session;
}

export const INITIAL_SESSIONS: TestSession[] = [
  glideTest('2025-12-06', 'Demo stadion', -12, 'Skate'),
  glideTest('2025-12-20', 'Demo skogen', -7, 'Skate'),
  glideTest('2026-01-10', 'Demo fjellet', -15, 'Skate'),
  glideTest('2026-01-11', 'Demo fjellet', -11, 'Classic'),
  kickTest('2026-01-24', 'Demo skogen', -6),
  glideTest('2026-02-07', 'Demo stadion', -4, 'Skate'),
  glideTest('2026-02-21', 'Demo stadion', 0, 'Skate'),
  kickTest('2026-03-07', 'Demo stadion', -2),
  glideTest('2026-11-21', 'Demo fjellet', -9, 'Skate'),
  glideTest('2026-11-28', 'Demo skogen', -5, 'Classic'),
  productTest('2026-12-02', 'Demo stadion', -6, 'Structure', {
    'Ingen struktur': 24,
    'Lineær 0,5 mm': 0,
    'Lineær 1 mm': 12,
    'Brutt 1 mm': 31,
  }),
  productTest('2026-12-05', 'Demo stadion', -5, 'Topping', {
    'Topping kald': 9,
    'Topping varm': 0,
    'Uten topping': 38,
  }),
  glideTest('2026-12-09', 'Demo skogen', -3, 'Skate'),
  kickTest('2026-12-12', 'Demo fjellet', -8),
  glideTest('2026-12-16', 'Demo stadion', -6, 'Skate'),
].sort((a, b) => b.date.localeCompare(a.date));

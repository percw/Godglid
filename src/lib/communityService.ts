import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  CommunityContributor,
  CommunityEntry,
  CommunityTeaser,
  CommunityTest,
  Ski,
  TestSession,
} from '../../types';
import { db, handleFirestoreError, OperationType } from './firebase';

const ALIAS_STORAGE_KEY = 'godglid_community_alias_v1';
const REGION_STORAGE_KEY = 'godglid_community_region_v1';

export const COMMUNITY_REGIONS = [
  'Norway — Innlandet / Lillehammer',
  'Norway — Oslo / Holmenkollen',
  'Norway — Trøndelag / Midt-Norge',
  'Norway — Vestlandet / Sørlandet',
  'Norway — Nord-Norge',
  'Sweden — Dalarna / Falun',
  'Sweden — Östersund / North',
  'Finland — Vuokatti / Ruka',
  'Central Europe — Alps',
  'North America',
  'International',
] as const;

export function getSavedCommunityIdentity(): { alias: string; region: string } {
  try {
    return {
      alias: localStorage.getItem(ALIAS_STORAGE_KEY) || '',
      region: localStorage.getItem(REGION_STORAGE_KEY) || COMMUNITY_REGIONS[0],
    };
  } catch {
    return { alias: '', region: COMMUNITY_REGIONS[0] };
  }
}

export function saveCommunityIdentity(alias: string, region: string): void {
  try {
    localStorage.setItem(ALIAS_STORAGE_KEY, alias.slice(0, 60));
    localStorage.setItem(REGION_STORAGE_KEY, region.slice(0, 60));
  } catch {
    // ignore storage errors
  }
}

function clampNumber(val: number | null | undefined, min: number, max: number): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  return Math.max(min, Math.min(max, Math.round(val * 10) / 10));
}

function sanitizeText(val: string | null | undefined, maxLen: number, fallback = ''): string {
  const clean = String(val ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return fallback;
  return clean.slice(0, maxLen);
}

/**
 * Strips all private team metadata (athlete names, emails, private ski sticker IDs,
 * technician names, and free-text notes) so only pure physics, wax, grind & cm-delta
 * telemetry enters the Open Glide Network.
 */
export function buildAnonymizedCommunityPayload(
  session: TestSession,
  skis: Ski[],
  meta: {
    contributorUid: string;
    contributorAlias: string;
    region: string;
  }
): {
  testId: string;
  communityTest: Omit<CommunityTest, 'createdAt'>;
  teaser: Omit<CommunityTeaser, 'createdAt'>;
} {
  const skiMap = new Map(skis.map((s) => [s.id, s]));
  // Kick tests on ski pairs are also stored as 'Chemistry', so session_type decides when present
  const isProduct = session.session_type
    ? session.session_type === 'Product'
    : session.test_mode === 'Chemistry';

  const sorted = [...session.results]
    .sort((a, b) => (a.rank || 99) - (b.rank || 99))
    .slice(0, 24);

  const techniquesSeen = new Set<'Skate' | 'Classic'>();

  const entries: CommunityEntry[] = sorted.map((res, idx) => {
    const ski = res.ski_id ? skiMap.get(res.ski_id) : undefined;
    if (ski?.technique) techniquesSeen.add(ski.technique);

    const grind = sanitizeText(res.grind || ski?.grind, 60) || null;
    const construction = sanitizeText(ski?.construction, 40) || null;
    const structure = sanitizeText(res.structure || ski?.structure, 60) || null;

    let label: string;
    if (isProduct) {
      label = sanitizeText(
        res.product_name || res.topping || res.wax || `Product ${idx + 1}`,
        90,
        `Product ${idx + 1}`
      );
    } else {
      // NEVER include private ski_id, nickname, or owner_id!
      const parts = [
        grind ? `Grind ${grind}` : null,
        construction && construction !== 'Unknown' ? construction : null,
        ski?.technique || null,
        structure && structure !== 'None' ? structure : null,
      ].filter(Boolean);
      label = sanitizeText(
        parts.length > 0 ? parts.join(' · ') : `Test Pair ${String.fromCharCode(65 + (idx % 26))}`,
        90,
        `Test Pair ${idx + 1}`
      );
    }

    return {
      rank: Math.max(1, Math.round(res.rank || idx + 1)),
      label,
      grind,
      construction,
      structure,
      diffCm: Math.max(0, Math.min(5000, Math.round((res.diff_cm || 0) * 10) / 10)),
    };
  });

  if (entries.length === 0) {
    throw new Error('Session must contain at least one test entry before sharing.');
  }

  const technique: 'Skate' | 'Classic' | 'Mixed' =
    techniquesSeen.size === 1
      ? Array.from(techniquesSeen)[0]
      : session.protocol === 'Kick'
      ? 'Classic'
      : 'Mixed';

  const winner = entries[0];
  const safeAlias = sanitizeText(meta.contributorAlias, 60, 'Nordic Service Tech');
  const safeRegion = sanitizeText(meta.region, 60, 'Norway');
  const safeLocation = sanitizeText(session.location, 120, 'Nordic Venue');
  const safeDate = sanitizeText(session.date, 20, new Date().toISOString().split('T')[0]);
  const safeSnowType = sanitizeText(session.snow_type, 60, 'Transformed');
  const safeGrain = sanitizeText(session.grain_shape, 40) || null;
  const safeTrack = sanitizeText(session.track_state, 40) || null;

  const airTemp = clampNumber(session.air_temp, -50, 35);
  const snowTemp = clampNumber(session.snow_temp, -50, 20);
  const humidity = clampNumber(session.humidity, 0, 100);

  const testId = `ct_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const sessionType: 'Fleet' | 'Product' = isProduct ? 'Product' : 'Fleet';
  const productCategory =
    isProduct &&
    session.product_category &&
    ['Paraffin', 'Topping', 'Structure', 'Other'].includes(session.product_category)
      ? session.product_category
      : null;

  const communityTest: Omit<CommunityTest, 'createdAt'> = {
    id: testId,
    contributorUid: meta.contributorUid,
    contributorAlias: safeAlias,
    region: safeRegion,
    location: safeLocation,
    date: safeDate,
    sessionType,
    productCategory,
    protocol: session.protocol === 'Kick' ? 'Kick' : 'Glide',
    technique,
    isBlindTest: Boolean(session.is_blind_test),
    airTemp,
    snowTemp,
    humidity,
    snowType: safeSnowType,
    grainShape: safeGrain,
    trackState: safeTrack,
    winningLabel: sanitizeText(winner.label, 120, 'Winner'),
    winningGrind: winner.grind || null,
    winningConstruction: winner.construction || null,
    entries,
    visibility: 'community',
  };

  const teaser: Omit<CommunityTeaser, 'createdAt'> = {
    id: testId,
    contributorUid: meta.contributorUid,
    contributorAlias: safeAlias,
    region: safeRegion,
    location: safeLocation,
    date: safeDate,
    sessionType,
    productCategory,
    technique,
    airTemp,
    snowTemp,
    humidity,
    snowType: safeSnowType,
    entryCount: entries.length,
    visibility: 'teaser',
  };

  return { testId, communityTest, teaser };
}

export async function fetchMyContributorStatus(uid: string): Promise<CommunityContributor | null> {
  const path = `communityContributors/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'communityContributors', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: d.uid,
      alias: d.alias,
      region: d.region,
      contributionCount: Number(d.contributionCount || 0),
      lastTestId: d.lastTestId || '',
      firstContributedAt: d.firstContributedAt?.toDate?.()?.toISOString?.(),
      lastContributedAt: d.lastContributedAt?.toDate?.()?.toISOString?.(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchCommunityTeasers(maxDocs = 80): Promise<CommunityTeaser[]> {
  const path = 'communityTeasers';
  try {
    const q = query(
      collection(db, 'communityTeasers'),
      where('visibility', '==', 'teaser'),
      limit(maxDocs)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: d.id,
          contributorUid: d.contributorUid,
          contributorAlias: d.contributorAlias,
          region: d.region,
          location: d.location,
          date: d.date,
          sessionType: d.sessionType,
          productCategory: d.productCategory ?? null,
          technique: d.technique,
          airTemp: typeof d.airTemp === 'number' ? d.airTemp : null,
          snowTemp: typeof d.snowTemp === 'number' ? d.snowTemp : null,
          humidity: typeof d.humidity === 'number' ? d.humidity : null,
          snowType: d.snowType,
          entryCount: Number(d.entryCount || 1),
          visibility: 'teaser' as const,
          createdAt: d.createdAt?.toDate?.()?.toISOString?.(),
        };
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchCommunityTests(maxDocs = 120): Promise<CommunityTest[]> {
  const path = 'communityTests';
  try {
    const q = query(
      collection(db, 'communityTests'),
      where('visibility', '==', 'community'),
      limit(maxDocs)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: d.id,
          contributorUid: d.contributorUid,
          contributorAlias: d.contributorAlias,
          region: d.region,
          location: d.location,
          date: d.date,
          sessionType: d.sessionType,
          productCategory: d.productCategory ?? null,
          protocol: d.protocol,
          technique: d.technique,
          isBlindTest: Boolean(d.isBlindTest),
          airTemp: typeof d.airTemp === 'number' ? d.airTemp : null,
          snowTemp: typeof d.snowTemp === 'number' ? d.snowTemp : null,
          humidity: typeof d.humidity === 'number' ? d.humidity : null,
          snowType: d.snowType,
          grainShape: d.grainShape ?? null,
          trackState: d.trackState ?? null,
          winningLabel: d.winningLabel,
          winningGrind: d.winningGrind ?? null,
          winningConstruction: d.winningConstruction ?? null,
          entries: Array.isArray(d.entries) ? d.entries : [],
          visibility: 'community' as const,
          createdAt: d.createdAt?.toDate?.()?.toISOString?.(),
        };
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * Atomically publishes the anonymized test, its public teaser card, and updates
 * the user's Give-to-Get contributor record in a single Firestore batch.
 */
export async function publishAnonymizedCommunityTest(
  session: TestSession,
  skis: Ski[],
  meta: {
    contributorUid: string;
    contributorAlias: string;
    region: string;
    existingContributor: CommunityContributor | null;
  }
): Promise<{ test: CommunityTest; contributor: CommunityContributor }> {
  const { testId, communityTest, teaser } = buildAnonymizedCommunityPayload(session, skis, meta);
  saveCommunityIdentity(communityTest.contributorAlias, communityTest.region);

  const batch = writeBatch(db);
  const testRef = doc(db, 'communityTests', testId);
  const teaserRef = doc(db, 'communityTeasers', testId);
  const contribRef = doc(db, 'communityContributors', meta.contributorUid);

  batch.set(testRef, {
    ...communityTest,
    createdAt: serverTimestamp(),
  });

  batch.set(teaserRef, {
    ...teaser,
    createdAt: serverTimestamp(),
  });

  const nextCount = (meta.existingContributor?.contributionCount || 0) + 1;
  if (meta.existingContributor) {
    batch.update(contribRef, {
      alias: communityTest.contributorAlias,
      region: communityTest.region,
      contributionCount: nextCount,
      lastTestId: testId,
      lastContributedAt: serverTimestamp(),
    });
  } else {
    batch.set(contribRef, {
      uid: meta.contributorUid,
      alias: communityTest.contributorAlias,
      region: communityTest.region,
      contributionCount: 1,
      lastTestId: testId,
      firstContributedAt: serverTimestamp(),
      lastContributedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `communityTests/${testId}`);
  }

  const nowIso = new Date().toISOString();
  return {
    test: { ...communityTest, createdAt: nowIso },
    contributor: {
      uid: meta.contributorUid,
      alias: communityTest.contributorAlias,
      region: communityTest.region,
      contributionCount: nextCount,
      lastTestId: testId,
      firstContributedAt: meta.existingContributor?.firstContributedAt || nowIso,
      lastContributedAt: nowIso,
    },
  };
}

export async function deleteOwnCommunityTest(testId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'communityTests', testId));
  batch.delete(doc(db, 'communityTeasers', testId));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `communityTests/${testId}`);
  }
}

export interface CommunityLeaderboardRow {
  label: string;
  category: 'Product' | 'Grind';
  wins: number;
  appearances: number;
  winRate: number;
  avgDiffCm: number;
  avgTemp: number | null;
  venues: string[];
}

export function computeCommunityLeaderboards(tests: CommunityTest[]): {
  topProducts: CommunityLeaderboardRow[];
  topGrinds: CommunityLeaderboardRow[];
} {
  const productMap = new Map<
    string,
    { wins: number; appearances: number; diffSum: number; temps: number[]; venues: Set<string> }
  >();
  const grindMap = new Map<
    string,
    { wins: number; appearances: number; diffSum: number; temps: number[]; venues: Set<string> }
  >();

  tests.forEach((t) => {
    if (t.protocol === 'Kick') return; // These lists rank glide
    const isProduct = t.sessionType === 'Product';
    t.entries.forEach((entry) => {
      if (isProduct) {
        const key = entry.label.trim();
        if (!key) return;
        const cur = productMap.get(key) || {
          wins: 0,
          appearances: 0,
          diffSum: 0,
          temps: [],
          venues: new Set<string>(),
        };
        cur.appearances += 1;
        if (entry.rank === 1) cur.wins += 1;
        cur.diffSum += entry.diffCm || 0;
        if (typeof t.airTemp === 'number') cur.temps.push(t.airTemp);
        cur.venues.add(t.location);
        productMap.set(key, cur);
      } else {
        const grindKey = entry.grind
          ? `${entry.grind}${entry.construction && entry.construction !== 'Unknown' ? ` (${entry.construction})` : ''}`
          : entry.label;
        if (!grindKey) return;
        const cur = grindMap.get(grindKey) || {
          wins: 0,
          appearances: 0,
          diffSum: 0,
          temps: [],
          venues: new Set<string>(),
        };
        cur.appearances += 1;
        if (entry.rank === 1) cur.wins += 1;
        cur.diffSum += entry.diffCm || 0;
        if (typeof t.airTemp === 'number') cur.temps.push(t.airTemp);
        cur.venues.add(t.location);
        grindMap.set(grindKey, cur);
      }
    });
  });

  const toRows = (
    map: typeof productMap,
    category: 'Product' | 'Grind'
  ): CommunityLeaderboardRow[] =>
    Array.from(map.entries())
      .map(([label, v]) => ({
        label,
        category,
        wins: v.wins,
        appearances: v.appearances,
        winRate: v.appearances > 0 ? Math.round((v.wins / v.appearances) * 100) : 0,
        avgDiffCm: v.appearances > 0 ? Math.round((v.diffSum / v.appearances) * 10) / 10 : 0,
        avgTemp:
          v.temps.length > 0
            ? Math.round((v.temps.reduce((a, b) => a + b, 0) / v.temps.length) * 10) / 10
            : null,
        venues: Array.from(v.venues).slice(0, 4),
      }))
      .sort((a, b) => b.wins - a.wins || a.avgDiffCm - b.avgDiffCm || b.appearances - a.appearances)
      .slice(0, 15);

  return {
    topProducts: toRows(productMap, 'Product'),
    topGrinds: toRows(grindMap, 'Grind'),
  };
}

/**
 * Demo-mode preview teasers so visitors exploring the Instant Demo sandbox
 * can immediately experience the Give-to-Get Open Glide Network UX.
 */
export const DEMO_COMMUNITY_TEASERS: CommunityTeaser[] = [
  {
    id: 'demo_ct_falun_1',
    contributorUid: 'demo_club_1',
    contributorAlias: 'Dalarna Service · SE',
    region: 'Sweden — Dalarna / Falun',
    location: 'Falun (Lugnet)',
    date: '2026-12-19',
    sessionType: 'Product',
    productCategory: 'Topping',
    technique: 'Skate',
    airTemp: -4.5,
    snowTemp: -6.0,
    humidity: 82,
    snowType: 'Transformed',
    entryCount: 6,
    visibility: 'teaser',
  },
  {
    id: 'demo_ct_lillehammer_2',
    contributorUid: 'demo_club_2',
    contributorAlias: 'Innlandet Smøreteam · NO',
    region: 'Norway — Innlandet / Lillehammer',
    location: 'Lillehammer (Birkebeineren)',
    date: '2026-12-18',
    sessionType: 'Fleet',
    productCategory: null,
    technique: 'Classic',
    airTemp: -8.2,
    snowTemp: -9.5,
    humidity: 74,
    snowType: 'Old',
    entryCount: 8,
    visibility: 'teaser',
  },
  {
    id: 'demo_ct_kollen_3',
    contributorUid: 'demo_club_3',
    contributorAlias: 'Oslo Nordisk · NO',
    region: 'Norway — Oslo / Holmenkollen',
    location: 'Holmenkollen',
    date: '2026-12-16',
    sessionType: 'Product',
    productCategory: 'Paraffin',
    technique: 'Skate',
    airTemp: 0.4,
    snowTemp: -0.5,
    humidity: 93,
    snowType: 'Wet',
    entryCount: 5,
    visibility: 'teaser',
  },
];

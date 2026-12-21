import type { Athlete, Ski, TeamProfile, Tester, TestResult, TestSession } from '../../types';
import { DEFAULT_WAX_INVENTORY } from '../../db';

export const SHEET_TABS = {
  CONFIG: 'GodGlid_Config',
  ATHLETES: 'GodGlid_Athletes',
  TESTERS: 'GodGlid_Testers',
  SKIS: 'GodGlid_Skis',
  SESSIONS: 'GodGlid_Sessions',
} as const;

const ALL_GODGLID_TABS = [
  SHEET_TABS.CONFIG,
  SHEET_TABS.ATHLETES,
  SHEET_TABS.TESTERS,
  SHEET_TABS.SKIS,
  SHEET_TABS.SESSIONS,
];

const CONFIG_HEADERS = ['key', 'value'];
const ATHLETE_HEADERS = ['id', 'name', 'avatar_initials', 'team'];
const TESTER_HEADERS = ['id', 'name', 'initials'];
const SKI_HEADERS = [
  'id',
  'nickname',
  'owner_id',
  'brand',
  'model',
  'technique',
  'construction',
  'grind',
  'structure',
  'fa',
  'hr',
  'p1',
  'p2',
  'is_active',
  'created_at',
  'current_grind_since',
  'grind_history_json',
];
const SESSION_HEADERS = [
  'session_id',
  'date',
  'location',
  'session_type',
  'product_category',
  'test_mode',
  'protocol',
  'tester_name',
  'air_temp',
  'snow_temp',
  'humidity',
  'snow_type',
  'grain_shape',
  'track_state',
  'notes',
  'result_id',
  'rank',
  'ski_id',
  'product_name',
  'bib',
  'diff_cm',
  'grind',
  'structure',
  'is_race_pair',
  'feeling',
  'kick_score',
  'glide_score',
  'is_blind_test',
  'blind_code',
];

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export class SheetsAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'SheetsAuthError';
    this.status = status;
  }
}

export interface SheetConnectionInfo {
  spreadsheetId: string;
  title: string;
  url: string;
  existingTabs: string[];
  missingTabs: string[];
  isInitialized: boolean;
}

export interface SheetWorkspaceData {
  spreadsheetId: string;
  title: string;
  url: string;
  teamProfile: TeamProfile;
  athletes: Athlete[];
  testers: Tester[];
  skis: Ski[];
  sessions: TestSession[];
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{20,120}$/.test(trimmed)) return trimmed;
  return null;
}

export function getSpreadsheetUrl(spreadsheetId: string): string {
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  if (!accessToken) {
    throw new SheetsAuthError('Google Sheets session expired. Please reconnect with Google.', 401);
  }
  const resp = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  if (resp.status === 401) {
    throw new SheetsAuthError('Your Google Sheets access token expired. Click Reconnect to continue.', 401);
  }
  if (resp.status === 403) {
    const body = await resp.json().catch(() => ({}));
    const msg = body?.error?.message || 'Permission denied for this Google Sheet. Make sure you have Editor access.';
    throw new SheetsAuthError(msg, 403);
  }
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    const msg = body?.error?.message || `Google Sheets API error (${resp.status})`;
    throw new Error(msg);
  }
  return resp.json() as Promise<T>;
}

// Always inspect spreadsheet metadata first rather than assuming sheet names
export async function inspectSpreadsheet(
  accessToken: string,
  spreadsheetId: string
): Promise<SheetConnectionInfo> {
  const meta = await sheetsFetch<{
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,properties.title,sheets.properties.title`,
    accessToken
  );

  const existingTabs = (meta.sheets || [])
    .map((s) => s.properties?.title || '')
    .filter(Boolean);
  const existingSet = new Set(existingTabs);
  const missingTabs = ALL_GODGLID_TABS.filter((t) => !existingSet.has(t));

  return {
    spreadsheetId: meta.spreadsheetId || spreadsheetId,
    title: meta.properties?.title || 'GodGlid Google Sheet',
    url: getSpreadsheetUrl(meta.spreadsheetId || spreadsheetId),
    existingTabs,
    missingTabs,
    isInitialized: missingTabs.length === 0,
  };
}

// --- SERIALIZATION HELPERS ---
function serializeConfig(team: TeamProfile): string[][] {
  return [
    CONFIG_HEADERS,
    ['team_name', team.name || 'Nordic Service Team'],
    ['created_at', team.created_at || new Date().toISOString()],
    ['wax_inventory_json', JSON.stringify(team.waxInventory || DEFAULT_WAX_INVENTORY)],
    ['race_bags_json', JSON.stringify(team.raceBags || [])],
  ];
}

function serializeAthletes(athletes: Athlete[]): string[][] {
  return [
    ATHLETE_HEADERS,
    ...athletes.map((a) => [a.id, a.name, a.avatar_initials || '', a.team || '']),
  ];
}

function serializeTesters(testers: Tester[]): string[][] {
  return [
    TESTER_HEADERS,
    ...testers.map((t) => [t.id, t.name, t.initials || '']),
  ];
}

function serializeSkis(skis: Ski[]): (string | number | boolean)[][] {
  return [
    SKI_HEADERS,
    ...skis.map((s) => [
      s.id,
      s.nickname || '',
      s.owner_id || '',
      s.brand || '',
      s.model || '',
      s.technique || 'Skate',
      s.construction || 'Universal',
      s.grind || '',
      s.structure || '',
      s.fa ?? '',
      s.hr ?? '',
      s.p1 ?? '',
      s.p2 ?? '',
      s.is_active ? 'TRUE' : 'FALSE',
      s.created_at || new Date().toISOString(),
      s.current_grind_since || '',
      s.grind_history && s.grind_history.length > 0 ? JSON.stringify(s.grind_history) : '',
    ]),
  ];
}

function serializeSessions(sessions: TestSession[]): (string | number | boolean)[][] {
  const rows: (string | number | boolean)[][] = [SESSION_HEADERS];
  for (const s of sessions) {
    const list = s.results.length > 0 ? s.results : [{ id: `${s.id}-1`, rank: 1, diff_cm: 0 }];
    for (const r of list) {
      rows.push([
        s.id,
        s.date,
        s.location,
        s.session_type || 'Fleet',
        s.product_category || '',
        s.test_mode || 'Hardware',
        s.protocol || 'Glide',
        s.tester_name || '',
        s.air_temp ?? '',
        s.snow_temp ?? '',
        s.humidity ?? '',
        s.snow_type || 'Unknown',
        s.grain_shape || '',
        s.track_state || '',
        s.notes || '',
        r.id || `${s.id}-${r.rank}`,
        r.rank,
        r.ski_id || '',
        r.product_name || '',
        r.bib || '',
        r.diff_cm ?? 0,
        r.grind || '',
        r.structure || '',
        r.is_race_pair ? 'TRUE' : 'FALSE',
        r.feeling ?? '',
        r.kick_score ?? '',
        r.glide_score ?? '',
        s.is_blind_test ? 'TRUE' : 'FALSE',
        r.blind_code || '',
      ]);
    }
  }
  return rows;
}

function parseOptionalNumber(val: unknown): number | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const n = Number(val);
  return Number.isFinite(n) ? n : undefined;
}

function parseNullableNumber(val: unknown): number | null {
  const n = parseOptionalNumber(val);
  return n === undefined ? null : n;
}

function parseBool(val: unknown, fallback = false): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const v = val.trim().toUpperCase();
    if (v === 'TRUE' || v === '1' || v === 'YES') return true;
    if (v === 'FALSE' || v === '0' || v === 'NO') return false;
  }
  return fallback;
}

// --- CREATE & INITIALIZE ---
export async function createGodGlidSpreadsheet(
  accessToken: string,
  params: {
    teamName: string;
    athletes: Athlete[];
    testers: Tester[];
    skis: Ski[];
    sessions: TestSession[];
  }
): Promise<SheetConnectionInfo> {
  const title = `GodGlid — ${params.teamName.trim() || 'Ski Telemetry'}`;
  const created = await sheetsFetch<{
    spreadsheetId: string;
    properties?: { title?: string };
  }>(SHEETS_API_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: ALL_GODGLID_TABS.map((tabTitle) => ({
        properties: { title: tabTitle, gridProperties: { frozenRowCount: 1 } },
      })),
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  const team: TeamProfile = {
    id: spreadsheetId,
    name: params.teamName.trim() || 'Nordic Service Team',
    created_at: new Date().toISOString(),
    waxInventory: DEFAULT_WAX_INVENTORY,
  };

  await syncFullWorkspaceToSheet(accessToken, spreadsheetId, {
    team,
    athletes: params.athletes,
    testers: params.testers,
    skis: params.skis,
    sessions: params.sessions,
  });

  return {
    spreadsheetId,
    title: created.properties?.title || title,
    url: getSpreadsheetUrl(spreadsheetId),
    existingTabs: [...ALL_GODGLID_TABS],
    missingTabs: [],
    isInitialized: true,
  };
}

export async function initializeGodGlidTabs(
  accessToken: string,
  spreadsheetId: string,
  missingTabs: string[],
  seed: {
    teamName: string;
    athletes: Athlete[];
    testers: Tester[];
    skis: Ski[];
    sessions: TestSession[];
  }
): Promise<void> {
  if (missingTabs.length > 0) {
    await sheetsFetch(`${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: missingTabs.map((title) => ({
          addSheet: {
            properties: { title, gridProperties: { frozenRowCount: 1 } },
          },
        })),
      }),
    });
  }

  const team: TeamProfile = {
    id: spreadsheetId,
    name: seed.teamName.trim() || 'Nordic Service Team',
    created_at: new Date().toISOString(),
    waxInventory: DEFAULT_WAX_INVENTORY,
  };

  const data: Array<{ range: string; values: (string | number | boolean)[][] }> = [];
  if (missingTabs.includes(SHEET_TABS.CONFIG)) {
    data.push({ range: `'${SHEET_TABS.CONFIG}'!A1`, values: serializeConfig(team) });
  }
  if (missingTabs.includes(SHEET_TABS.ATHLETES)) {
    data.push({ range: `'${SHEET_TABS.ATHLETES}'!A1`, values: serializeAthletes(seed.athletes) });
  }
  if (missingTabs.includes(SHEET_TABS.TESTERS)) {
    data.push({ range: `'${SHEET_TABS.TESTERS}'!A1`, values: serializeTesters(seed.testers) });
  }
  if (missingTabs.includes(SHEET_TABS.SKIS)) {
    data.push({ range: `'${SHEET_TABS.SKIS}'!A1`, values: serializeSkis(seed.skis) });
  }
  if (missingTabs.includes(SHEET_TABS.SESSIONS)) {
    data.push({ range: `'${SHEET_TABS.SESSIONS}'!A1`, values: serializeSessions(seed.sessions) });
  }

  if (data.length > 0) {
    await sheetsFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ valueInputOption: 'RAW', data }),
      }
    );
  }
}

// --- READ FULL WORKSPACE ---
export async function loadWorkspaceFromSheet(
  accessToken: string,
  spreadsheetId: string
): Promise<SheetWorkspaceData> {
  const info = await inspectSpreadsheet(accessToken, spreadsheetId);
  if (!info.isInitialized) {
    throw new Error(
      `Spreadsheet "${info.title}" is missing GodGlid tabs (${info.missingTabs.join(', ')}).`
    );
  }

  const rangeParams = ALL_GODGLID_TABS.map(
    (t) => `ranges=${encodeURIComponent(`'${t}'!A1:AD5000`)}`
  ).join('&');

  const batch = await sheetsFetch<{
    valueRanges?: Array<{ range?: string; values?: string[][] }>;
  }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${rangeParams}`,
    accessToken
  );

  const ranges = batch.valueRanges || [];
  const configRows = ranges[0]?.values || [];
  const athleteRows = ranges[1]?.values || [];
  const testerRows = ranges[2]?.values || [];
  const skiRows = ranges[3]?.values || [];
  const sessionRows = ranges[4]?.values || [];

  // Parse Config
  const configMap: Record<string, string> = {};
  for (let i = 1; i < configRows.length; i++) {
    const [k, v] = configRows[i];
    if (k) configMap[String(k).trim()] = v ?? '';
  }

  let waxInventory = DEFAULT_WAX_INVENTORY;
  if (configMap.wax_inventory_json) {
    try {
      const parsed = JSON.parse(configMap.wax_inventory_json);
      if (Array.isArray(parsed)) waxInventory = parsed.map(String);
    } catch {
      // Fallback to default inventory
    }
  }

  let raceBags: TeamProfile['raceBags'] = [];
  if (configMap.race_bags_json) {
    try {
      const parsed = JSON.parse(configMap.race_bags_json);
      if (Array.isArray(parsed)) raceBags = parsed;
    } catch {
      raceBags = [];
    }
  }

  const teamProfile: TeamProfile = {
    id: spreadsheetId,
    name: configMap.team_name || info.title,
    created_at: configMap.created_at || new Date().toISOString(),
    waxInventory,
    raceBags,
  };

  // Parse Athletes
  const athletes: Athlete[] = [];
  for (let i = 1; i < athleteRows.length; i++) {
    const r = athleteRows[i];
    if (!r?.[0] || !r?.[1]) continue;
    athletes.push({
      id: String(r[0]).trim(),
      name: String(r[1]).trim(),
      avatar_initials: (r[2] || String(r[1]).slice(0, 2)).toUpperCase(),
      team: r[3] || teamProfile.name,
    });
  }

  // Parse Testers
  const testers: Tester[] = [];
  for (let i = 1; i < testerRows.length; i++) {
    const r = testerRows[i];
    if (!r?.[0] || !r?.[1]) continue;
    testers.push({
      id: String(r[0]).trim(),
      name: String(r[1]).trim(),
      initials: (r[2] || String(r[1]).slice(0, 2)).toUpperCase(),
    });
  }

  // Parse Skis
  const skis: Ski[] = [];
  for (let i = 1; i < skiRows.length; i++) {
    const r = skiRows[i];
    if (!r?.[0]) continue;
    const constructionRaw = r[6] || 'Universal';
    const construction = ['Cold', 'Warm', 'Universal', 'Wet', 'Unknown'].includes(constructionRaw)
      ? (constructionRaw as Ski['construction'])
      : 'Universal';

    let grindHistory: Ski['grind_history'] = undefined;
    if (r[16]) {
      try {
        const parsed = JSON.parse(r[16]);
        if (Array.isArray(parsed)) grindHistory = parsed;
      } catch {
        // ignore invalid json
      }
    }

    skis.push({
      id: String(r[0]).trim(),
      nickname: r[1] || undefined,
      owner_id: r[2] || athletes[0]?.id || 'unassigned',
      brand: r[3] || 'Unknown',
      model: r[4] || '',
      technique: r[5] === 'Classic' ? 'Classic' : 'Skate',
      construction,
      grind: r[7] || '',
      structure: r[8] || '',
      fa: parseOptionalNumber(r[9]),
      hr: parseOptionalNumber(r[10]),
      p1: parseOptionalNumber(r[11]),
      p2: parseOptionalNumber(r[12]),
      is_active: parseBool(r[13], true),
      created_at: r[14] || new Date().toISOString(),
      current_grind_since: r[15] || undefined,
      grind_history: grindHistory,
    });
  }

  // Parse Sessions (group flattened rows by session_id)
  const sessionMap = new Map<string, TestSession>();
  for (let i = 1; i < sessionRows.length; i++) {
    const r = sessionRows[i];
    const sessId = r?.[0]?.trim();
    if (!sessId) continue;

    if (!sessionMap.has(sessId)) {
      const grain = r[12] && ['New', 'Fine', 'Coarse', 'Faceted'].includes(r[12])
        ? (r[12] as TestSession['grain_shape'])
        : null;
      const track = r[13] && ['Hard', 'Glazed', 'Soft', 'Wet', 'Powder'].includes(r[13])
        ? (r[13] as TestSession['track_state'])
        : null;
      const prodCat =
        r[4] && ['Paraffin', 'Topping', 'Structure', 'Other'].includes(r[4])
          ? (r[4] as TestSession['product_category'])
          : undefined;

      sessionMap.set(sessId, {
        id: sessId,
        date: r[1] || new Date().toISOString().split('T')[0],
        location: r[2] || 'Unknown',
        session_type: r[3] === 'Product' ? 'Product' : 'Fleet',
        product_category: prodCat,
        test_mode: r[5] === 'Chemistry' ? 'Chemistry' : 'Hardware',
        protocol: r[6] === 'Kick' ? 'Kick' : 'Glide',
        is_blind_test: parseBool(r[27], false),
        tester_name: r[7] || undefined,
        air_temp: parseNullableNumber(r[8]),
        snow_temp: parseNullableNumber(r[9]),
        humidity: parseNullableNumber(r[10]),
        snow_type: r[11] || 'Unknown',
        grain_shape: grain,
        track_state: track,
        notes: r[14] || '',
        results: [],
      });
    }

    const result: TestResult = {
      id: r[15] || `${sessId}-${i}`,
      rank: parseOptionalNumber(r[16]) ?? 1,
      ski_id: r[17] || undefined,
      product_name: r[18] || undefined,
      bib: r[19] || undefined,
      diff_cm: parseOptionalNumber(r[20]) ?? 0,
      grind: r[21] || undefined,
      structure: r[22] || undefined,
      is_race_pair: parseBool(r[23], false),
      feeling: parseOptionalNumber(r[24]),
      kick_score: parseOptionalNumber(r[25]),
      glide_score: parseOptionalNumber(r[26]),
      blind_code: r[28] || undefined,
    };

    sessionMap.get(sessId)!.results.push(result);
  }

  const sessions = Array.from(sessionMap.values()).sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  return {
    spreadsheetId,
    title: info.title,
    url: info.url,
    teamProfile,
    athletes,
    testers,
    skis,
    sessions,
  };
}

// --- TAB WRITE HELPERS ---
async function replaceTabValues(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  values: (string | number | boolean)[][]
): Promise<void> {
  const clearRange = encodeURIComponent(`'${tabName}'!A1:AD5000`);
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${clearRange}:clear`,
    accessToken,
    { method: 'POST', body: JSON.stringify({}) }
  );

  const writeRange = encodeURIComponent(`'${tabName}'!A1`);
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${writeRange}?valueInputOption=RAW`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({ range: `'${tabName}'!A1`, majorDimension: 'ROWS', values }),
    }
  );
}

export async function writeConfigTab(
  accessToken: string,
  spreadsheetId: string,
  team: TeamProfile
): Promise<void> {
  await replaceTabValues(accessToken, spreadsheetId, SHEET_TABS.CONFIG, serializeConfig(team));
}

export async function writeAthletesTab(
  accessToken: string,
  spreadsheetId: string,
  athletes: Athlete[]
): Promise<void> {
  await replaceTabValues(
    accessToken,
    spreadsheetId,
    SHEET_TABS.ATHLETES,
    serializeAthletes(athletes)
  );
}

export async function writeTestersTab(
  accessToken: string,
  spreadsheetId: string,
  testers: Tester[]
): Promise<void> {
  await replaceTabValues(
    accessToken,
    spreadsheetId,
    SHEET_TABS.TESTERS,
    serializeTesters(testers)
  );
}

export async function writeSkisTab(
  accessToken: string,
  spreadsheetId: string,
  skis: Ski[]
): Promise<void> {
  await replaceTabValues(accessToken, spreadsheetId, SHEET_TABS.SKIS, serializeSkis(skis));
}

export async function writeSessionsTab(
  accessToken: string,
  spreadsheetId: string,
  sessions: TestSession[]
): Promise<void> {
  await replaceTabValues(
    accessToken,
    spreadsheetId,
    SHEET_TABS.SESSIONS,
    serializeSessions(sessions)
  );
}

export async function syncSelectedTabsToSheet(
  accessToken: string,
  spreadsheetId: string,
  tabs: Set<'CONFIG' | 'ATHLETES' | 'TESTERS' | 'SKIS' | 'SESSIONS'>,
  payload: {
    team: TeamProfile;
    athletes: Athlete[];
    testers: Tester[];
    skis: Ski[];
    sessions: TestSession[];
  }
): Promise<void> {
  const clearRanges: string[] = [];
  const data: Array<{ range: string; values: (string | number | boolean)[][] }> = [];

  if (tabs.has('CONFIG')) {
    clearRanges.push(`'${SHEET_TABS.CONFIG}'!A1:AD5000`);
    data.push({ range: `'${SHEET_TABS.CONFIG}'!A1`, values: serializeConfig(payload.team) });
  }
  if (tabs.has('ATHLETES')) {
    clearRanges.push(`'${SHEET_TABS.ATHLETES}'!A1:AD5000`);
    data.push({ range: `'${SHEET_TABS.ATHLETES}'!A1`, values: serializeAthletes(payload.athletes) });
  }
  if (tabs.has('TESTERS')) {
    clearRanges.push(`'${SHEET_TABS.TESTERS}'!A1:AD5000`);
    data.push({ range: `'${SHEET_TABS.TESTERS}'!A1`, values: serializeTesters(payload.testers) });
  }
  if (tabs.has('SKIS')) {
    clearRanges.push(`'${SHEET_TABS.SKIS}'!A1:AD5000`);
    data.push({ range: `'${SHEET_TABS.SKIS}'!A1`, values: serializeSkis(payload.skis) });
  }
  if (tabs.has('SESSIONS')) {
    clearRanges.push(`'${SHEET_TABS.SESSIONS}'!A1:AD5000`);
    data.push({ range: `'${SHEET_TABS.SESSIONS}'!A1`, values: serializeSessions(payload.sessions) });
  }

  if (clearRanges.length === 0) return;

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ ranges: clearRanges }),
    }
  );

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ valueInputOption: 'RAW', data }),
    }
  );
}

export async function syncFullWorkspaceToSheet(
  accessToken: string,
  spreadsheetId: string,
  payload: {
    team: TeamProfile;
    athletes: Athlete[];
    testers: Tester[];
    skis: Ski[];
    sessions: TestSession[];
  }
): Promise<void> {
  await syncSelectedTabsToSheet(
    accessToken,
    spreadsheetId,
    new Set(['CONFIG', 'ATHLETES', 'TESTERS', 'SKIS', 'SESSIONS']),
    payload
  );
}

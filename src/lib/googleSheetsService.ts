import type { Athlete, Ski, TeamProfile, Tester, TestResult, TestSession } from '../../types';
import { DEFAULT_WAX_INVENTORY } from '../../db';
import { readPlaces } from './places';
import { buildOverviewRequests, buildTabFormatRequests, OVERVIEW_TAB } from './sheetLayout';
import type { RenamedPair } from './people';
import { isSame, mergeWorkspace, type WorkspaceData } from './workspaceMerge';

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
  'kick_base',
  'kick_middle',
  'kick_top',
];

const TAB_HEADERS: Record<string, string[]> = {
  [SHEET_TABS.CONFIG]: CONFIG_HEADERS,
  [SHEET_TABS.ATHLETES]: ATHLETE_HEADERS,
  [SHEET_TABS.TESTERS]: TESTER_HEADERS,
  [SHEET_TABS.SKIS]: SKI_HEADERS,
  [SHEET_TABS.SESSIONS]: SESSION_HEADERS,
};

// Google's default is 26 columns, which is too few for the sessions tab
const newTabProperties = (title: string) => ({
  title,
  gridProperties: { frozenRowCount: 1, rowCount: 1000, columnCount: TAB_HEADERS[title].length },
});

const lastColumn = (tab: string) => {
  const index = TAB_HEADERS[tab].length - 1;
  const letter = String.fromCharCode(65 + (index % 26));
  return index < 26 ? letter : `A${letter}`;
};

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export type SheetsAuthReason = 'expired' | 'missing-scope' | 'api-disabled' | 'no-access';

export class SheetsAuthError extends Error {
  status: number;
  reason: SheetsAuthReason;
  /** Name of the switched-off API, and the page where it is switched on. */
  service?: string;
  link?: string;
  constructor(
    message: string,
    status = 401,
    reason: SheetsAuthReason = status === 401 ? 'expired' : 'no-access',
    details: { service?: string; link?: string } = {}
  ) {
    super(message);
    this.name = 'SheetsAuthError';
    this.status = status;
    this.reason = reason;
    this.service = details.service;
    this.link = details.link;
  }
}

interface GoogleErrorBody {
  error?: {
    message?: string;
    errors?: Array<{ reason?: string }>;
    details?: Array<{ reason?: string; metadata?: Record<string, string> }>;
  };
}

/** Google answers 403 for several unrelated things; only some of them are about this sheet. */
function forbiddenError(body: GoogleErrorBody, url: string): Error {
  const message = body.error?.message || 'Permission denied for this Google Sheet.';
  const reasons = [...(body.error?.errors || []), ...(body.error?.details || [])].map((d) => d.reason);
  const has = (...names: string[]) => names.some((name) => reasons.includes(name));

  if (has('ACCESS_TOKEN_SCOPE_INSUFFICIENT', 'insufficientPermissions')) {
    return new SheetsAuthError(message, 403, 'missing-scope');
  }
  if (has('SERVICE_DISABLED', 'accessNotConfigured')) {
    const link = body.error?.details?.find((d) => d.metadata?.activationUrl)?.metadata?.activationUrl;
    return new SheetsAuthError(message, 403, 'api-disabled', {
      service: url.includes('/drive/') ? 'Google Drive API' : 'Google Sheets API',
      link: link?.startsWith('https://console.') ? link : undefined,
    });
  }
  if (has('rateLimitExceeded', 'userRateLimitExceeded', 'RATE_LIMIT_EXCEEDED')) {
    return new Error(message); // Passes by itself, so it is retried like any other outage
  }
  return new SheetsAuthError(message, 403);
}

export interface SheetConnectionInfo {
  spreadsheetId: string;
  title: string;
  url: string;
  existingTabs: string[];
  missingTabs: string[];
  isInitialized: boolean;
  tabs?: Map<string, SheetTab>;
}

/** What a read of the sheet tells about its tabs, so a sync does not have to ask again. */
export interface SheetTab {
  sheetId: number;
  rowCount?: number;
  columnCount?: number;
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
  /** Rows in use per tab when the sheet was read, header included. */
  usedRows: Record<string, number>;
  info: SheetConnectionInfo;
  /** The rows of each tab as they stand in the sheet. */
  rawRows: Record<string, unknown[][]>;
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

const BUSY_RETRIES = 4;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  if (!accessToken) {
    throw new SheetsAuthError('Google Sheets session expired. Please reconnect with Google.', 401);
  }
  const send = () =>
    fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    });
  let resp = await send();
  // Google allows a limited number of calls a minute for everyone together; 429 means nothing was done
  for (let tries = 0; resp.status === 429 && tries < BUSY_RETRIES; tries++) {
    await wait(1000 * 2 ** tries * (1 + Math.random()));
    resp = await send();
  }

  if (resp.status === 401) {
    throw new SheetsAuthError('Your Google Sheets access token expired. Click Reconnect to continue.', 401);
  }
  if (resp.status === 404) {
    throw new SheetsAuthError('GodGlid does not have access to this Google Sheet. Choose it again.', 404);
  }
  if (resp.status === 403) {
    const body = await resp.json().catch(() => ({}));
    throw forbiddenError(body, url);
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
    sheets?: Array<{
      properties?: { sheetId?: number; title?: string; gridProperties?: { rowCount?: number; columnCount?: number } };
    }>;
  }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,properties.title,sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))`,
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
    tabs: new Map(
      (meta.sheets || []).map(({ properties }) => [
        properties?.title || '',
        { sheetId: properties?.sheetId ?? 0, ...properties?.gridProperties },
      ])
    ),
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
    ['places_json', JSON.stringify(team.places || [])],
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
        r.kick_base || '',
        r.kick_middle || '',
        r.kick_top || '',
      ]);
    }
  }
  return rows;
}

function parseOptionalNumber(val: unknown): number | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  // People type decimals with a comma directly in Norwegian sheets
  const n = Number(typeof val === 'string' ? val.trim().replace(',', '.').replace('\u2212', '-') : val);
  return Number.isFinite(n) ? n : undefined;
}

function parseNullableNumber(val: unknown): number | null {
  const n = parseOptionalNumber(val);
  return n === undefined ? null : n;
}

// Two people can add the same pair at the same moment; the first row counts
function uniqueById<T extends { id: string }>(records: T[]): T[] {
  const seen = new Set<string>();
  return records.filter((r) => !seen.has(r.id) && seen.add(r.id));
}

function cellText(val: unknown): string {
  return val === undefined || val === null ? '' : String(val).trim();
}

// Unformatted date cells arrive as days since 1899-12-30 when someone typed the date in the sheet
function parseDateCell(val: unknown): string {
  if (typeof val === 'number') {
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(val) * 86400000).toISOString().slice(0, 10);
  }
  return cellText(val);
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
    teamProfile?: TeamProfile;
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
        properties: newTabProperties(tabTitle),
      })),
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  const team: TeamProfile = {
    ...params.teamProfile,
    id: spreadsheetId,
    name: params.teamName.trim() || 'Nordic Service Team',
    created_at: new Date().toISOString(),
    waxInventory: params.teamProfile?.waxInventory || DEFAULT_WAX_INVENTORY,
  };

  await syncFullWorkspaceToSheet(accessToken, spreadsheetId, {
    team,
    athletes: params.athletes,
    testers: params.testers,
    skis: params.skis,
    sessions: params.sessions,
  });
  await formatTabs(accessToken, spreadsheetId, ALL_GODGLID_TABS);
  await writeOverview(accessToken, spreadsheetId, params.skis, params.sessions);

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
            properties: newTabProperties(title),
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
  await formatTabs(accessToken, spreadsheetId, missingTabs);
}

// --- READ FULL WORKSPACE ---
export async function loadWorkspaceFromSheet(
  accessToken: string,
  spreadsheetId: string,
  /** From an earlier read, to save a call. */
  known?: SheetConnectionInfo
): Promise<SheetWorkspaceData> {
  const info = known ?? (await inspectSpreadsheet(accessToken, spreadsheetId));
  if (!info.isInitialized) {
    throw new Error(
      `Spreadsheet "${info.title}" is missing GodGlid tabs (${info.missingTabs.join(', ')}).`
    );
  }

  const rangeParams = ALL_GODGLID_TABS.map(
    (t) => `ranges=${encodeURIComponent(`'${t}'!A:${lastColumn(t)}`)}`
  ).join('&');

  const batch = await sheetsFetch<{
    valueRanges?: Array<{ range?: string; values?: unknown[][] }>;
  }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&${rangeParams}`,
    accessToken
  );

  const ranges = batch.valueRanges || [];
  const textRows = (index: number, dateColumns: number[]): string[][] =>
    (ranges[index]?.values || []).map((row) =>
      row.map((cell, col) => (dateColumns.includes(col) ? parseDateCell(cell) : cellText(cell)))
    );
  const configRows = textRows(0, []);
  const athleteRows = textRows(1, []);
  const testerRows = textRows(2, []);
  const skiRows = textRows(3, [14, 15]);
  const sessionRows = textRows(4, [1]);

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
    places: readPlaces(configMap.places_json),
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
      kick_base: r[29] || undefined,
      kick_middle: r[30] || undefined,
      kick_top: r[31] || undefined,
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
    athletes: uniqueById(athletes),
    testers: uniqueById(testers),
    skis: uniqueById(skis),
    sessions,
    usedRows: Object.fromEntries(
      ALL_GODGLID_TABS.map((tab, index) => [tab, ranges[index]?.values?.length || 0])
    ),
    info,
    rawRows: Object.fromEntries(ALL_GODGLID_TABS.map((tab, index) => [tab, ranges[index]?.values || []])),
  };
}

// --- LAYOUT & OVERVIEW ---
async function fetchSheetIds(accessToken: string, spreadsheetId: string): Promise<Map<string, number>> {
  const meta = await sheetsFetch<{
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties(sheetId,title)`,
    accessToken
  );
  return new Map(
    (meta.sheets || []).map((s) => [s.properties?.title || '', s.properties?.sheetId ?? 0])
  );
}

async function applyLayout(
  accessToken: string,
  spreadsheetId: string,
  build: (sheetIds: Map<string, number>) => unknown[]
): Promise<void> {
  try {
    const requests = build(await fetchSheetIds(accessToken, spreadsheetId));
    if (requests.length === 0) return;
    await sheetsFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      { method: 'POST', body: JSON.stringify({ requests }) }
    );
  } catch (err) {
    // The test data is already stored; looks and the overview must never make a save fail
    console.warn('Could not update the sheet layout:', err);
  }
}

const formatTabs = (accessToken: string, spreadsheetId: string, tabs: string[]) =>
  applyLayout(accessToken, spreadsheetId, (sheetIds) =>
    tabs.flatMap((tab) => {
      const sheetId = sheetIds.get(tab);
      return sheetId === undefined ? [] : buildTabFormatRequests(sheetId, TAB_HEADERS[tab]);
    })
  );

const writeOverview = (accessToken: string, spreadsheetId: string, skis: Ski[], sessions: TestSession[]) =>
  applyLayout(accessToken, spreadsheetId, (sheetIds) =>
    buildOverviewRequests(
      sheetIds.get(OVERVIEW_TAB),
      Math.max(0, ...sheetIds.values()) + 1,
      skis,
      sessions
    )
  );

// --- TAB WRITE HELPERS ---
type CellRow = (string | number | boolean)[];

/**
 * Writes whole tabs in one atomic request: old rows are blanked by the same call, never before it.
 * Pass the row counts from when the sheet was read, so rows a teammate added since are left alone.
 */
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
  },
  asRead?: Pick<SheetWorkspaceData, 'usedRows' | 'info'>
): Promise<void> {
  if (tabs.size === 0) return;
  const spreadsheetUrl = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}`;

  const rowsByTab = new Map<string, CellRow[]>();
  if (tabs.has('CONFIG')) rowsByTab.set(SHEET_TABS.CONFIG, serializeConfig(payload.team));
  if (tabs.has('ATHLETES')) rowsByTab.set(SHEET_TABS.ATHLETES, serializeAthletes(payload.athletes));
  if (tabs.has('TESTERS')) rowsByTab.set(SHEET_TABS.TESTERS, serializeTesters(payload.testers));
  if (tabs.has('SKIS')) rowsByTab.set(SHEET_TABS.SKIS, serializeSkis(payload.skis));
  if (tabs.has('SESSIONS')) rowsByTab.set(SHEET_TABS.SESSIONS, serializeSessions(payload.sessions));

  const tabNames = Array.from(rowsByTab.keys());
  const { usedRows: usedRowsByTab, info } = asRead ?? (await loadWorkspaceFromSheet(accessToken, spreadsheetId));

  const growRequests: unknown[] = [];
  const data = tabNames.map((tabName) => {
    const rows = rowsByTab.get(tabName)!;
    const width = rows[0].length;
    const usedRows = usedRowsByTab[tabName] ?? 0;
    const blankRows = Array.from({ length: Math.max(0, usedRows - rows.length) }, () =>
      Array<string>(width).fill('')
    );
    const props = info.tabs?.get(tabName);
    const gridRows = props?.rowCount;
    if (props?.sheetId !== undefined && gridRows !== undefined && rows.length > gridRows) {
      growRequests.push({
        appendDimension: {
          sheetId: props.sheetId,
          dimension: 'ROWS',
          length: rows.length - gridRows + 500,
        },
      });
    }
    const gridColumns = props?.columnCount;
    if (props?.sheetId !== undefined && gridColumns !== undefined && width > gridColumns) {
      growRequests.push({
        appendDimension: {
          sheetId: props.sheetId,
          dimension: 'COLUMNS',
          length: width - gridColumns,
        },
      });
    }
    return { range: `'${tabName}'!A1`, values: [...rows, ...blankRows] };
  });

  if (growRequests.length > 0) {
    await sheetsFetch(`${spreadsheetUrl}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({ requests: growRequests }),
    });
  }

  await sheetsFetch(`${spreadsheetUrl}/values:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({ valueInputOption: 'RAW', data }),
  });
}

/** Splits the merged records into those the sheet already has and new ones. */
function splitChanges<T extends { id: string }>(
  remote: T[],
  merged: T[]
): { kept: T[]; added: T[]; changed: T[]; removed: boolean } {
  const mergedById = new Map(merged.map((r) => [r.id, r]));
  const remoteIds = new Set(remote.map((r) => r.id));
  return {
    kept: merged.filter((r) => remoteIds.has(r.id)),
    added: merged.filter((r) => !remoteIds.has(r.id)),
    changed: remote.flatMap((r) => {
      const next = mergedById.get(r.id);
      return next && !isSame(r, next) ? [next] : [];
    }),
    removed: remote.some((r) => !mergedById.has(r.id)),
  };
}

/**
 * Where to write changed records so that nobody else's rows are touched. Null when the rows do not
 * match one to one, for example after a pair was removed from a test, and the tab must be rewritten.
 */
function rowsInPlace(tabName: string, rawRows: unknown[][], [header, ...rows]: CellRow[]) {
  if (header.some((name, col) => rawRows[0]?.[col] !== name)) return null;
  const free = new Map<string, number[]>();
  rawRows.forEach((row, index) => {
    const id = cellText(row[0]);
    free.set(id, [...(free.get(id) || []), index + 1]);
  });
  const data = rows.map((row) => ({ range: `'${tabName}'!A${free.get(String(row[0]))?.shift()}`, values: [row] }));
  const isWhole = data.every((d) => !d.range.endsWith('undefined')) && rows.every((row) => free.get(String(row[0]))!.length === 0);
  return isWhole ? data : null;
}

async function appendRows(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  rows: CellRow[]
): Promise<void> {
  if (rows.length === 0) return;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `'${tabName}'!A1`
    )}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    accessToken,
    { method: 'POST', body: JSON.stringify({ values: rows }) }
  );
}

const RECORD_TABS = ['ATHLETES', 'TESTERS', 'SKIS', 'SESSIONS'] as const;
const recordsOf = (data: WorkspaceData, tab: (typeof RECORD_TABS)[number]): { id: string }[] =>
  ({ ATHLETES: data.athletes, TESTERS: data.testers, SKIS: data.skis, SESSIONS: data.sessions })[tab];

/** True if a teammate saving at the same moment put back something this device had just written. */
function wasOverwritten(before: WorkspaceData, written: WorkspaceData, stored: WorkspaceData): boolean {
  return RECORD_TABS.some((tab) => {
    const byId = (data: WorkspaceData) => new Map(recordsOf(data, tab).map((r) => [r.id, r]));
    const [was, sent, now] = [byId(before), byId(written), byId(stored)];
    for (const [id, row] of sent) {
      const old = was.get(id);
      if (!old ? !now.has(id) : !isSame(old, row) && isSame(old, now.get(id))) return true;
    }
    return Array.from(was.keys()).some((id) => !sent.has(id) && now.has(id));
  });
}

const MAX_PASSES = 8;

/**
 * Reads the sheet, applies this device's changes on top of teammates' rows, then writes.
 * New records are appended, so two people saving tests at the same moment cannot erase each other.
 * The sheet cannot be locked, so the result is read back, and what was lost in a collision is written again.
 */
export async function mergeAndSyncToSheet(
  accessToken: string,
  spreadsheetId: string,
  tabs: Set<'CONFIG' | 'ATHLETES' | 'TESTERS' | 'SKIS' | 'SESSIONS'>,
  base: WorkspaceData | null,
  local: WorkspaceData
): Promise<{ merged: WorkspaceData; conflicts: string[]; renamed: RenamedPair[]; title: string }> {
  // Each serializer puts the header first; appended rows go without it
  const append = (tabName: string, rows: CellRow[]) =>
    appendRows(accessToken, spreadsheetId, tabName, rows.slice(1));

  let remote = await loadWorkspaceFromSheet(accessToken, spreadsheetId);
  let mine = local;
  let result: WorkspaceData = local;
  const conflicts = new Set<string>();
  const newIds = new Map<string, string>();

  for (let pass = 1; pass <= MAX_PASSES; pass++) {
    const merge = mergeWorkspace(base, mine, remote);
    const { merged } = merge;
    mine = merge.local;
    result = merged;
    // Later passes meet rows that this device has just written itself
    if (pass === 1) merge.conflicts.forEach((c) => conflicts.add(c));
    for (const { from, to } of merge.renamed) {
      const original = Array.from(newIds).find(([, id]) => id === from)?.[0] ?? from;
      newIds.set(original, to);
    }

    const changes = {
      ATHLETES: splitChanges(remote.athletes, merged.athletes),
      TESTERS: splitChanges(remote.testers, merged.testers),
      SKIS: splitChanges(remote.skis, merged.skis),
      SESSIONS: splitChanges(remote.sessions, merged.sessions),
    };
    // A tab without its header row would swallow the first appended record as a header
    const isEmptyTab = (tab: keyof typeof SHEET_TABS) => !remote.usedRows[SHEET_TABS[tab]];
    const changedRows = {
      ATHLETES: serializeAthletes(changes.ATHLETES.changed),
      TESTERS: serializeTesters(changes.TESTERS.changed),
      SKIS: serializeSkis(changes.SKIS.changed),
      SESSIONS: serializeSessions(changes.SESSIONS.changed),
    };
    const rewrite = new Set<'CONFIG' | (typeof RECORD_TABS)[number]>();
    if (isEmptyTab('CONFIG') || (tabs.has('CONFIG') && !isSame(remote.teamProfile, merged.teamProfile))) {
      rewrite.add('CONFIG');
    }
    const inPlace: { range: string; values: CellRow[] }[] = [];
    for (const tab of RECORD_TABS) {
      if (isEmptyTab(tab)) rewrite.add(tab);
      if (rewrite.has(tab) || !tabs.has(tab)) continue;
      const { changed, removed } = changes[tab];
      if (!removed && changed.length === 0) continue;
      const patch = removed ? null : rowsInPlace(SHEET_TABS[tab], remote.rawRows[SHEET_TABS[tab]], changedRows[tab]);
      if (patch) inPlace.push(...patch);
      else rewrite.add(tab);
    }
    if (inPlace.length > 0) {
      await sheetsFetch(
        `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
        accessToken,
        { method: 'POST', body: JSON.stringify({ valueInputOption: 'RAW', data: inPlace }) }
      );
    }
    await syncSelectedTabsToSheet(
      accessToken,
      spreadsheetId,
      rewrite,
      {
        team: merged.teamProfile,
        athletes: changes.ATHLETES.kept,
        testers: changes.TESTERS.kept,
        skis: changes.SKIS.kept,
        sessions: changes.SESSIONS.kept,
      },
      remote
    );
    await append(SHEET_TABS.ATHLETES, serializeAthletes(changes.ATHLETES.added));
    await append(SHEET_TABS.TESTERS, serializeTesters(changes.TESTERS.added));
    await append(SHEET_TABS.SKIS, serializeSkis(changes.SKIS.added));

    // Tests point to pairs by number, so the numbers must be settled before the tests are written
    if (changes.SKIS.added.length > 0 && changes.SESSIONS.added.length > 0) {
      const now = await loadWorkspaceFromSheet(accessToken, spreadsheetId, remote.info);
      const owners = new Map(now.skis.map((s) => [s.id, s.owner_id]));
      if (changes.SKIS.added.some((s) => s.owner_id && owners.get(s.id) !== s.owner_id) && pass < MAX_PASSES) {
        remote = now;
        continue;
      }
    }
    await append(SHEET_TABS.SESSIONS, serializeSessions(changes.SESSIONS.added));

    // This device then holds exactly what the sheet stores; the next merge compares against it
    const stored = await loadWorkspaceFromSheet(accessToken, spreadsheetId, remote.info).catch(() => null);
    if (!stored) break;
    const numberTaken = changes.SKIS.added.some(
      (s) => s.owner_id && stored.skis.find((k) => k.id === s.id)?.owner_id !== s.owner_id
    );
    result = stored;
    if (!numberTaken && !wasOverwritten(remote, merged, stored)) break;
    remote = stored;
    await wait(Math.random() * 400 * pass);
  }

  await writeOverview(accessToken, spreadsheetId, result.skis, result.sessions);
  return {
    merged: result,
    conflicts: Array.from(conflicts),
    renamed: Array.from(newIds, ([from, to]) => ({ from, to })),
    title: remote.title,
  };
}

/** A number that grows with every change to the file. Costs far less than reading the sheet. */
export async function getSheetVersion(accessToken: string, spreadsheetId: string): Promise<string> {
  const { version } = await sheetsFetch<{ version?: string }>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(spreadsheetId)}?fields=version&supportsAllDrives=true`,
    accessToken
  );
  return version || '';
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

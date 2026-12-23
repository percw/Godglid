import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { DEFAULT_WAX_INVENTORY, INITIAL_SESSIONS, INITIAL_SKIS } from '../db';
import {
  loadWorkspaceFromSheet,
  mergeAndSyncToSheet,
  SHEET_TABS,
  syncFullWorkspaceToSheet,
} from '../src/lib/googleSheetsService';
import { buildOverviewRows, OVERVIEW_TAB } from '../src/lib/sheetLayout';
import type { WorkspaceData } from '../src/lib/workspaceMerge';
import type { TestSession } from '../types';

/** In-memory Google Sheets API: enough of values.batchGet/batchUpdate to test round trips. */
class FakeSheets {
  tabs = new Map<string, unknown[][]>(Object.values(SHEET_TABS).map((t) => [t, []]));
  gridRows = new Map<string, number>(Object.values(SHEET_TABS).map((t) => [t, 1000]));
  gridColumns = new Map<string, number>(Object.values(SHEET_TABS).map((t) => [t, 26]));
  layoutRequests: Record<string, any>[] = [];
  failLayout = false;
  failWrites = false;

  fetch = async (input: string | URL | Request, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(String(input));
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    const body = init.body ? JSON.parse(String(init.body)) : null;
    const tabOf = (range: string) => range.match(/^'([^']+)'/)![1];

    if (url.pathname.endsWith('/values:batchGet')) {
      const raw = url.searchParams.get('valueRenderOption') === 'UNFORMATTED_VALUE';
      // The default (formatted) output follows the locale: Norwegian sheets give "-3,5"
      const render = (v: unknown) => (raw ? v : typeof v === 'number' ? String(v).replace('.', ',') : v);
      return json({
        valueRanges: url.searchParams.getAll('ranges').map((range) => {
          const rows = this.tabs.get(tabOf(range))!.map((row) => row.map(render));
          while (rows.length > 0 && rows[rows.length - 1].every((c) => c === '')) rows.pop();
          return { values: rows };
        }),
      });
    }
    if (url.pathname.endsWith(':append')) {
      if (this.failWrites) return json({ error: { message: 'Quota exceeded' } }, 429);
      const tab = tabOf(decodeURIComponent(url.pathname.split('/values/')[1]));
      const rows = this.tabs.get(tab)!;
      while (rows.length > 0 && rows[rows.length - 1].every((c) => c === '')) rows.pop();
      this.tabs.set(tab, [...rows, ...body.values]);
      return json({});
    }
    if (url.pathname.endsWith('/values:batchUpdate')) {
      if (this.failWrites) return json({ error: { message: 'Quota exceeded' } }, 429);
      for (const { range, values } of body.data as { range: string; values: unknown[][] }[]) {
        const tab = tabOf(range);
        if (values.length > this.gridRows.get(tab)! || values[0].length > this.gridColumns.get(tab)!) {
          return json({ error: { message: 'exceeds grid limits' } }, 400);
        }
        const existing = this.tabs.get(tab)!;
        const start = Number(range.match(/!A(\d+)$/)![1]) - 1;
        this.tabs.set(tab, [...existing.slice(0, start), ...values, ...existing.slice(start + values.length)]);
      }
      return json({});
    }
    if (url.pathname.endsWith(':batchUpdate')) {
      if (this.failLayout && !body.requests[0].appendDimension) return json({ error: {} }, 500);
      this.layoutRequests.push(...body.requests);
      for (const { appendDimension } of body.requests) {
        if (!appendDimension) continue;
        const tab = Object.values(SHEET_TABS)[appendDimension.sheetId];
        const grid = appendDimension.dimension === 'ROWS' ? this.gridRows : this.gridColumns;
        grid.set(tab, grid.get(tab)! + appendDimension.length);
      }
      return json({});
    }
    return json({
      spreadsheetId: 'sheet',
      properties: { title: 'Test' },
      sheets: Object.values(SHEET_TABS).map((title, sheetId) => ({
        properties: { sheetId, title, gridProperties: { rowCount: this.gridRows.get(title), columnCount: this.gridColumns.get(title) } },
      })),
    });
  };
}

let sheets: FakeSheets;
const session = (id: string, patch: Partial<TestSession> = {}): TestSession => ({
  ...INITIAL_SESSIONS[0],
  id,
  ...patch,
});

async function seed(sessions: TestSession[]): Promise<WorkspaceData> {
  await syncFullWorkspaceToSheet('token', 'sheet', {
    team: { id: 'sheet', name: 'Team', created_at: '2026-01-01', waxInventory: DEFAULT_WAX_INVENTORY },
    athletes: [{ id: 'a1', name: 'Athlete', avatar_initials: 'AT', team: 'Team' }],
    testers: [],
    skis: INITIAL_SKIS,
    sessions,
  });
  return loadWorkspaceFromSheet('token', 'sheet');
}

const pushSessions = (base: WorkspaceData | null, sessions: TestSession[]) =>
  mergeAndSyncToSheet('token', 'sheet', new Set(['SESSIONS']), base, { ...base!, sessions });

const storedIds = async () =>
  (await loadWorkspaceFromSheet('token', 'sheet')).sessions.map((s) => s.id).sort();

beforeEach(() => {
  sheets = new FakeSheets();
  globalThis.fetch = sheets.fetch as typeof fetch;
});

test('decimals survive a round trip through a Norwegian sheet', async () => {
  const loaded = await seed(INITIAL_SESSIONS);
  for (const original of INITIAL_SESSIONS) {
    const stored = loaded.sessions.find((s) => s.id === original.id)!;
    assert.equal(stored.air_temp, original.air_temp);
    assert.equal(stored.snow_temp, original.snow_temp);
  }
  for (const original of INITIAL_SKIS) {
    const stored = loaded.skis.find((s) => s.id === original.id)!;
    assert.deepEqual([stored.fa, stored.hr], [original.fa, original.hr]);
  }
});

test('places and their positions are stored in the sheet', async () => {
  const base = await seed([session('s1')]);
  const places = [{ id: 'sjusjøen', name: 'Sjusjøen', latitude: 61.153, longitude: 10.69 }];
  await mergeAndSyncToSheet('token', 'sheet', new Set(['CONFIG']), base, {
    ...base,
    teamProfile: { ...base.teamProfile, places },
  });
  assert.deepEqual((await loadWorkspaceFromSheet('token', 'sheet')).teamProfile.places, places);
});

test('values typed by hand in the sheet are understood', async () => {
  await seed([session('s1')]);
  const row = sheets.tabs.get(SHEET_TABS.SESSIONS)![1];
  row[1] = 46023; // A real date cell: 2026-01-01
  row[8] = '-3,5';
  sheets.tabs.get(SHEET_TABS.SKIS)![1][0] = 12; // Sticker number stored as a number
  const loaded = await loadWorkspaceFromSheet('token', 'sheet');
  assert.equal(loaded.sessions[0].date, '2026-01-01');
  assert.equal(loaded.sessions[0].air_temp, -3.5);
  assert.equal(loaded.skis[0].id, '12');
});

test('two technicians syncing from the same starting point both keep their tests', async () => {
  const base = await seed([session('start')]);
  await pushSessions(base, [session('from-a'), ...base.sessions]);
  await pushSessions(base, [session('from-b'), ...base.sessions]);
  assert.deepEqual(await storedIds(), ['from-a', 'from-b', 'start']);
});

test('tests saved at the same moment by two people are both kept', async () => {
  const base = await seed([session('start')]);
  await Promise.all([
    pushSessions(base, [session('from-a'), ...base.sessions]),
    pushSessions(base, [session('from-b'), ...base.sessions]),
  ]);
  assert.deepEqual(await storedIds(), ['from-a', 'from-b', 'start']);
});

test('the same pair added twice is read as one', async () => {
  await seed([]);
  const rows = sheets.tabs.get(SHEET_TABS.SKIS)!;
  rows.push([...rows[1]]);
  assert.equal((await loadWorkspaceFromSheet('token', 'sheet')).skis.length, INITIAL_SKIS.length);
});

test('deletes are synced, and do not bring back or remove teammates rows', async () => {
  const base = await seed([session('keep'), session('delete-me')]);
  await pushSessions(base, [session('new'), ...base.sessions]);
  const { conflicts } = await pushSessions(base, base.sessions.filter((s) => s.id !== 'delete-me'));
  assert.deepEqual(await storedIds(), ['keep', 'new']);
  assert.deepEqual(conflicts, []);
});

test('an edit on both sides is reported and the local version is kept', async () => {
  const base = await seed([session('s1', { notes: 'original' })]);
  await pushSessions(base, [{ ...base.sessions[0], notes: 'from teammate' }]);
  const { merged, conflicts } = await pushSessions(base, [{ ...base.sessions[0], notes: 'mine' }]);
  assert.equal(merged.sessions[0].notes, 'mine');
  assert.deepEqual(conflicts, ['session s1']);
});

test('without a stored base nothing in the sheet is deleted', async () => {
  const loaded = await seed([session('in-sheet')]);
  await mergeAndSyncToSheet('token', 'sheet', new Set(['SESSIONS']), null, {
    ...loaded,
    sessions: [session('local-only')],
  });
  assert.deepEqual(await storedIds(), ['in-sheet', 'local-only']);
});

test('a failed write leaves the sheet untouched', async () => {
  const base = await seed([session('s1'), session('s2')]);
  sheets.failWrites = true;
  await assert.rejects(pushSessions(base, [session('s3'), ...base.sessions]), /Quota exceeded/);
  sheets.failWrites = false;
  assert.deepEqual(await storedIds(), ['s1', 's2']);
});

test('more than 5000 result rows are stored and read back', async () => {
  const many = Array.from({ length: 600 }, (_, i) =>
    session(`s${i}`, {
      results: Array.from({ length: 10 }, (_, j) => ({ id: `${i}-${j}`, rank: j + 1, diff_cm: j })),
    })
  );
  const loaded = await seed(many);
  assert.equal(loaded.sessions.length, 600);
  assert.equal(loaded.sessions.every((s) => s.results.length === 10), true);
});

test('the overview lists every active pair and is replaced after a sync', async () => {
  const base = await seed([session('s1')]);
  await pushSessions(base, [session('s1'), session('s2')]);
  const [add] = sheets.layoutRequests.filter((r) => r.addSheet);
  const { updateCells } = sheets.layoutRequests.filter((r) => r.updateCells).at(-1)!;
  assert.equal(add.addSheet.properties.title, OVERVIEW_TAB);
  assert.equal(updateCells.rows.length, INITIAL_SKIS.length + 2);
});

test('an overview that cannot be written does not fail the save', async () => {
  const base = await seed([session('s1')]);
  sheets.failLayout = true;
  await pushSessions(base, [session('s1'), session('s2')]);
  assert.deepEqual(await storedIds(), ['s1', 's2']);
});

test('overview numbers match the tests', () => {
  const [ski] = INITIAL_SKIS;
  const glide = { ...session('g'), date: '2026-02-01', protocol: 'Glide' as const };
  glide.results = [
    { id: '1', ski_id: ski.id, rank: 1, diff_cm: 0 },
    { id: '2', ski_id: INITIAL_SKIS[1].id, rank: 2, diff_cm: 25 },
  ];
  const [first, second, untested] = buildOverviewRows(INITIAL_SKIS, [glide]);
  assert.deepEqual(first.slice(5, 10), [1, 1, 1, 1, 0]);
  assert.deepEqual(second.slice(5, 10), [1, 0, 0, 1, 25]);
  assert.deepEqual(untested.slice(5, 14), [0, 0, null, 0, null, null, 0, null, '']);
  assert.equal(first[13], '2026-02-01');
});

test('kick wax layers are stored in the sheet', async () => {
  const layers = { kick_base: 'Grunnvoks', kick_middle: 'Festevoks kald', kick_top: 'Klister' };
  const loaded = await seed([
    session('k', { protocol: 'Kick', results: [{ id: 'r', ski_id: 'K1', rank: 1, diff_cm: 0, kick_score: 8, ...layers }] }),
  ]);
  const { kick_base, kick_middle, kick_top } = loaded.sessions[0].results[0];
  assert.deepEqual({ kick_base, kick_middle, kick_top }, layers);
});

test('a test saved by someone else while tabs are rewritten is not overwritten', async () => {
  const base = await seed([session('s1'), session('s2')]);
  const plainFetch = globalThis.fetch;
  let teammateSaved = false;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    // The teammate's row lands right after this device has read the sheet
    if (!teammateSaved && String(input).includes('gridProperties')) {
      teammateSaved = true;
      const rows = sheets.tabs.get(SHEET_TABS.SESSIONS)!;
      const copy = [...rows[1]];
      copy[0] = 'from-teammate';
      rows.push(copy);
    }
    return plainFetch(input, init);
  }) as typeof fetch;
  await pushSessions(base, [session('new-here'), session('s1', { location: 'Edited' })]); // s2 deleted
  assert.deepEqual(await storedIds(), ['from-teammate', 'new-here', 's1']);
});

test('the first test in a sheet that never got its header row is kept', async () => {
  await seed([]);
  for (const tab of Object.values(SHEET_TABS)) sheets.tabs.set(tab, []);
  const base = await loadWorkspaceFromSheet('token', 'sheet');
  await pushSessions(base, [session('first')]);
  assert.deepEqual(await storedIds(), ['first']);
});

test('Google 403 answers are told apart', async () => {
  const answer = (error: object) => {
    globalThis.fetch = (async () => new Response(JSON.stringify({ error }), { status: 403 })) as typeof fetch;
    return loadWorkspaceFromSheet('token', 'sheet').then(
      () => assert.fail('should fail'),
      (err) => err
    );
  };
  const activationUrl = 'https://console.developers.google.com/apis/api/sheets.googleapis.com/overview?project=1';
  const disabled = await answer({ details: [{ reason: 'SERVICE_DISABLED', metadata: { activationUrl } }] });
  assert.equal(disabled.reason, 'api-disabled');
  assert.equal(disabled.link, activationUrl);
  assert.equal((await answer({ details: [{ reason: 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' }] })).reason, 'missing-scope');
  assert.equal((await answer({ message: 'The caller does not have permission' })).reason, 'no-access');
  assert.equal((await answer({ errors: [{ reason: 'rateLimitExceeded' }] })).reason, undefined);
});

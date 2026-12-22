import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  loadWorkspaceFromSheet,
  mergeAndSyncToSheet,
  SHEET_TABS,
  syncFullWorkspaceToSheet,
} from '../src/lib/googleSheetsService';
import { claimLocalWorkspace, describeMe } from '../src/lib/people';
import { createLocalWorkspace } from '../src/lib/localWorkspace';
import { addMissingRecords } from '../src/lib/autoSetup';
import type { WorkspaceData } from '../src/lib/workspaceMerge';
import type { Ski, TestSession } from '../types';

/** One sheet shared by everyone, answering in random order like a real network. */
function sharedSheet() {
  const tabs = new Map<string, unknown[][]>(Object.values(SHEET_TABS).map((t) => [t, []]));
  const calls = { read: 0, write: 0, refused: 0 };
  const limits = { refuseNext: 0 };
  globalThis.fetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
    await new Promise((resolve) => setTimeout(resolve, Math.random() * 6));
    const url = new URL(String(input));
    const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    const tabOf = (range: string) => range.match(/'([^']+)'/)![1];
    if (limits.refuseNext > 0) {
      limits.refuseNext--;
      calls.refused++;
      return answer({ error: { message: 'Quota exceeded' } }, 429);
    }
    calls[init.method === 'POST' ? 'write' : 'read']++;
    const body = init.body ? JSON.parse(String(init.body)) : null;
    if (url.pathname.endsWith('values:batchGet')) {
      return answer({ valueRanges: url.searchParams.getAll('ranges').map((r) => ({ values: tabs.get(tabOf(r)) })) });
    }
    if (url.pathname.endsWith(':append')) {
      tabs.get(tabOf(decodeURIComponent(url.pathname)))!.push(...body.values);
      return answer({});
    }
    if (url.pathname.endsWith('values:batchUpdate')) {
      for (const { range, values } of body.data) {
        const rows = tabs.get(tabOf(range)) || [];
        const start = Number(range.match(/!A(\d+)$/)![1]) - 1;
        const next = [...rows.slice(0, start), ...values, ...rows.slice(start + values.length)];
        while (next.length > 0 && (next[next.length - 1] as unknown[]).every((c) => c === '')) next.pop();
        tabs.set(tabOf(range), next);
      }
      return answer({});
    }
    return answer({
      spreadsheetId: 'sheet',
      properties: { title: 'Vennegjengen' },
      sheets: Object.values(SHEET_TABS).map((title, sheetId) => ({
        properties: { sheetId, title, gridProperties: { rowCount: 9999, columnCount: 40 } },
      })),
    });
  }) as typeof fetch;
  return { calls, limits };
}

const TABS = new Set(['ATHLETES', 'TESTERS', 'SKIS', 'SESSIONS'] as const);
const load = () => loadWorkspaceFromSheet('token', 'sheet');
const person = (n: number) => describeMe(`${n}-user-id`, `Kari${n} Nordmann`, 'Meg');

const BRANDS = ['Fischer', 'Madshus', 'Atomic', 'Salomon', 'Rossignol'];
const ski = (id: string, owner: string, n: number): Ski => ({
  id,
  owner_id: owner,
  brand: BRANDS[n % BRANDS.length],
  model: '',
  technique: 'Skate',
  construction: 'Universal',
  grind: `Slip ${n}`,
  structure: '',
  is_active: true,
  created_at: '2026-01-01',
});
const testOf = (id: string, a: string, b: string): TestSession => ({
  id,
  date: '2026-12-20',
  location: 'Testløypa',
  test_mode: 'Hardware',
  protocol: 'Glide',
  session_type: 'Fleet',
  air_temp: -5,
  snow_temp: -6,
  humidity: null,
  snow_type: 'Unknown',
  notes: '',
  tester_name: '',
  results: [
    { id: `${id}-1`, ski_id: a, rank: 1, diff_cm: 0 },
    { id: `${id}-2`, ski_id: b, rank: 2, diff_cm: 12 },
  ],
} as TestSession);

async function startSheet() {
  const owner = claimLocalWorkspace(createLocalWorkspace('no'), person(0));
  await syncFullWorkspaceToSheet('token', 'sheet', { ...owner, team: owner.teamProfile });
}

/** Every pair is stored with its owner, and every test still points to the pairs that were run. */
function assertNothingMixedUp(stored: WorkspaceData, people: number) {
  assert.equal(stored.athletes.length, people + 1);
  assert.equal(stored.testers.length, people + 1);
  assert.equal(stored.skis.length, people * 4);
  assert.equal(stored.sessions.length, people * 3);
  const skis = new Map(stored.skis.map((s) => [s.id, s]));
  for (let n = 1; n <= people; n++) {
    const mine = stored.skis.filter((s) => s.owner_id === person(n).athlete.id);
    assert.deepEqual(mine.map((s) => s.grind), Array(4).fill(`Slip ${n}`), `pairs of person ${n}`);
    for (const session of stored.sessions.filter((s) => s.id.startsWith(`t${n}-`))) {
      for (const r of session.results) assert.equal(skis.get(r.ski_id!)?.owner_id, person(n).athlete.id, session.id);
    }
  }
}

test('twenty people save pairs with the same numbers at the same moment', { timeout: 60_000 }, async () => {
  const { calls } = sharedSheet();
  await startSheet();
  calls.read = calls.write = 0;

  const results = await Promise.all(
    Array.from({ length: 20 }, async (_, i) => {
      const me = person(i + 1);
      const base = await load();
      const local: WorkspaceData = {
        ...base,
        athletes: [...base.athletes, me.athlete],
        testers: [...base.testers, me.tester],
        skis: ['1', '2', '3', '4'].map((id) => ski(id, me.athlete.id, i + 1)),
        sessions: [1, 2, 3].map((k) => testOf(`t${i + 1}-${k}`, '1', String(k + 1))),
      };
      return mergeAndSyncToSheet('token', 'sheet', new Set(TABS), base, local);
    })
  );

  assertNothingMixedUp(await load(), 20);
  assert.deepEqual(results.flatMap((r) => r.conflicts), []);
  assert.ok(results.some((r) => r.renamed.length > 0));
  console.log(`# 20 people: ${calls.read} reads and ${calls.write} writes`);
});

test('people who logged without an account join the same sheet with their own names and pairs', { timeout: 60_000 }, async () => {
  sharedSheet();
  await startSheet();
  for (let n = 1; n <= 20; n++) {
    const local = createLocalWorkspace('no');
    local.skis = ['1', '2', '3', '4'].map((id) => ski(id, local.athletes[0].id, n));
    local.sessions = [1, 2, 3].map((k) => testOf(`t${n}-${k}`, '1', String(k + 1)));
    const base = await load();
    await mergeAndSyncToSheet('token', 'sheet', new Set(TABS), base, addMissingRecords(base, local, person(n)));
  }
  assertNothingMixedUp(await load(), 20);
});

test('people who edit their own pairs at the same moment do not undo each other', { timeout: 60_000 }, async () => {
  sharedSheet();
  await startSheet();
  const empty = await load();
  const skis = Array.from({ length: 8 }, (_, i) => ski(String(i + 1), person(i + 1).athlete.id, i));
  const base = (await mergeAndSyncToSheet('token', 'sheet', new Set(TABS), empty, { ...empty, skis })).merged;
  await Promise.all(
    skis.map((s) =>
      mergeAndSyncToSheet('token', 'sheet', new Set(['SKIS'] as const), base, {
        ...base,
        skis: base.skis.map((k) => (k.id === s.id ? { ...k, grind: 'Ny slip' } : k)),
      })
    )
  );
  const stored = await load();
  assert.deepEqual(stored.skis.map((s) => s.grind), Array(8).fill('Ny slip'));
});

test('a busy Google is asked again, and nothing is stored twice', { timeout: 60_000 }, async () => {
  const { limits, calls } = sharedSheet();
  await startSheet();
  const base = await load();
  limits.refuseNext = 2;
  const { merged } = await mergeAndSyncToSheet('token', 'sheet', new Set(['SESSIONS'] as const), base, {
    ...base,
    sessions: [testOf('only', '1', '2')],
  });
  assert.equal(calls.refused, 2);
  assert.deepEqual(merged.sessions.map((s) => s.id), ['only']);
});

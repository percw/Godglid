import type { TestResult, TestSession } from '../../types';
import type { KnockoutState } from './knockout';
import type { RenamedPair } from './people';
import type { ScannedTable } from './scannedTables';
import type { SoloTest } from './soloTest';

const DRAFT_KEY = 'godglid_test_draft_v1';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Everything typed in the logger, so a locked phone or a closed tab does not lose a test. */
export interface TestDraft {
  savedAt: number;
  mode: string;
  date: string;
  location: string;
  airTemp: string;
  snowTemp: string;
  humidity: string;
  snowType: string;
  grainShape: TestSession['grain_shape'];
  trackState: TestSession['track_state'];
  notes: string;
  productCategory: NonNullable<TestSession['product_category']>;
  results: TestResult[];
  knockout: KnockoutState;
  /** The duels fill the screen. */
  dueling?: boolean;
  solo?: SoloTest;
  /** Tables from a photo that are not saved yet. */
  scanned?: ScannedTable[];
}

export function loadTestDraft(): TestDraft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null') as TestDraft | null;
    if (!draft || Date.now() - draft.savedAt > MAX_AGE_MS) return null;
    return Array.isArray(draft.results) && Array.isArray(draft.knockout?.slots) ? draft : null;
  } catch {
    return null;
  }
}

export function saveTestDraft(draft: Omit<TestDraft, 'savedAt'>): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, savedAt: Date.now() }));
  } catch {
    // Storage is full or blocked; the test is still on screen
  }
}

/** Follows a pair that got a new number while a test with it was under way. */
export function renamePairsInDraft(renamed: RenamedPair[]): void {
  const draft = loadTestDraft();
  if (!draft) return;
  const names = new Map(renamed.map(({ from, to }) => [from, to]));
  const rename = (id: string) => names.get(id) ?? id;
  const { slots, winners, gaps } = draft.knockout;
  saveTestDraft({
    ...draft,
    results: draft.results.map((r) => (r.ski_id ? { ...r, ski_id: rename(r.ski_id) } : r)),
    knockout: {
      slots: slots.map(rename),
      winners: Object.fromEntries(Object.entries(winners).map(([run, id]) => [run, rename(id)])),
      gaps,
    },
    solo: draft.solo && !draft.solo.category ? { ...draft.solo, ids: draft.solo.ids.map(rename) } : draft.solo,
  });
}

const BLIND_KEY = 'godglid_blind_draft_v1';

/** A blind test under way, including which pair hides behind each letter. */
export function loadBlindDraft<T extends object>(): T | null {
  try {
    const draft = JSON.parse(localStorage.getItem(BLIND_KEY) || 'null');
    return draft && Date.now() - draft.savedAt <= MAX_AGE_MS ? draft : null;
  } catch {
    return null;
  }
}

/** Null removes the draft. */
export function saveBlindDraft(draft: object | null): void {
  try {
    if (draft) localStorage.setItem(BLIND_KEY, JSON.stringify({ ...draft, savedAt: Date.now() }));
    else localStorage.removeItem(BLIND_KEY);
  } catch {
    // Storage is full or blocked; the test is still on screen
  }
}

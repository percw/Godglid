import type { TestResult, TestSession } from '../../types';
import type { KnockoutState } from './knockout';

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
  grainShape: NonNullable<TestSession['grain_shape']>;
  trackState: NonNullable<TestSession['track_state']>;
  notes: string;
  productCategory: NonNullable<TestSession['product_category']>;
  results: TestResult[];
  knockout: KnockoutState;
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

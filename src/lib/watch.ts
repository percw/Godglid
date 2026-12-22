import type { Ski } from '../../types';
import { knockoutRounds, type KnockoutState } from './knockout';

const LINK_KEY = 'godglid_watch_v1';

/** The Garmin watch this device sends tests to. */
export interface WatchLink {
  /** Id of the document in Firestore that the watch reads and writes. Knowing it is what gives access. */
  channel: string;
  /** The test that was sent and is not saved yet. */
  testId?: string;
  mode?: 'glide' | 'product';
  /** The last result from the watch that was put into the test. */
  applied?: string;
}

/** The part of the document that GodGlid and the watch exchange. */
export interface WatchChannel {
  testId?: string;
  names?: string[];
  resultFor?: string;
  /** Winner and centimetres for each duel in the order they are run, as places in `names`: "0:10 3:5". */
  duels?: string;
}

export function loadWatchLink(): WatchLink | null {
  try {
    const link = JSON.parse(localStorage.getItem(LINK_KEY) || 'null') as WatchLink | null;
    return typeof link?.channel === 'string' ? link : null;
  } catch {
    return null;
  }
}

/** Null forgets the watch. */
export function saveWatchLink(link: WatchLink | null): void {
  try {
    if (link) localStorage.setItem(LINK_KEY, JSON.stringify(link));
    else localStorage.removeItem(LINK_KEY);
  } catch {
    // Storage is full or blocked; the watch stays connected until the page is closed
  }
}

/** The code as the watch shows it, whatever spaces and case it was typed with. Null until it is complete. */
export function readPairingCode(typed: string): string | null {
  const code = typed.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[2-9A-HJ-NP-Z]{6}$/.test(code) ? code : null;
}

/** The rules for the watch channel allow no more than this. */
const MAX_PAIRS = 16;

/** True when every place has its own pair. */
export const readyForWatch = (slots: string[]): boolean =>
  slots.length >= 2 && slots.length <= MAX_PAIRS && slots.every(Boolean) && new Set(slots).size === slots.length;

/** True for the same pairs in any order. */
export const sameEntrants = (a: string[], b: string[]): boolean => a.length === b.length && a.every((id) => b.includes(id));

/** A short line under the number on the watch: the nickname, or else brand and grind. Only about 17 letters fit. */
export function watchNote(ski: Ski | undefined): string {
  const known = [ski?.brand, ski?.grind].filter((v) => v && !['Unknown', 'None', 'X'].includes(v));
  return (ski?.nickname || known.join(' ')).slice(0, 40);
}

const readDuels = (channel: WatchChannel): number[][] =>
  (channel.duels ?? '').split(' ').filter(Boolean).map((duel) => duel.split(':').map(Number));

export function watchDuels(channel: WatchChannel, testId: string | undefined): number {
  return testId && channel.resultFor === testId ? readDuels(channel).length : 0;
}

/** The duels from the watch as a knockout. Null when the watch has nothing for this test. */
export function knockoutFromWatch(channel: WatchChannel, testId: string | undefined): KnockoutState | null {
  const slots = channel.names ?? [];
  if (!testId || channel.testId !== testId || channel.resultFor !== testId || !readyForWatch(slots)) return null;
  const state: KnockoutState = { slots, winners: {}, gaps: {} };
  const ids = knockoutRounds(state).flat().map((m) => m.id);
  readDuels(channel).slice(0, ids.length).forEach(([place, gapCm], i) => {
    state.winners[ids[i]] = slots[place] ?? '';
    state.gaps[ids[i]] = gapCm || 0;
  });
  return state;
}

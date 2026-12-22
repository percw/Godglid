import type { Athlete, Ski, Tester, TestSession } from '../../types';
import type { WorkspaceData } from './workspaceMerge';

/** Ids used before sign-in, when there is only one person. */
export const LOCAL_ATHLETE_ID = 'ath_primary';
export const LOCAL_TESTER_ID = 'tester_1';

export interface Me {
  athlete: Athlete;
  tester: Tester;
}

/** "Kari Anne Nordmann" becomes "Kari Anne N.", so people with the same first name can be told apart. */
export function shortName(displayName: string): string {
  const parts = displayName.trim().split(/\s+/);
  if (parts.length < 2) return parts[0];
  return `${parts.slice(0, -1).join(' ')} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 3)
    .toUpperCase();

/** The signed-in person as they appear in a shared sheet. The ids are the same on all their devices. */
export function describeMe(uid: string, displayName: string | null | undefined, fallback: string): Me {
  const name = displayName?.trim() ? shortName(displayName) : fallback;
  const initials = initialsOf(name);
  const key = uid.slice(0, 12);
  return {
    athlete: { id: `ath_${key}`, name, avatar_initials: initials, team: '' },
    tester: { id: `tester_${key}`, name, initials },
  };
}

/** Gives the records made before sign-in to the person who signed in. */
export function claimLocalWorkspace(local: WorkspaceData, me: Me): WorkspaceData {
  const owner = (id: string) => (id === LOCAL_ATHLETE_ID ? me.athlete.id : id);
  return {
    teamProfile: {
      ...local.teamProfile,
      raceBags: local.teamProfile.raceBags?.map((bag) => ({ ...bag, athlete_id: bag.athlete_id && owner(bag.athlete_id) })),
    },
    athletes: [me.athlete, ...local.athletes.filter((a) => a.id !== LOCAL_ATHLETE_ID)],
    testers: [me.tester, ...local.testers.filter((t) => t.id !== LOCAL_TESTER_ID)],
    skis: local.skis.map((s) => ({ ...s, owner_id: owner(s.owner_id) })),
    sessions: local.sessions,
  };
}

/** A free id for a pair whose number someone else already uses: "12" becomes "12-KN". */
export function freePairId(
  id: string,
  owner: Pick<Athlete, 'id' | 'avatar_initials'> | undefined,
  taken: { has: (id: string) => boolean }
): string {
  if (!taken.has(id)) return id;
  const initials = owner?.avatar_initials.replace(/[^\p{L}\p{N}]/gu, '') || 'X';
  // The number may already have got the initials in an earlier attempt
  const base = `${id.replace(new RegExp(`-${initials}\\d*$`), '')}-${initials}`;
  let candidate = base;
  // People with the same initials get different numbers, also when they save at the same moment
  const own = Array.from(owner?.id ?? '').reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 90, 7) + 10;
  for (let n = own; taken.has(candidate); n++) candidate = `${base}${n}`;
  return candidate;
}

export interface RenamedPair {
  from: string;
  to: string;
}

/**
 * Pairs are known by the number on the ski, and several people have a pair number 1. A pair that is
 * new here but whose number belongs to someone else gets its own id, also in the tests logged with it.
 */
export function separatePairs(
  local: WorkspaceData,
  remote: WorkspaceData,
  isNew: { ski: (ski: Ski) => boolean; session: (session: TestSession) => boolean }
): { local: WorkspaceData; renamed: RenamedPair[] } {
  const remoteById = new Map(remote.skis.map((s) => [s.id, s]));
  const taken = new Set([...remoteById.keys(), ...local.skis.map((s) => s.id)]);
  const names = new Map<string, string>();
  for (const ski of local.skis) {
    const other = remoteById.get(ski.id);
    if (!other || !ski.owner_id || !isNew.ski(ski) || other.owner_id === ski.owner_id) continue;
    // A sync that stopped halfway may already have stored this pair under its new id
    const isStored = (id: string) => {
      const stored = remoteById.get(id);
      return stored?.owner_id === ski.owner_id && stored.brand === ski.brand && stored.grind === ski.grind;
    };
    const id = freePairId(
      ski.id,
      local.athletes.find((a) => a.id === ski.owner_id),
      { has: (candidate) => taken.has(candidate) && !isStored(candidate) }
    );
    taken.add(id);
    names.set(ski.id, id);
  }
  const renamed = Array.from(names, ([from, to]) => ({ from, to }));
  return { local: renamePairs(local, renamed, (s) => isNew.session(s), remote), renamed };
}

/** Uses the new pair ids, also in the tests and race bags that belong to this device. */
export function renamePairs(
  data: WorkspaceData,
  renamed: RenamedPair[],
  isOwnSession: (session: TestSession) => boolean,
  remote: WorkspaceData
): WorkspaceData {
  if (renamed.length === 0) return data;
  const names = new Map(renamed.map(({ from, to }) => [from, to]));
  const rename = <T extends { ski_id?: string }>(item: T): T =>
    item.ski_id && names.has(item.ski_id) ? { ...item, ski_id: names.get(item.ski_id) } : item;
  return {
    ...data,
    teamProfile: {
      ...data.teamProfile,
      raceBags: data.teamProfile.raceBags?.map((bag) =>
        remote.teamProfile.raceBags?.some((b) => b.id === bag.id) ? bag : { ...bag, items: bag.items.map(rename) }
      ),
    },
    skis: data.skis.map((s) => (names.has(s.id) ? { ...s, id: names.get(s.id)! } : s)),
    sessions: data.sessions.map((s) => (isOwnSession(s) ? { ...s, results: s.results.map(rename) } : s)),
  };
}

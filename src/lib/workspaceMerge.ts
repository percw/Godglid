import { separatePairs, type RenamedPair } from './people';
import type { Athlete, RaceBag, Ski, TeamProfile, Tester, TestSession } from '../../types';

export interface WorkspaceData {
  teamProfile: TeamProfile;
  athletes: Athlete[];
  testers: Tester[];
  skis: Ski[];
  sessions: TestSession[];
}

export interface MergeResult {
  merged: WorkspaceData;
  /** Records changed both here and in the sheet since the last sync. The local version wins. */
  conflicts: string[];
  /** Pairs that got a new id because a teammate has a pair with the same number. */
  renamed: RenamedPair[];
  /** This device's records, with the new ids. */
  local: WorkspaceData;
}

// Undefined, null, false and '' all become an empty or default cell in the sheet, and key order carries no meaning.
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key, v]) => key !== 'created_at' && v !== undefined && v !== null && v !== '' && v !== false)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, v]) => [key, canonical(v)])
    );
  }
  return value;
}

export function isSame(a: unknown, b: unknown): boolean {
  return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
}

/**
 * Applies only what changed locally (local vs. base) on top of the remote rows.
 * Without a base nothing can be proven deleted, so the result is a union.
 */
function mergeRecords<T extends { id: string }>(
  kind: string,
  base: T[] | undefined,
  local: T[],
  remote: T[],
  conflicts: string[]
): T[] {
  const baseById = new Map((base || []).map((r) => [r.id, r]));
  const localById = new Map(local.map((r) => [r.id, r]));
  const remoteIds = new Set(remote.map((r) => r.id));
  const result: T[] = [];

  for (const remoteRow of remote) {
    const baseRow = baseById.get(remoteRow.id);
    const localRow = localById.get(remoteRow.id);

    if (!localRow) {
      if (!baseRow) {
        result.push(remoteRow); // Added by a teammate
      } else if (!isSame(baseRow, remoteRow)) {
        result.push(remoteRow); // Deleted here but edited by a teammate: keep the data
        conflicts.push(`${kind} ${remoteRow.id}`);
      }
      continue;
    }

    const changedLocally = !baseRow || !isSame(baseRow, localRow);
    if (!changedLocally) {
      result.push(remoteRow);
      continue;
    }
    if (!isSame(localRow, remoteRow) && (!baseRow || !isSame(baseRow, remoteRow))) {
      conflicts.push(`${kind} ${remoteRow.id}`);
    }
    result.push(localRow);
  }

  for (const localRow of local) {
    if (remoteIds.has(localRow.id)) continue;
    const baseRow = baseById.get(localRow.id);
    // Present in base, unchanged here, gone remotely: a teammate deleted it.
    if (baseRow && isSame(baseRow, localRow)) continue;
    result.push(localRow);
  }

  return result;
}

export function mergeWorkspace(
  base: WorkspaceData | null,
  localAsSaved: WorkspaceData,
  remote: WorkspaceData
): MergeResult {
  const baseSkis = new Set(base?.skis.map((s) => s.id));
  const baseSessions = new Set(base?.sessions.map((s) => s.id));
  // Without a base nothing can be proven new here
  const { local, renamed } = base
    ? separatePairs(localAsSaved, remote, {
        ski: (s) => !baseSkis.has(s.id),
        session: (s) => !baseSessions.has(s.id),
      })
    : { local: localAsSaved, renamed: [] };
  const conflicts: string[] = [];
  const pick = <K extends 'name' | 'waxInventory'>(key: K): TeamProfile[K] => {
    const localValue = local.teamProfile[key];
    const changed = base ? !isSame(base.teamProfile[key], localValue) : true;
    return changed && localValue !== undefined ? localValue : remote.teamProfile[key];
  };

  const merged: WorkspaceData = {
    teamProfile: {
      ...remote.teamProfile,
      name: pick('name'),
      waxInventory: pick('waxInventory'),
      raceBags: mergeRecords<RaceBag>(
        'race bag',
        base?.teamProfile.raceBags,
        local.teamProfile.raceBags || [],
        remote.teamProfile.raceBags || [],
        conflicts
      ),
      places: mergeRecords(
        'place',
        base?.teamProfile.places,
        local.teamProfile.places || [],
        remote.teamProfile.places || [],
        conflicts
      ),
    },
    athletes: mergeRecords('athlete', base?.athletes, local.athletes, remote.athletes, conflicts),
    testers: mergeRecords('tester', base?.testers, local.testers, remote.testers, conflicts),
    skis: mergeRecords('ski', base?.skis, local.skis, remote.skis, conflicts),
    sessions: mergeRecords('session', base?.sessions, local.sessions, remote.sessions, conflicts).sort(
      (a, b) => b.date.localeCompare(a.date)
    ),
  };

  return { merged, conflicts, renamed, local };
}

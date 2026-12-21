import type { Athlete, Ski, TeamProfile, Tester, TestSession } from '../../types';
import type { WorkspaceData } from './workspaceMerge';

export type SheetTabKey = 'CONFIG' | 'ATHLETES' | 'TESTERS' | 'SKIS' | 'SESSIONS';

export interface OfflineQueueItem {
  id: string;
  timestamp: string;
  tab: SheetTabKey | 'ALL';
  summary: string;
  destructive?: boolean;
}

export interface OfflineWorkspaceSnapshot {
  spreadsheetId: string;
  title: string;
  savedAt: string;
  teamProfile: TeamProfile;
  athletes: Athlete[];
  testers: Tester[];
  skis: Ski[];
  sessions: TestSession[];
}

const QUEUE_STORAGE_KEY = 'godglid_offline_queue_v1';
const SNAPSHOT_STORAGE_KEY = 'godglid_offline_snapshot_v1';

export function loadOfflineQueue(spreadsheetId: string | null): OfflineQueueItem[] {
  if (!spreadsheetId) return [];
  try {
    const raw = localStorage.getItem(`${QUEUE_STORAGE_KEY}_${spreadsheetId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(spreadsheetId: string | null, items: OfflineQueueItem[]): boolean {
  if (!spreadsheetId) return true;
  try {
    localStorage.setItem(`${QUEUE_STORAGE_KEY}_${spreadsheetId}`, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export function clearOfflineQueue(spreadsheetId: string | null): void {
  if (!spreadsheetId) return;
  try {
    localStorage.removeItem(`${QUEUE_STORAGE_KEY}_${spreadsheetId}`);
  } catch {
    // ignore
  }
}

export function loadOfflineSnapshot(spreadsheetId: string | null): OfflineWorkspaceSnapshot | null {
  if (!spreadsheetId) return null;
  try {
    const raw = localStorage.getItem(`${SNAPSHOT_STORAGE_KEY}_${spreadsheetId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.spreadsheetId === spreadsheetId) {
      return parsed as OfflineWorkspaceSnapshot;
    }
    return null;
  } catch {
    return null;
  }
}

/** Returns false when the browser refused to store the data (storage full or blocked). */
export function saveOfflineSnapshot(snapshot: OfflineWorkspaceSnapshot): boolean {
  try {
    localStorage.setItem(
      `${SNAPSHOT_STORAGE_KEY}_${snapshot.spreadsheetId}`,
      JSON.stringify(snapshot)
    );
    return true;
  } catch {
    return false;
  }
}

export function clearOfflineSnapshot(spreadsheetId: string | null): void {
  if (!spreadsheetId) return;
  try {
    localStorage.removeItem(`${SNAPSHOT_STORAGE_KEY}_${spreadsheetId}`);
  } catch {
    // ignore
  }
}

// The workspace as it was at the last successful read or sync, used to work out local changes
const BASE_STORAGE_KEY = 'godglid_sync_base_v1';

export function loadSyncBase(spreadsheetId: string): WorkspaceData | null {
  try {
    const raw = localStorage.getItem(`${BASE_STORAGE_KEY}_${spreadsheetId}`);
    return raw ? (JSON.parse(raw) as WorkspaceData) : null;
  } catch {
    return null;
  }
}

export function saveSyncBase(spreadsheetId: string, data: WorkspaceData): void {
  const key = `${BASE_STORAGE_KEY}_${spreadsheetId}`;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // A stale base could look like teammates' rows were deleted here; no base is safe.
    localStorage.removeItem(key);
  }
}

export function getTouchedTabs(queue: OfflineQueueItem[]): Set<SheetTabKey> {
  const tabs = new Set<SheetTabKey>();
  for (const item of queue) {
    if (item.tab === 'ALL') {
      tabs.add('CONFIG');
      tabs.add('ATHLETES');
      tabs.add('TESTERS');
      tabs.add('SKIS');
      tabs.add('SESSIONS');
    } else {
      tabs.add(item.tab);
    }
  }
  return tabs;
}

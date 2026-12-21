import type { Athlete, Ski, TeamProfile, Tester, TestSession } from '../../types';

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

export function saveOfflineQueue(spreadsheetId: string | null, items: OfflineQueueItem[]): void {
  if (!spreadsheetId) return;
  try {
    localStorage.setItem(`${QUEUE_STORAGE_KEY}_${spreadsheetId}`, JSON.stringify(items));
  } catch {
    // ignore quota errors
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

export function saveOfflineSnapshot(snapshot: OfflineWorkspaceSnapshot): void {
  try {
    localStorage.setItem(
      `${SNAPSHOT_STORAGE_KEY}_${snapshot.spreadsheetId}`,
      JSON.stringify(snapshot)
    );
  } catch {
    // ignore quota errors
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

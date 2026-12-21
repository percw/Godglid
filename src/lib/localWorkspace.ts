import { DEFAULT_WAX_INVENTORY } from '../../db';
import type { Language } from './i18n';
import type { WorkspaceData } from './workspaceMerge';

const LOCAL_WORKSPACE_KEY = 'godglid_local_workspace_v1';

export function createLocalWorkspace(lang: Language, name?: string | null): WorkspaceData {
  const firstName = name?.trim().split(/\s+/)[0];
  const me = firstName || (lang === 'no' ? 'Meg' : 'Me');
  const teamName = lang === 'no' ? 'Min skipark' : 'My ski park';
  return {
    teamProfile: {
      id: 'local',
      name: teamName,
      created_at: new Date().toISOString(),
      waxInventory: DEFAULT_WAX_INVENTORY,
      raceBags: [],
    },
    athletes: [
      { id: 'ath_primary', name: me, avatar_initials: me.slice(0, 2).toUpperCase(), team: teamName },
    ],
    testers: [{ id: 'tester_1', name: me, initials: me.slice(0, 2).toUpperCase() }],
    skis: [],
    sessions: [],
  };
}

export function loadLocalWorkspace(): WorkspaceData | null {
  try {
    const raw = localStorage.getItem(LOCAL_WORKSPACE_KEY);
    return raw ? (JSON.parse(raw) as WorkspaceData) : null;
  } catch {
    return null;
  }
}

/** Returns false when the browser refused to store the data (storage full or blocked). */
export function saveLocalWorkspace(workspace: WorkspaceData): boolean {
  try {
    localStorage.setItem(LOCAL_WORKSPACE_KEY, JSON.stringify(workspace));
    return true;
  } catch {
    return false;
  }
}

export function clearLocalWorkspace(): void {
  try {
    localStorage.removeItem(LOCAL_WORKSPACE_KEY);
  } catch {
    // Storage is blocked, so there is nothing to remove
  }
}

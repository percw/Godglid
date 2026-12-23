import {
  SheetsAuthError,
  createGodGlidSpreadsheet,
  inspectSpreadsheet,
  sheetsFetch,
} from './googleSheetsService';
import { claimLocalWorkspace, separatePairs, type Me } from './people';
import type { WorkspaceData } from './workspaceMerge';

const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';

/** Finds the most recently used GodGlid sheet this account has already given the app access to. */
async function findExistingSheet(
  accessToken: string
): Promise<{ spreadsheetId: string; title: string } | null> {
  // The drive.file scope limits this list to files GodGlid created or the user picked
  const params = new URLSearchParams({
    q: "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false",
    orderBy: 'modifiedTime desc',
    pageSize: '10',
    fields: 'files(id)',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  const { files = [] } = await sheetsFetch<{ files?: Array<{ id: string }> }>(
    `${DRIVE_FILES_URL}?${params}`,
    accessToken
  );
  for (const file of files) {
    const info = await inspectSpreadsheet(accessToken, file.id).catch((err) => {
      // One sheet that was removed or closed must not keep the others from opening
      if (err instanceof SheetsAuthError && err.reason === 'no-access') return null;
      throw err;
    });
    if (info?.isInitialized) return { spreadsheetId: info.spreadsheetId, title: info.title };
  }
  return null;
}

/**
 * Opens the user's GodGlid sheet, or creates one. If the search fails this throws instead of
 * creating, so a temporary error never leaves people with two sheets.
 */
export async function findOrCreateSheet(
  accessToken: string,
  starter: WorkspaceData
): Promise<{ spreadsheetId: string; title: string; created: boolean }> {
  const existing = await findExistingSheet(accessToken);
  if (existing) return { ...existing, created: false };

  const info = await createGodGlidSpreadsheet(accessToken, {
    teamName: starter.teamProfile.name,
    teamProfile: starter.teamProfile,
    athletes: starter.athletes,
    testers: starter.testers,
    skis: starter.skis,
    sessions: starter.sessions,
  });
  return { spreadsheetId: info.spreadsheetId, title: info.title, created: true };
}

/** Adds records from the account-free workspace that the sheet does not have. */
export function addMissingRecords(sheet: WorkspaceData, unclaimed: WorkspaceData, me: Me): WorkspaceData {
  const sessionIds = new Set(sheet.sessions.map((s) => s.id));
  const { local } = separatePairs(claimLocalWorkspace(unclaimed, me), sheet, {
    ski: () => true,
    session: (s) => !sessionIds.has(s.id),
  });
  const union = <T extends { id: string }>(existing: T[], extra: T[]): T[] => {
    const ids = new Set(existing.map((r) => r.id));
    return [...existing, ...extra.filter((r) => !ids.has(r.id))];
  };
  return {
    teamProfile: {
      ...sheet.teamProfile,
      raceBags: union(sheet.teamProfile.raceBags || [], local.teamProfile.raceBags || []),
      places: union(sheet.teamProfile.places || [], local.teamProfile.places || []),
    },
    athletes: union(sheet.athletes, local.athletes),
    testers: union(sheet.testers, local.testers),
    skis: union(sheet.skis, local.skis),
    sessions: union(sheet.sessions, local.sessions),
  };
}

const JOIN_PARAM = 'ark';

export function buildInviteUrl(spreadsheetId: string): string {
  return `${window.location.origin}${window.location.pathname}?${JOIN_PARAM}=${spreadsheetId}`;
}

export function readInvitedSheetId(): string | null {
  const id = new URLSearchParams(window.location.search).get(JOIN_PARAM);
  return id && /^[a-zA-Z0-9_-]{20,120}$/.test(id) ? id : null;
}

export function clearInviteFromUrl(): void {
  window.history.replaceState(null, '', window.location.pathname);
}

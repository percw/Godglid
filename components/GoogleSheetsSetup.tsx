import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Link2,
  PlusCircle,
  CheckCircle2,
  ArrowRight,
  Loader2,
  LogOut,
  Cloud,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { Logo } from './Logo';
import { GoogleSignInButton } from './GoogleSignInButton';
import {
  createGodGlidSpreadsheet,
  extractSpreadsheetId,
  initializeGodGlidTabs,
  inspectSpreadsheet,
  SheetConnectionInfo,
  SheetsAuthError,
} from '../src/lib/googleSheetsService';
import { explainGoogleError, type GoogleProblem } from '../src/lib/googleErrors';
import { requestConsentNextTime } from '../src/lib/firebase';
import { GoogleProblemText } from './GoogleProblemText';
import { pickSpreadsheet } from '../src/lib/drivePicker';
import type { WorkspaceData } from '../src/lib/workspaceMerge';
import { useI18n } from '../src/lib/i18n';
import { claimLocalWorkspace, describeMe } from '../src/lib/people';
import { INITIAL_SESSIONS, INITIAL_SKIS } from '../db';

interface GoogleSheetsSetupProps {
  user: User;
  accessToken: string | null;
  savedSpreadsheetId: string | null;
  savedSpreadsheetTitle: string | null;
  localWorkspace: WorkspaceData | null;
  /** Set when the user opened a teammate's invite link. */
  invitedSheetId: string | null;
  setupError: GoogleProblem | null;
  signInError: GoogleProblem | null;
  onRetryAutoSetup?: () => void;
  onLocalWorkspaceMoved: () => void;
  onReconnectGoogle: () => Promise<string | null>;
  onConnectedSheet: (info: { spreadsheetId: string; title: string }) => void;
  onUseFirebaseInstead?: () => void;
  onUseDemoInstead?: () => void;
  onSignOut: () => void;
  onCancel?: () => void;
}

export const GoogleSheetsSetup: React.FC<GoogleSheetsSetupProps> = ({
  user,
  accessToken,
  savedSpreadsheetId,
  savedSpreadsheetTitle,
  localWorkspace,
  invitedSheetId,
  setupError,
  signInError,
  onRetryAutoSetup,
  onLocalWorkspaceMoved,
  onReconnectGoogle,
  onConnectedSheet,
  onUseFirebaseInstead,
  onUseDemoInstead,
  onSignOut,
  onCancel,
}) => {
  const [tab, setTab] = useState<'create' | 'connect'>(
    invitedSheetId || savedSpreadsheetId ? 'connect' : 'create'
  );

  const { lang, tx } = useI18n();
  const localRecordCount = localWorkspace
    ? localWorkspace.sessions.length + localWorkspace.skis.length
    : 0;
  const [includeLocalData, setIncludeLocalData] = useState(localRecordCount > 0);
  const me = describeMe(user.uid, user.displayName, tx('Meg', 'Me'));

  // Option A: Create New Sheet
  const [teamName, setTeamName] = useState('');
  const [firstAthlete, setFirstAthlete] = useState(me.athlete.name);
  const [includeSampleData, setIncludeSampleData] = useState(false);
  const [confirmCreateOpen, setConfirmCreateOpen] = useState(false);

  // Option B: Connect Existing Sheet
  const [sheetUrlInput, setSheetUrlInput] = useState(invitedSheetId || savedSpreadsheetId || '');
  const [inspected, setInspected] = useState<SheetConnectionInfo | null>(null);
  const [confirmInitOpen, setConfirmInitOpen] = useState(false);

  const [busy, setBusy] = useState(false);
  const [needsReauth, setNeedsReauth] = useState(!accessToken || setupError?.fix === 'reconnect');
  const [error, setError] = useState<GoogleProblem | null>(setupError);

  const shownError = error || signInError;
  // After a failed automatic setup one button is usually enough; the forms are there on request
  const [showForms, setShowForms] = useState(false);
  const onlyRetry =
    !showForms && !invitedSheetId && Boolean(onRetryAutoSetup) && setupError?.fix !== 'choose';

  /** An invited friend needs one button, not a choice between ways to set up. */
  const onlyJoin = !showForms && Boolean(invitedSheetId) && !inspected;

  const ensureToken = async (): Promise<string | null> => {
    if (accessToken && !needsReauth) return accessToken;
    const refreshed = await onReconnectGoogle();
    if (!refreshed) {
      setNeedsReauth(true);
      return null;
    }
    setNeedsReauth(false);
    return refreshed;
  };

  const reportError = (err: unknown) => {
    if (err instanceof SheetsAuthError && (err.reason === 'expired' || err.reason === 'missing-scope')) {
      if (err.reason === 'missing-scope') requestConsentNextTime();
      setNeedsReauth(true);
    }
    setError(explainGoogleError(err, lang));
  };

  /** Opens Google's file picker, limited to one file when a link was pasted. */
  const handlePick = async (fileId?: string) => {
    setError(null);
    setInspected(null);
    setBusy(true);
    try {
      const token = await ensureToken();
      if (!token) return;
      const picked = await pickSpreadsheet(token, { locale: lang, fileId });
      if (!picked) return;
      const sheet = await inspectSpreadsheet(token, picked.id);
      // Choosing the sheet was the decision, so a ready sheet opens at once
      if (sheet.isInitialized) onConnectedSheet({ spreadsheetId: sheet.spreadsheetId, title: sheet.title });
      else setInspected(sheet);
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleInspect = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInspected(null);

    const id = extractSpreadsheetId(sheetUrlInput);
    if (!id) {
      setError({
        fix: 'choose',
        message: tx('Lim inn hele lenken til Google-arket.', 'Paste the full link to the Google Sheet.'),
      });
      return;
    }

    setBusy(true);
    try {
      const token = await ensureToken();
      if (!token) return;
      setInspected(await inspectSpreadsheet(token, id));
    } catch (err) {
      if (err instanceof SheetsAuthError && err.reason === 'no-access') {
        await handlePick(id); // Not opened with GodGlid on this account yet
        return;
      }
      reportError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleExecuteCreate = async () => {
    setConfirmCreateOpen(false);
    setBusy(true);
    setError(null);
    try {
      const token = await ensureToken();
      if (!token) return;

      const cleanTeam = teamName.trim() || tx('Skilaget', 'Ski team');
      const athleteName = firstAthlete.trim() || tx('Utøver 1', 'Athlete 1');
      const athletes = [{ ...me.athlete, name: athleteName, team: cleanTeam }];

      const moved = includeLocalData && localWorkspace ? claimLocalWorkspace(localWorkspace, me) : null;
      const info = await createGodGlidSpreadsheet(token, {
        teamName: cleanTeam,
        athletes: moved ? moved.athletes : athletes,
        testers: moved ? moved.testers : [me.tester],
        teamProfile: moved ? moved.teamProfile : undefined,
        skis: moved
          ? moved.skis
          : includeSampleData
          ? INITIAL_SKIS.map((s) => ({ ...s, owner_id: me.athlete.id }))
          : [],
        sessions: moved ? moved.sessions : includeSampleData ? INITIAL_SESSIONS : [],
      });

      if (moved) onLocalWorkspaceMoved();
      onConnectedSheet({ spreadsheetId: info.spreadsheetId, title: info.title });
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleExecuteInitTabs = async () => {
    if (!inspected) return;
    setConfirmInitOpen(false);
    setBusy(true);
    setError(null);
    try {
      const token = await ensureToken();
      if (!token) return;

      const athleteName = firstAthlete.trim() || user.displayName?.split(' ')[0] || tx('Utøver 1', 'Athlete 1');
      await initializeGodGlidTabs(token, inspected.spreadsheetId, inspected.missingTabs, {
        teamName: inspected.title,
        athletes: [
          { ...me.athlete, name: athleteName, team: inspected.title },
        ],
        testers: [me.tester],
        skis: [],
        sessions: [],
      });

      onConnectedSheet({ spreadsheetId: inspected.spreadsheetId, title: inspected.title });
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] dark:bg-[#0B0F17] text-[#0E1726] dark:text-[#F1F5F9] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Logo size={36} />
            <div>
              <h1 className="font-display text-lg font-extrabold tracking-tight">
                {onlyJoin
                  ? tx('Bli med i felles testark', 'Join the shared test sheet')
                  : tx('Koble til ditt eget Google-ark', 'Connect Your Own Google Sheet')}
              </h1>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {user.email || user.displayName} · {tx('Dataene ligger i arket ditt', 'Your data stays in your sheet')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] hover:text-[#0E1726] dark:hover:text-[#F1F5F9] cursor-pointer"
              >
                {tx('Tilbake', 'Back')}
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] hover:text-red-500 inline-flex items-center gap-1 cursor-pointer"
            >
              <LogOut size={14} /> {tx('Logg ut', 'Sign Out')}
            </button>
          </div>
        </div>

        {/* Reconnect Prompt when in-memory token is missing */}
        {needsReauth && (
          <div className="mx-6 mt-5 p-4 rounded-xl bg-[#0066FF]/5 dark:bg-[#00D2FF]/10 border border-[#0066FF]/30 dark:border-[#00D2FF]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-[#0E1726] dark:text-[#F1F5F9]">
                {tx('Gi tilgang til Google Regneark', 'Authorize Google Sheets Session')}
              </div>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {savedSpreadsheetTitle
                  ? tx(`Koble til igjen for å synkronisere «${savedSpreadsheetTitle}».`, `Reconnect to resume syncing "${savedSpreadsheetTitle}".`)
                  : tx('Gi tilgang til Google Sheets på nytt for å lage eller åpne et ark.', 'Refresh your Google Sheets permission to create or open a spreadsheet.')}
              </p>
            </div>
            <GoogleSignInButton
              label={tx('Gi tilgang', 'Authorize Sheets')}
              loading={busy}
              onClick={async () => {
                setBusy(true);
                setError(null);
                try {
                  const tok = await onReconnectGoogle();
                  if (tok) {
                    setNeedsReauth(false);
                    if (savedSpreadsheetId && !invitedSheetId) {
                      onConnectedSheet({
                        spreadsheetId: savedSpreadsheetId,
                        title: savedSpreadsheetTitle || 'GodGlid Google Sheet',
                      });
                    }
                  }
                } catch (err) {
                  reportError(err);
                } finally {
                  setBusy(false);
                }
              }}
              className="h-9 px-3.5 text-xs"
            />
          </div>
        )}

        {/* Mode Switch */}
        <div className={onlyRetry || onlyJoin ? 'hidden' : 'px-6 pt-5'}>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]">
            <button
              type="button"
              onClick={() => {
                setTab('create');
                setError(null);
              }}
              className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                tab === 'create'
                  ? 'bg-white dark:bg-[#0B0F17] text-[#059669] dark:text-[#10B981] border border-[#E2E8F0] dark:border-[#1E293B]'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              <PlusCircle size={15} /> {tx('Nytt ark', 'New sheet')}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('connect');
                setError(null);
              }}
              className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                tab === 'connect'
                  ? 'bg-white dark:bg-[#0B0F17] text-[#0066FF] dark:text-[#00D2FF] border border-[#E2E8F0] dark:border-[#1E293B]'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              <Link2 size={15} /> {tx('Bruk et ark som finnes', 'Use an existing sheet')}
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {shownError && (
            <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-medium">
              <GoogleProblemText problem={shownError} />
            </div>
          )}

          {onRetryAutoSetup && !needsReauth && (
            <button
              type="button"
              onClick={onRetryAutoSetup}
              className="w-full h-11 px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold cursor-pointer"
            >
              {tx('Prøv igjen', 'Try again')}
            </button>
          )}

          {invitedSheetId && !inspected && (
            <div className="space-y-3">
              <p className="text-sm">
                {tx(
                  'Du er invitert til et felles Google-ark. Velg arket i vinduet fra Google for å bli med.',
                  'You are invited to a shared Google Sheet. Choose it in the Google window to join.'
                )}
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => handlePick(invitedSheetId)}
                className="w-full h-11 px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold cursor-pointer disabled:opacity-50"
              >
                {tx('Bli med i arket', 'Join the sheet')}
              </button>
            </div>
          )}

          {onlyRetry || onlyJoin ? (
            <button
              type="button"
              onClick={() => setShowForms(true)}
              className="w-full h-11 px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] text-sm font-semibold cursor-pointer"
            >
              {onlyJoin
                ? tx('Bruk et annet ark', 'Use another sheet')
                : tx('Lag eller velg arket selv', 'Create or choose the sheet yourself')}
            </button>
          ) : tab === 'create' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1.5">
                    {tx('Lag eller klubb', 'Team / Club Name')}
                  </label>
                  <input
                    type="text"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder={tx('f.eks. Lillehammer SK', 'e.g. Lillehammer SK')}
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1.5">
                    {tx('Første utøver', 'First Athlete Name')}
                  </label>
                  <input
                    type="text"
                    value={firstAthlete}
                    onChange={(e) => setFirstAthlete(e.target.value)}
                    placeholder={tx('f.eks. Ingrid', 'e.g. Ingrid')}
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-sm"
                  />
                </div>
              </div>

              {localRecordCount > 0 && localWorkspace && (
                <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#059669]/10 border border-[#059669]/30 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeLocalData}
                    onChange={(e) => setIncludeLocalData(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span className="text-xs font-bold">
                    {lang === 'no'
                      ? `Ta med ${localWorkspace.sessions.length} tester og ${localWorkspace.skis.length} skipar fra denne enheten`
                      : `Bring ${localWorkspace.sessions.length} tests and ${localWorkspace.skis.length} ski pairs from this device`}
                  </span>
                </label>
              )}

              <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSampleData}
                  onChange={(e) => setIncludeSampleData(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#059669]"
                />
                <div className="space-y-0.5">
                  <div className="text-xs font-bold">
                    {tx('Fyll arket med oppdiktede eksempeltester', 'Fill the sheet with made-up sample tests')}
                  </div>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                    {tx('La stå tomt hvis du vil starte med et blankt ark.', 'Leave unchecked for a clean empty Google Sheet ready for your own ski park.')}
                  </p>
                </div>
              </label>

              <div className="p-3.5 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs text-[#475569] dark:text-[#94A3B8] space-y-1">
                <div className="font-bold text-[#0E1726] dark:text-[#F1F5F9] flex items-center gap-1.5">
                  <FileSpreadsheet size={14} className="text-[#059669] dark:text-[#10B981]" />
                  {tx('Lager fem faner i Google Disk', 'Creates 5 human-readable tabs in your Google Drive')}
                </div>
                <p className="font-mono text-[11px]">
                  GodGlid_Config · GodGlid_Athletes · GodGlid_Testers · GodGlid_Skis · GodGlid_Sessions
                </p>
                <p>{tx('Del arket med teamet i Google Regneark, så synkroniserer alle mot samme fil.', 'Share the spreadsheet with teammates in Google Sheets so everyone syncs to the same file.')}</p>
              </div>

              <button
                type="button"
                disabled={busy || needsReauth}
                onClick={() => setConfirmCreateOpen(true)}
                className="w-full h-11 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {busy ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> {tx('Oppretter ark ...', 'Creating Google Sheet...')}
                  </>
                ) : (
                  <>
                    {tx('Opprett Google-ark', 'Create Google Sheet')} <ArrowRight size={16} />
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                disabled={busy || needsReauth}
                onClick={() => handlePick()}
                className="w-full h-11 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <FileSpreadsheet size={16} /> {tx('Velg ark fra Google Disk', 'Choose from Google Drive')}
              </button>
              <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                {tx(
                  'GodGlid får bare tilgang til arket du velger. Ark som er delt med deg, ligger også her.',
                  'GodGlid only gets access to the sheet you choose. Sheets shared with you are listed too.'
                )}
              </p>

              <form onSubmit={handleInspect} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1.5">
                    {tx('Lenke til Google-arket', 'Google Sheet URL or Spreadsheet ID')}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={sheetUrlInput}
                      onChange={(e) => setSheetUrlInput(e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/d/..."
                      className="flex-1 h-10 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-mono"
                    />
                    <button
                      type="submit"
                      disabled={busy || needsReauth}
                      className="h-10 px-4 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {busy ? <Loader2 size={14} className="animate-spin" /> : tx('Sjekk', 'Check')}
                    </button>
                  </div>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] mt-1.5">
                    {tx('Lim inn lenken til ditt eget ark, eller et ark noen har delt med deg.', 'Paste your own sheet link or one shared with you by your Head Wax Technician.')}
                  </p>
                </div>
              </form>

              {inspected && (
                <div className="p-4 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display font-bold text-sm">{inspected.title}</div>
                      <div className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8]">
                        {tx('Faner i arket: ', 'Existing tabs: ')}{inspected.existingTabs.join(', ') || tx('Ingen', 'None')}
                      </div>
                    </div>
                    {inspected.isInitialized && (
                      <CheckCircle2 size={18} className="text-[#059669] dark:text-[#10B981] shrink-0" />
                    )}
                  </div>

                  {inspected.isInitialized ? (
                    <button
                      type="button"
                      onClick={() =>
                        onConnectedSheet({
                          spreadsheetId: inspected.spreadsheetId,
                          title: inspected.title,
                        })
                      }
                      className="w-full h-10 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {tx('Åpne arket', 'Open the sheet')} <ArrowRight size={15} />
                    </button>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                        {tx('Arket har ikke GodGlid-faner ennå. Appen kan legge til fanene som mangler (', 'This spreadsheet does not yet have GodGlid tabs. We can add the missing tabs (')}
                        <span className="font-mono">{inspected.missingTabs.join(', ')}</span>{tx(') uten å røre det du har fra før.', ') without touching your existing tabs.')}
                      </p>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmInitOpen(true)}
                        className="w-full h-10 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {tx('Legg til faner og koble til', 'Add tabs and connect')} <ArrowRight size={15} />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Secondary Alternatives Footer */}
          <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] dark:text-[#94A3B8]">
            {onUseFirebaseInstead && (
              <button
                type="button"
                onClick={onUseFirebaseInstead}
                className="font-semibold hover:text-[#0066FF] dark:hover:text-[#00D2FF] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Cloud size={13} /> {tx('Bruk lag uten Google-ark', 'Use a team without a Google Sheet')}
              </button>
            )}
            {onUseDemoInstead && (
              <button
                type="button"
                onClick={onUseDemoInstead}
                className="font-semibold hover:text-[#0066FF] dark:hover:text-[#00D2FF] inline-flex items-center gap-1 cursor-pointer"
              >
                <Sparkles size={13} /> {tx('Prøv demoen', 'Try the demo')}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Explicit Confirmation Dialog: Create New Spreadsheet */}
      {confirmCreateOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmCreateOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#059669]/10 text-[#059669] dark:text-[#10B981] flex items-center justify-center shrink-0">
                <FileSpreadsheet size={20} />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold">
                  {tx('Opprette nytt Google-ark på kontoen din?', 'Create New Google Sheet in Your Account?')}
                </h3>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                  {tx('Appen lager et nytt ark som heter', 'This will create a new spreadsheet titled')}{' '}
                  <strong>"GodGlid — {teamName.trim() || tx('Skilaget', 'Ski team')}"</strong> {tx('med faner for utøvere, testere, ski og tester', 'with tabs for athletes, testers, skis and tests')}
                  {includeLocalData ? tx(' og kopierer inn dataene fra denne enheten.', ' and copy in the data from this device.') : includeSampleData ? tx(' og legger inn oppdiktede eksempeltester.', ' and add made-up sample tests.') : tx(' klart til bruk.', ' ready to use.')}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmCreateOpen(false)}
                className="h-9 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-semibold cursor-pointer"
              >
                {tx('Avbryt', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={handleExecuteCreate}
                className="h-9 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold cursor-pointer"
              >
                {tx('Opprett ark', 'Confirm & Create Sheet')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Dialog: Add Tabs to Existing Spreadsheet */}
      {confirmInitOpen && inspected && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmInitOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#D97706]/10 text-[#D97706] flex items-center justify-center shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold">
                  {tx('Legge GodGlid-faner i "', 'Add GodGlid Tabs to "')}{inspected.title}"?
                </h3>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                  {tx('Appen legger til ', 'This will add ')}{inspected.missingTabs.length} {tx('nye faner:', 'new tab(s):')}{' '}
                  <span className="font-mono">{inspected.missingTabs.join(', ')}</span> {tx('og skriver kolonnenavn. Fanene du har (', 'and write column headers. Your existing tabs (')}{inspected.existingTabs.join(', ')}{tx(') blir ikke endret.', ') will not be modified.')}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmInitOpen(false)}
                className="h-9 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-semibold cursor-pointer"
              >
                {tx('Avbryt', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={handleExecuteInitTabs}
                className="h-9 px-4 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-bold cursor-pointer"
              >
                {tx('Legg til fanene', 'Add the tabs')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

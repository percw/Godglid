import React, { useState } from 'react';
import {
  Copy,
  Check,
  RefreshCw,
  Plus,
  Trash2,
  Users,
  Cloud,
  LogOut,
  FileJson,
  Shield,
  FileSpreadsheet,
  ExternalLink,
  Link2,
} from 'lucide-react';
import { Athlete, Ski, TeamBackupPayload, TeamMember, TeamProfile, Tester, TestSession } from '../types';
import { useI18n } from '../src/lib/i18n';
import { buildInviteUrl } from '../src/lib/autoSetup';
import { Card } from './Card';
import { OpenSourceHub } from './OpenSourceHub';

interface TeamSettingsProps {
  /** The user's own data, saved on this device only. */
  isOwnLocalData?: boolean;
  backendMode: 'sheets' | 'firebase' | 'demo';
  sheetsMeta: {
    spreadsheetId: string;
    title: string;
    url: string;
    lastSyncedAt: string | null;
  } | null;
  isRefreshingSheet: boolean;
  onRefreshFromSheet: () => Promise<void> | void;
  onOpenSheetSwitcher: () => void;
  currentUid: string | null;
  teamProfile: TeamProfile | null;
  members: TeamMember[];
  athletes: Athlete[];
  testers: Tester[];
  waxInventory: string[];
  skis: Ski[];
  sessions: TestSession[];
  onUpdateTeamName: (name: string) => Promise<void> | void;
  onRegenerateInviteCode: () => Promise<void> | void;
  onAddAthlete: (athlete: Athlete) => Promise<void> | void;
  onDeleteAthlete: (id: string) => Promise<void> | void;
  onAddTester: (tester: Tester) => Promise<void> | void;
  onDeleteTester: (id: string) => Promise<void> | void;
  onUpdateWaxInventory: (items: string[]) => Promise<void> | void;
  onSignOutOrExit: () => void;
  onSignInFromDemo?: () => void;
}

export const TeamSettings: React.FC<TeamSettingsProps> = ({
  isOwnLocalData = false,
  backendMode,
  sheetsMeta,
  isRefreshingSheet,
  onRefreshFromSheet,
  onOpenSheetSwitcher,
  currentUid,
  teamProfile,
  members,
  athletes,
  testers,
  waxInventory,
  skis,
  sessions,
  onUpdateTeamName,
  onRegenerateInviteCode,
  onAddAthlete,
  onDeleteAthlete,
  onAddTester,
  onDeleteTester,
  onUpdateWaxInventory,
  onSignOutOrExit,
  onSignInFromDemo,
}) => {
  const { lang, tx } = useI18n();
  const [teamNameDraft, setTeamNameDraft] = useState(teamProfile?.name || '');
  const [copied, setCopied] = useState(false);
  const [copiedSheetUrl, setCopiedSheetUrl] = useState(false);
  const [newAthlete, setNewAthlete] = useState('');
  const [newTester, setNewTester] = useState('');
  const [newWax, setNewWax] = useState('');
  const [regenerating, setRegenerating] = useState(false);

  const isFirebaseMode = backendMode === 'firebase';
  const isSheetsMode = backendMode === 'sheets';
  const isOwner = Boolean(isFirebaseMode && currentUid && teamProfile?.ownerUid === currentUid);

  const handleCopyCode = () => {
    if (!teamProfile?.inviteCode) return;
    navigator.clipboard?.writeText(teamProfile.inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleCopySheetUrl = () => {
    if (!sheetsMeta?.url) return;
    navigator.clipboard?.writeText(buildInviteUrl(sheetsMeta.spreadsheetId));
    setCopiedSheetUrl(true);
    setTimeout(() => setCopiedSheetUrl(false), 1800);
  };

  const handleExportJson = () => {
    const payload: TeamBackupPayload = {
      version: 'godglid-2027-v1',
      exportedAt: new Date().toISOString(),
      team: teamProfile || {
        id: 'backup',
        name: 'Team',
        created_at: new Date().toISOString(),
      },
      athletes,
      testers,
      skis,
      sessions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `godglid_team_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            {tx('Lag og innstillinger', 'Team and settings')}
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] mt-0.5">
            {isSheetsMode
              ? tx('Alt lagres i ditt eget Google-ark.', 'Everything is saved in your own Google Sheet.')
              : isFirebaseMode
              ? tx('Laget synkroniseres. Du kan når som helst bytte til ditt eget Google-ark.', 'Your team is synced. You can switch to your own Google Sheet anytime.')
              : isOwnLocalData
              ? tx('Alt lagres på denne enheten. Koble til et Google-ark for å dele med laget og ha en kopi.', 'Everything is saved on this device. Connect a Google Sheet to share with your team and keep a copy.')
              : tx('Du ser på demoen. Logg inn med Google for å bruke ditt eget ark.', 'You are viewing the demo. Sign in with Google to use your own sheet.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {backendMode === 'demo' && onSignInFromDemo && (
            <button
              type="button"
              onClick={onSignInFromDemo}
              className="h-9 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet size={14} /> {tx('Koble til Google-ark', 'Connect Google Sheet')}
            </button>
          )}
          {backendMode !== 'demo' && (
            <button
              type="button"
              onClick={onOpenSheetSwitcher}
              className="h-9 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:border-[#0066FF]/50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Link2 size={14} /> {isSheetsMode ? tx('Bytt Google-ark', 'Switch Google Sheet') : tx('Koble til Google-ark', 'Connect Google Sheet')}
            </button>
          )}
          <button
            type="button"
            onClick={handleExportJson}
            className="h-9 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileJson size={14} /> {tx('Sikkerhetskopi', 'Backup')}
          </button>
          <button
            type="button"
            onClick={onSignOutOrExit}
            className="h-9 px-3.5 rounded-lg border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut size={14} /> {backendMode === 'demo'
              ? isOwnLocalData
                ? tx('Til startsiden', 'To the start page')
                : tx('Avslutt demo', 'Exit Demo') : tx('Logg ut', 'Sign Out')}
          </button>
        </div>
      </div>

      {/* Connected Google Sheet Backend Panel */}
      {isSheetsMode && sheetsMeta && (
        <Card
          title={tx('Google-arket ditt', 'Your Google Sheet')}
          subtitle={tx('Ski, tester, utøvere og smøreskrin lagres her', 'Skis, tests, athletes and wax box are saved here')}
        >
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#059669]/5 dark:bg-[#10B981]/10 border border-[#059669]/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 font-display font-bold text-base">
                  <FileSpreadsheet size={18} className="text-[#059669] dark:text-[#10B981] shrink-0" />
                  <span className="truncate">{sheetsMeta.title}</span>
                </div>
                <div className="text-xs font-mono text-[#475569] dark:text-[#94A3B8] truncate">
                  {tx('Ark-ID: ', 'Sheet ID: ')}{sheetsMeta.spreadsheetId}
                  {sheetsMeta.lastSyncedAt ? tx(` · Synkronisert ${sheetsMeta.lastSyncedAt}`, ` · Synced ${sheetsMeta.lastSyncedAt}`) : ''}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isRefreshingSheet}
                  onClick={onRefreshFromSheet}
                  className="h-9 px-3.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw size={14} className={isRefreshingSheet ? 'animate-spin' : ''} />
                  {tx('Hent siste', 'Get latest')}
                </button>
                <button
                  type="button"
                  onClick={handleCopySheetUrl}
                  className="h-9 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedSheetUrl ? (
                    <>
                      <Check size={14} className="text-[#059669]" /> {lang === 'no' ? 'Kopiert' : 'Copied'}
                    </>
                  ) : (
                    <>
                      <Copy size={14} /> {lang === 'no' ? 'Kopier invitasjon' : 'Copy invite link'}
                    </>
                  )}
                </button>
                <a
                  href={sheetsMeta.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:border-[#0066FF]/50 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  {tx('Åpne arket ', 'Open Sheet ')}<ExternalLink size={13} />
                </a>
              </div>
            </div>

            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              {lang === 'no'
                ? 'Del arket med e-postadressen til de andre i Google Regneark, og send dem invitasjonen. Alt som logges, synkroniseres av seg selv.'
                : 'Share the sheet with your teammates in Google Sheets, then send them the invite link. Everything you log syncs by itself.'}
            </p>
          </div>
        </Card>
      )}

      {/* Team Identity & Optional Firebase Invite Code */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={isFirebaseMode ? 'lg:col-span-7' : 'lg:col-span-12'}>
          <Card title={tx('Lagnavn', 'Team name')}>
            <div className="space-y-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={teamNameDraft}
                  onChange={(e) => setTeamNameDraft(e.target.value)}
                  placeholder={tx('Navn på laget ...', 'Team name...')}
                  className="flex-1 h-10 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-sm font-semibold"
                />
                <button
                  type="button"
                  onClick={() => teamNameDraft.trim() && onUpdateTeamName(teamNameDraft.trim())}
                  className="h-10 px-4 rounded-lg bg-[#0E1726] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17] text-xs font-bold cursor-pointer"
                >
                  {tx('Lagre navnet', 'Save Name')}
                </button>
              </div>

              {isFirebaseMode && (
                <div className="p-4 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-mono uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                      {tx('Invitasjonskode', 'Invite code')}
                    </div>
                    <div className="font-mono text-2xl font-extrabold tracking-[0.2em] text-[#0066FF] dark:text-[#00D2FF] mt-0.5">
                      {teamProfile?.inviteCode || '—'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="h-9 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check size={14} className="text-[#059669]" /> {tx('Kopiert', 'Copied')}
                        </>
                      ) : (
                        <>
                          <Copy size={14} /> {tx('Kopier koden', 'Copy Code')}
                        </>
                      )}
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        disabled={regenerating}
                        onClick={async () => {
                          setRegenerating(true);
                          try {
                            await onRegenerateInviteCode();
                          } finally {
                            setRegenerating(false);
                          }
                        }}
                        className="h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw size={14} className={regenerating ? 'animate-spin' : ''} /> {tx('Lag ny kode', 'New code')}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>

        {isFirebaseMode && (
          <div className="lg:col-span-5">
            <Card
              title={tx('Med på laget', 'Team members')}
              subtitle={tx(`${members.length} kontoer`, `${members.length} accounts`)}
            >
              <div className="space-y-2">
                {members.map((m) => (
                  <div
                    key={m.uid}
                    className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs"
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      <Users size={14} className="text-[#0066FF] dark:text-[#00D2FF]" />
                      {m.displayName}
                    </div>
                    <span className="font-mono uppercase text-[10px] text-[#475569] dark:text-[#94A3B8] inline-flex items-center gap-1">
                      {m.role === 'owner' && <Shield size={11} className="text-[#059669]" />}
                      {m.role}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Athletes, Testers, Wax Inventory */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Athletes */}
        <Card title={tx('Utøvere', 'Athletes')} subtitle={tx('De som eier skiene', 'The people who own the skis')}>
          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={newAthlete}
                onChange={(e) => setNewAthlete(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newAthlete.trim()) {
                    e.preventDefault();
                    const trimmed = newAthlete.trim();
                    onAddAthlete({
                      id: `ath_${Date.now()}`,
                      name: trimmed,
                      avatar_initials: trimmed.slice(0, 2).toUpperCase(),
                      team: teamProfile?.id || 'team',
                    });
                    setNewAthlete('');
                  }
                }}
                placeholder={tx('Legg til utøver ...', 'Add athlete...')}
                className="flex-1 h-9 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  const trimmed = newAthlete.trim();
                  if (!trimmed) return;
                  onAddAthlete({
                    id: `ath_${Date.now()}`,
                    name: trimmed,
                    avatar_initials: trimmed.slice(0, 2).toUpperCase(),
                    team: teamProfile?.id || 'team',
                  });
                  setNewAthlete('');
                }}
                className="h-9 px-3 rounded-lg bg-[#0066FF] text-white text-xs font-bold cursor-pointer"
              >
                <Plus size={14} />
              </button>
            </div>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {athletes.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] text-xs"
                >
                  <span className="font-semibold">{a.name}</span>
                  {athletes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteAthlete(a.id)}
                      className="text-[#94A3B8] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Testers */}
        <Card title={tx('Testere', 'Testers')} subtitle={tx('Navn du kan velge når du tester', 'Names to choose when testing')}>
          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={newTester}
                onChange={(e) => setNewTester(e.target.value)}
                placeholder={tx('Legg til tester ...', 'Add tester...')}
                className="flex-1 h-9 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  const trimmed = newTester.trim();
                  if (!trimmed) return;
                  onAddTester({
                    id: `tester_${Date.now()}`,
                    name: trimmed,
                    initials: trimmed.slice(0, 2).toUpperCase(),
                  });
                  setNewTester('');
                }}
                className="h-9 px-3 rounded-lg bg-[#0066FF] text-white text-xs font-bold cursor-pointer"
              >
                <Plus size={14} />
              </button>
            </div>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {testers.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] text-xs"
                >
                  <span className="font-semibold">{t.name}</span>
                  <button
                    type="button"
                    onClick={() => onDeleteTester(t.id)}
                    className="text-[#94A3B8] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Wax Box Inventory */}
        <Card title={tx('Smøreskrin', 'Wax box')} subtitle={tx('Produkter du raskt kan velge i tester', 'Products to pick quickly in tests')}>
          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={newWax}
                onChange={(e) => setNewWax(e.target.value)}
                placeholder={tx('f.eks. Glider middels', 'e.g. Medium glide wax')}
                className="flex-1 h-9 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  const trimmed = newWax.trim();
                  if (!trimmed || waxInventory.includes(trimmed)) return;
                  onUpdateWaxInventory([trimmed, ...waxInventory]);
                  setNewWax('');
                }}
                className="h-9 px-3 rounded-lg bg-[#0066FF] text-white text-xs font-bold cursor-pointer"
              >
                <Plus size={14} />
              </button>
            </div>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {waxInventory.map((w) => (
                <div
                  key={w}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] text-xs"
                >
                  <span className="truncate">{w}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateWaxInventory(waxInventory.filter((item) => item !== w))
                    }
                    className="text-[#94A3B8] hover:text-red-500 shrink-0 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Open Source (MIT), Multi-AI & Pure SPA Architecture Hub */}
      <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#1E293B]">
        <OpenSourceHub />
      </div>
    </div>
  );
};

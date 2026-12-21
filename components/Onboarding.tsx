import React, { useState } from 'react';
import {
  ArrowRight,
  Plus,
  Trash2,
  Users,
  KeyRound,
  Sparkles,
  LogOut,
  Loader2,
  Database,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { Athlete, TeamProfile } from '../types';
import { Logo } from './Logo';
import { createTeamWorkspace, joinTeamByInviteCode } from '../src/lib/firestoreService';
import { INITIAL_SKIS, INITIAL_SESSIONS, INITIAL_TESTERS } from '../db';
import { useI18n } from '../src/lib/i18n';

interface OnboardingProps {
  user: User;
  onComplete: (teamId: string) => void;
  onSignOut: () => void;
  onSwitchToDemo: () => void;
}

export const Onboarding: React.FC<OnboardingProps> = ({
  user,
  onComplete,
  onSignOut,
  onSwitchToDemo,
}) => {
  const { tx } = useI18n();
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [teamName, setTeamName] = useState('');
  const [season, setSeason] = useState('2026/2027');
  const [loadSample, setLoadSample] = useState(true);
  const [athleteInput, setAthleteInput] = useState('');
  const [athletes, setAthletes] = useState<Athlete[]>([
    { id: 'ath_demo', name: 'Demo Skier', avatar_initials: 'DS', team: 'Demo Team' },
  ]);

  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddAthlete = () => {
    const trimmed = athleteInput.trim();
    if (!trimmed) return;
    const initials = trimmed
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
    const id = `ath_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setAthletes((prev) => [
      ...prev,
      { id, name: trimmed, avatar_initials: initials || 'AT', team: teamName || 'Team' },
    ]);
    setAthleteInput('');
  };

  const handleRemoveAthlete = (id: string) => {
    setAthletes((prev) => prev.filter((a) => a.id !== id));
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) {
      setError(tx('Skriv inn navnet på laget eller klubben.', 'Please enter a team or club name.'));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const roster =
        athletes.length > 0
          ? athletes.map((a) => ({ ...a, team: teamName.trim() }))
          : [
              {
                id: 'ath_demo',
                name: user.displayName?.split(' ')[0] || 'Athlete 1',
                avatar_initials: (user.displayName || 'A1').slice(0, 2).toUpperCase(),
                team: teamName.trim(),
              },
            ];

      const primaryOwnerId = roster[0].id;
      const seedSkis = loadSample
        ? INITIAL_SKIS.map((s) => ({ ...s, owner_id: primaryOwnerId }))
        : [];
      const seedSessions = loadSample ? INITIAL_SESSIONS : [];

      const { teamId } = await createTeamWorkspace({
        user,
        teamName: teamName.trim(),
        athletes: roster,
        testers: INITIAL_TESTERS,
        skis: seedSkis,
        sessions: seedSessions,
      });

      onComplete(teamId);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || tx('Klarte ikke å opprette laget. Prøv igjen.', 'Could not create the team. Try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inviteCode.trim().toUpperCase();
    if (cleaned.length < 6) {
      setError(tx('Skriv inn invitasjonskoden på seks tegn.', 'Enter the 6-character invite code.'));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const { teamId } = await joinTeamByInviteCode(user, cleaned);
      onComplete(teamId);
    } catch (err: any) {
      setError(err?.message || tx('Fant ikke koden. Sjekk den og prøv igjen.', 'Invite code not found. Double-check the code and try again.'));
    } finally {
      setSubmitting(false);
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
                {tx('Sett opp laget', 'Set up your team')}
              </h1>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {tx('Logget inn som ', 'Signed in as ')}{user.email || user.displayName} {tx('· Gratis', '· Free')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] hover:text-red-600 dark:hover:text-red-400 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut size={14} /> {tx('Logg ut', 'Sign Out')}
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-6 pt-5">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]">
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setError(null);
              }}
              className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                mode === 'create'
                  ? 'bg-white dark:bg-[#0B0F17] text-[#0066FF] dark:text-[#00D2FF] border border-[#E2E8F0] dark:border-[#1E293B]'
                  : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0E1726] dark:hover:text-[#F1F5F9]'
              }`}
            >
              <Users size={15} /> {tx('Nytt lag', 'New team')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('join');
                setError(null);
              }}
              className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                mode === 'join'
                  ? 'bg-white dark:bg-[#0B0F17] text-[#0066FF] dark:text-[#00D2FF] border border-[#E2E8F0] dark:border-[#1E293B]'
                  : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0E1726] dark:hover:text-[#F1F5F9]'
              }`}
            >
              <KeyRound size={15} /> {tx('Bli med via kode', 'Join with a code')}
            </button>
          </div>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-medium">
              {error}
            </div>
          )}

          {mode === 'create' ? (
            <form onSubmit={handleCreateTeam} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1.5">
                    {tx('Navn på lag eller klubb', 'Team or club name')}
                  </label>
                  <input
                    type="text"
                    required
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder={tx('f.eks. Lillehammer SK', 'e.g. Lillehammer SK Elite')}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-sm font-medium focus:outline-none focus:border-[#0066FF] dark:focus:border-[#00D2FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1.5">
                    {tx('Sesong', 'Season')}
                  </label>
                  <input
                    type="text"
                    value={season}
                    onChange={(e) => setSeason(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-sm font-mono font-medium focus:outline-none focus:border-[#0066FF] dark:focus:border-[#00D2FF]"
                  />
                </div>
              </div>

              {/* Initial Athletes */}
              <div>
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1.5">
                  {tx('Utøvere', 'Athletes')}
                </label>
                <div className="flex gap-2 mb-3">
                  <input
                    type="text"
                    value={athleteInput}
                    onChange={(e) => setAthleteInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddAthlete();
                      }
                    }}
                    placeholder={tx('Navn på utøver ...', 'Add athlete name...')}
                    className="flex-1 h-10 px-3.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-sm focus:outline-none focus:border-[#0066FF] dark:focus:border-[#00D2FF]"
                  />
                  <button
                    type="button"
                    onClick={handleAddAthlete}
                    className="h-10 px-3.5 rounded-lg bg-[#0E1726] dark:bg-[#1E293B] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                  >
                    <Plus size={15} /> {tx('Legg til', 'Add')}
                  </button>
                </div>

                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {athletes.map((ath) => (
                    <div
                      key={ath.id}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-md bg-[#0066FF]/10 dark:bg-[#00D2FF]/15 text-[#0066FF] dark:text-[#00D2FF] font-mono text-xs font-bold flex items-center justify-center">
                          {ath.avatar_initials}
                        </span>
                        <span className="text-sm font-semibold">{ath.name}</span>
                      </div>
                      {athletes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveAthlete(ath.id)}
                          className="text-[#94A3B8] hover:text-red-500 p-1 cursor-pointer"
                          aria-label={tx(`Fjern ${ath.name}`, `Remove ${ath.name}`)}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Sample data toggle */}
              <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={loadSample}
                  onChange={(e) => setLoadSample(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#0066FF]"
                />
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold flex items-center gap-1.5">
                    <Database size={14} className="text-[#0066FF] dark:text-[#00D2FF]" />
                    {tx('Start med eksempeldata', 'Start with sample data')}
                  </div>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                    {tx('Du får ', 'Includes ')}{INITIAL_SKIS.length} {tx('skipar og ', 'test skis and ')}{INITIAL_SESSIONS.length} {tx('oppdiktede tester å prøve appen med. Fjern haken for å starte tomt.', 'made-up tests so you can explore the app. Uncheck to start blank.')}
                  </p>
                </div>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> {tx('Oppretter laget ...', 'Creating the team ...')}
                  </>
                ) : (
                  <>
                    {tx('Opprett laget ', 'Create team ')}<ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleJoinTeam} className="space-y-5">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  {tx('Invitasjonskode på seks tegn', '6-character invite code')}
                </label>
                <input
                  type="text"
                  required
                  maxLength={10}
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder={tx('f.eks. K7M4XP', 'e.g. K7M4XP')}
                  className="w-full h-12 px-4 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-center font-mono text-xl font-bold tracking-[0.25em] uppercase focus:outline-none focus:border-[#0066FF] dark:focus:border-[#00D2FF]"
                />
                <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                  {tx('Koden står under Innstillinger hos en som allerede er med på laget.', 'The code is under Settings for anyone already on the team.')}
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> {tx('Kobler til laget ...', 'Connecting to Team...')}
                  </>
                ) : (
                  <>
                    {tx('Bli med på laget ', 'Join the team ')}<ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>
          )}

          <div className="mt-5 pt-4 border-t border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between text-xs text-[#475569] dark:text-[#94A3B8]">
            <span>{tx('Vil du prøve først?', 'Want to try it first?')}</span>
            <button
              type="button"
              onClick={onSwitchToDemo}
              className="font-semibold text-[#0066FF] dark:text-[#00D2FF] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Sparkles size={13} /> {tx('Åpne demoen', 'Open the demo')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

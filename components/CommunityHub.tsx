import React, { useMemo, useState } from 'react';
import {
  Globe,
  Lock,
  Unlock,
  Share2,
  RefreshCw,
  Search,
  Trophy,
  Layers,
  Trash2,
  ArrowUpRight,
  ShieldCheck,
  Thermometer,
  ChevronDown,
  ChevronUp,
  EyeOff,
} from 'lucide-react';
import {
  CommunityContributor,
  CommunityTeaser,
  CommunityTest,
} from '../types';
import {
  computeCommunityLeaderboards,
  DEMO_COMMUNITY_TEASERS,
} from '../src/lib/communityService';
import { useI18n } from '../src/lib/i18n';
import { Card } from './Card';

interface CommunityHubProps {
  isDemoMode: boolean;
  currentUid: string | null;
  contributor: CommunityContributor | null;
  teasers: CommunityTeaser[];
  tests: CommunityTest[];
  loading: boolean;
  error: string | null;
  userSessionCount: number;
  onRefresh: () => void;
  onOpenPublishModal: () => void;
  onDeleteOwnTest: (testId: string) => Promise<void> | void;
  onGoToLogger: () => void;
  onSignInGoogle?: () => void;
  onApplyToRaceLab?: (conditions: {
    location: string;
    airTemp: number | null;
    snowTemp: number | null;
    humidity: number | null;
  }) => void;
}

export const CommunityHub: React.FC<CommunityHubProps> = ({
  isDemoMode,
  currentUid,
  contributor,
  teasers,
  tests,
  loading,
  error,
  userSessionCount,
  onRefresh,
  onOpenPublishModal,
  onDeleteOwnTest,
  onGoToLogger,
  onSignInGoogle,
  onApplyToRaceLab,
}) => {
  const { lang, tx, term } = useI18n();
  const [viewMode, setViewMode] = useState<'leaderboards' | 'feed'>('leaderboards');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'Product' | 'Fleet'>('ALL');
  const [techFilter, setTechFilter] = useState<'ALL' | 'Skate' | 'Classic'>('ALL');
  const [tempBucket, setTempBucket] = useState<'ALL' | 'COLD' | 'MID' | 'WARM'>('ALL');
  const [onlyMine, setOnlyMine] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isUnlocked = Boolean(!isDemoMode && currentUid && contributor && contributor.contributionCount >= 1);
  const displayTeasers = isDemoMode ? DEMO_COMMUNITY_TEASERS : teasers;

  const filteredTests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tests.filter((t) => {
      if (typeFilter !== 'ALL' && t.sessionType !== typeFilter) return false;
      if (techFilter !== 'ALL' && t.technique !== techFilter) return false;
      if (onlyMine && t.contributorUid !== currentUid) return false;
      if (tempBucket !== 'ALL' && typeof t.airTemp === 'number') {
        if (tempBucket === 'COLD' && t.airTemp > -8) return false;
        if (tempBucket === 'MID' && (t.airTemp <= -8 || t.airTemp > -1)) return false;
        if (tempBucket === 'WARM' && t.airTemp <= -1) return false;
      }
      if (!q) return true;
      return (
        t.location.toLowerCase().includes(q) ||
        t.region.toLowerCase().includes(q) ||
        t.winningLabel.toLowerCase().includes(q) ||
        (t.winningGrind || '').toLowerCase().includes(q) ||
        t.entries.some((e) => e.label.toLowerCase().includes(q))
      );
    });
  }, [tests, search, typeFilter, techFilter, tempBucket, onlyMine, currentUid]);

  const leaderboards = useMemo(
    () => computeCommunityLeaderboards(filteredTests),
    [filteredTests]
  );

  const uniqueVenueCount = useMemo(() => {
    const set = new Set((isUnlocked ? tests : displayTeasers).map((t) => t.location));
    return set.size;
  }, [isUnlocked, tests, displayTeasers]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#0066FF] dark:text-[#00D2FF] font-semibold">
            {lang === 'no'
              ? 'Gi-for-å-få fellesskap · Anonymisert telemetri · Kun Google-konto'
              : 'Give-to-Get Network · Anonymized Telemetry · Google Account Only'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
            {lang === 'no' ? 'Åpent Glidnettverk' : 'Open Glide Network'}
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] mt-0.5 max-w-2xl">
            {lang === 'no'
              ? 'Se hvilke fluorfrie vokser, toppinger og steinsliper som vinner på arenaer over hele landet—uten å avsløre utøvere eller private skipar.'
              : 'Inspect which fluor-free waxes, toppings, and stone grinds win across venues—without ever exposing athletes or private ski IDs.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isDemoMode && (
            <button
              type="button"
              disabled={loading}
              onClick={onRefresh}
              className="h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              {lang === 'no' ? 'Oppdater' : 'Refresh'}
            </button>
          )}
          <button
            type="button"
            onClick={isDemoMode ? onSignInGoogle : onOpenPublishModal}
            className="h-9 px-4 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Share2 size={14} />
            {isDemoMode
              ? lang === 'no'
                ? 'Logg inn med Google'
                : 'Sign In with Google'
              : lang === 'no'
              ? 'Del anonymisert test'
              : 'Share Anonymized Test'}
          </button>
        </div>
      </div>

      {/* Status Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B]">
          <div className="text-xs text-[#475569] dark:text-[#94A3B8]">
            {lang === 'no' ? 'Tilgangsstatus' : 'Access Status'}
          </div>
          <div className="mt-1 flex items-center gap-1.5 font-display text-base font-extrabold">
            {isUnlocked ? (
              <>
                <Unlock size={15} className="text-[#059669] dark:text-[#10B981]" />
                <span className="text-[#059669] dark:text-[#10B981]">
                  {lang === 'no' ? 'Full tilgang' : 'Unlocked'}
                </span>
              </>
            ) : (
              <>
                <Lock size={15} className="text-[#D97706] dark:text-[#F59E0B]" />
                <span className="text-[#D97706] dark:text-[#F59E0B]">
                  {lang === 'no' ? 'Låst (Del 1 test)' : 'Locked (Share 1)'}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B]">
          <div className="text-xs text-[#475569] dark:text-[#94A3B8]">
            {lang === 'no' ? 'Delte økter i nettverket' : 'Network Test Sessions'}
          </div>
          <div className="mt-1 font-mono text-xl font-extrabold tabular-nums">
            {isUnlocked ? tests.length : displayTeasers.length}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B]">
          <div className="text-xs text-[#475569] dark:text-[#94A3B8]">
            {lang === 'no' ? 'Aktive arenaer' : 'Active Venues'}
          </div>
          <div className="mt-1 font-mono text-xl font-extrabold tabular-nums">
            {uniqueVenueCount}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B]">
          <div className="text-xs text-[#475569] dark:text-[#94A3B8]">
            {lang === 'no' ? 'Dine delte bidrag' : 'Your Contributions'}
          </div>
          <div className="mt-1 font-mono text-xl font-extrabold tabular-nums">
            {contributor?.contributionCount || 0}
          </div>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* LOCKED GIVE-TO-GET STATE */}
      {!isUnlocked ? (
        <div className="space-y-6">
          <div className="rounded-2xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] p-6 sm:p-8 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-[#D97706] dark:text-[#F59E0B]">
                  <Lock size={14} />
                  {lang === 'no'
                    ? 'GI-FOR-Å-FÅ SIKKERHETSPORT (HÅNDHEVET I DATABASEN)'
                    : 'GIVE-TO-GET GATE (DATABASE ENFORCED)'}
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight">
                  {lang === 'no'
                    ? 'Del én anonymisert testøkt for å låse opp vinnervoks, slipkoder og cm-marginer fra hele nettverket.'
                    : 'Share one anonymized test session to unlock winning waxes, stone grinds, and cm deltas across the network.'}
                </h2>
                <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                  {lang === 'no'
                    ? 'Alle som bidrar med minst én reell økt får full tilgang. Dine utøvernavn, private ski-numre og interne notater forblir 100 % privat i ditt eget Google-ark.'
                    : 'Everyone who contributes at least one real test gets full access. Athlete names, private ski numbers, and internal notes stay 100% private in your own Google Sheet.'}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {isDemoMode ? (
                    <button
                      type="button"
                      onClick={onSignInGoogle}
                      className="h-11 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Globe size={16} />
                      {lang === 'no'
                        ? 'Logg inn med Google for å bli med'
                        : 'Sign In with Google to Join'}
                    </button>
                  ) : userSessionCount > 0 ? (
                    <button
                      type="button"
                      onClick={onOpenPublishModal}
                      className="h-11 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Share2 size={16} />
                      {lang === 'no'
                        ? 'Del 1 eksisterende økt & lås opp alt'
                        : 'Share 1 Existing Session & Unlock All'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onGoToLogger}
                      className="h-11 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                    >
                      {lang === 'no'
                        ? 'Logg din første testøkt nå'
                        : 'Log Your First Test Session'}
                    </button>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5 p-4 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] space-y-2.5 text-xs">
                <div className="font-display font-bold text-sm flex items-center gap-2">
                  <ShieldCheck size={16} className="text-[#059669] dark:text-[#10B981]" />
                  {lang === 'no' ? 'Slik beskyttes laget ditt' : 'How Your Team Stays Protected'}
                </div>
                <p className="text-[#475569] dark:text-[#94A3B8]">
                  {lang === 'no'
                    ? '• Privat skipark lagres kun i ditt eget Google-ark.'
                    : '• Private ski park lives strictly in your own Google Sheet.'}
                </p>
                <p className="text-[#475569] dark:text-[#94A3B8]">
                  {lang === 'no'
                    ? '• Anonymiseringsmotoren fjerner ski-ID, utøver og e-post.'
                    : '• Anonymizer strips ski IDs, athlete names, and emails.'}
                </p>
                <p className="text-[#475569] dark:text-[#94A3B8]">
                  {lang === 'no'
                    ? '• Du kan slette dine egne delte tester når som helst.'
                    : '• Delete your own shared community entries anytime.'}
                </p>
              </div>
            </div>
          </div>

          {/* Live Locked Teaser Table */}
          <Card
            title={
              lang === 'no'
                ? 'Siste aktivitet i nettverket (Forhåndsvisning)'
                : 'Recent Network Activity (Locked Preview)'
            }
            subtitle={
              isDemoMode
                ? lang === 'no'
                  ? 'Eksempel på live stadion-aktivitet — logg inn med Google for ekte fellesskapsdata'
                  : 'Sample stadium activity — sign in with Google for live community telemetry'
                : lang === 'no'
                ? 'Vinnervoks, slipkoder og cm-marginer låses opp når du deler 1 anonymisert økt'
                : 'Winning wax, grind codes, and cm deltas unlock once you share 1 anonymized test'
            }
            noPadding
          >
            {loading ? (
              <div className="p-8 space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-11 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] animate-pulse"
                  />
                ))}
              </div>
            ) : displayTeasers.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-bold">
                  {lang === 'no'
                    ? 'Bli den første bidragsyteren denne sesongen'
                    : 'Be the first contributor this season'}
                </p>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                  {lang === 'no'
                    ? 'Del din første anonymiserte økt for å starte nettverket for andre klubber og smørere.'
                    : 'Share your first anonymized test session to kickstart the open network for other teams.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[660px]">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F7F9FC] dark:bg-[#161F30] text-[11px] font-mono text-[#475569] dark:text-[#94A3B8]">
                      <th className="py-3 px-4">{lang === 'no' ? 'Dato' : 'Date'}</th>
                      <th className="py-3 px-4">{lang === 'no' ? 'Arena & Type' : 'Venue & Type'}</th>
                      <th className="py-3 px-4">{lang === 'no' ? 'Føre' : 'Conditions'}</th>
                      <th className="py-3 px-4">{lang === 'no' ? 'Antall' : 'Entries'}</th>
                      <th className="py-3 px-4 text-right">
                        {lang === 'no' ? 'Vinner & Margin' : 'Winner & Delta'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] text-xs">
                    {displayTeasers.map((teaser) => (
                      <tr key={teaser.id}>
                        <td className="py-3 px-4 font-mono tabular-nums">{teaser.date}</td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#0E1726] dark:text-[#F1F5F9]">
                            {teaser.location}
                          </div>
                          <div className="font-mono text-[11px] text-[#475569] dark:text-[#94A3B8]">
                            {teaser.sessionType === 'Product'
                              ? teaser.productCategory || 'Product'
                              : tx('Ski og slip', 'Skis and grind')}{' '}
                            · {term(teaser.technique)} · {teaser.contributorAlias}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-[#475569] dark:text-[#94A3B8]">
                          {teaser.airTemp !== null ? `${teaser.airTemp}°C` : '—'} ·{' '}
                          {teaser.humidity !== null ? `${teaser.humidity}%` : '—'} · {teaser.snowType}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums">{teaser.entryCount}</td>
                        <td className="py-3 px-4 text-right font-mono text-[#D97706] dark:text-[#F59E0B]">
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <EyeOff size={12} />
                            {lang === 'no' ? 'Låst (Del 1 test)' : 'Locked (Share 1)'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : (
        /* UNLOCKED FULL COMMUNITY INSIGHTS */
        <div className="space-y-6">
          {/* Controls & Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <div className="relative flex-1 max-w-xs">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    lang === 'no'
                      ? 'Søk arena, voks, slip...'
                      : 'Search venue, wax, grind...'
                  }
                  className="w-full h-9 pl-8 pr-3 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-xs"
                />
              </div>

              <div className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-0.5 text-xs">
                {(['ALL', 'Product', 'Fleet'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                      typeFilter === t
                        ? 'bg-[#0E1726] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17]'
                        : 'text-[#475569] dark:text-[#94A3B8]'
                    }`}
                  >
                    {t === 'ALL'
                      ? lang === 'no'
                        ? 'Alle'
                        : 'All'
                      : t === 'Product'
                      ? lang === 'no'
                        ? 'Voks / Produkt'
                        : 'Wax / Product'
                      : lang === 'no'
                      ? 'Slip / Hardware'
                      : 'Grind / Fleet'}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-0.5 text-xs">
                {(['ALL', 'COLD', 'MID', 'WARM'] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setTempBucket(b)}
                    className={`px-2.5 py-1 rounded-md font-mono font-semibold cursor-pointer ${
                      tempBucket === b
                        ? 'bg-[#0066FF] text-white'
                        : 'text-[#475569] dark:text-[#94A3B8]'
                    }`}
                  >
                    {b === 'ALL'
                      ? '°C'
                      : b === 'COLD'
                      ? '≤ -8°'
                      : b === 'MID'
                      ? '-8..-1°'
                      : '> -1°'}
                  </button>
                ))}
              </div>

              <select
                value={techFilter}
                onChange={(e) => setTechFilter(e.target.value as any)}
                className="h-9 px-2.5 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-semibold"
              >
                <option value="ALL">{lang === 'no' ? 'Alle teknikker' : 'All Techniques'}</option>
                <option value="Skate">{tx('Skøyting', 'Skate')}</option>
                <option value="Classic">{tx('Klassisk', 'Classic')}</option>
              </select>

              <button
                type="button"
                onClick={() => setOnlyMine((v) => !v)}
                className={`h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                  onlyMine
                    ? 'bg-[#059669]/10 border-[#059669] text-[#059669] dark:text-[#10B981]'
                    : 'bg-white dark:bg-[#111827] border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                {lang === 'no' ? 'Kun mine delinger' : 'My Shared Tests'}
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('leaderboards')}
                className={`px-3 py-1.5 rounded-md font-bold cursor-pointer ${
                  viewMode === 'leaderboards'
                    ? 'bg-[#0066FF] text-white'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                {lang === 'no' ? 'Topplister' : 'Leaderboards'}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('feed')}
                className={`px-3 py-1.5 rounded-md font-bold cursor-pointer ${
                  viewMode === 'feed'
                    ? 'bg-[#0066FF] text-white'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                {lang === 'no' ? `Testfeed (${filteredTests.length})` : `Test Feed (${filteredTests.length})`}
              </button>
            </div>
          </div>

          {viewMode === 'leaderboards' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Top Fluor-Free Waxes & Products */}
              <Card
                title={
                  lang === 'no'
                    ? 'Vinnende vokser & produkter'
                    : 'Winning Fluor-Free Waxes & Products'
                }
                subtitle={
                  lang === 'no'
                    ? 'Rangert på seire og gjennomsnittlig cm-margin i valgt filter'
                    : 'Ranked by wins and average cm delta in active filter'
                }
                noPadding
              >
                {leaderboards.topProducts.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#475569] dark:text-[#94A3B8]">
                    {lang === 'no'
                      ? 'Ingen produkttester matcher filteret ennå.'
                      : 'No community product tests match this filter yet.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F7F9FC] dark:bg-[#161F30] font-mono text-[11px] text-[#475569] dark:text-[#94A3B8]">
                          <th className="py-2.5 px-4">{lang === 'no' ? 'Produkt' : 'Product'}</th>
                          <th className="py-2.5 px-3 text-right">{lang === 'no' ? 'Seire' : 'Wins'}</th>
                          <th className="py-2.5 px-3 text-right">{lang === 'no' ? 'Snitt cm' : 'Avg cm'}</th>
                          <th className="py-2.5 px-4 text-right">{lang === 'no' ? 'Snitt °C' : 'Avg °C'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                        {leaderboards.topProducts.map((row, idx) => (
                          <tr key={row.label}>
                            <td className="py-3 px-4">
                              <div className="font-bold flex items-center gap-1.5">
                                {idx === 0 && (
                                  <Trophy size={13} className="text-[#D97706] shrink-0" />
                                )}
                                <span>{row.label}</span>
                              </div>
                              <div className="font-mono text-[11px] text-[#475569] dark:text-[#94A3B8]">
                                {row.appearances} {lang === 'no' ? 'tester' : 'tests'} ·{' '}
                                {row.venues.join(', ')}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                              {row.wins} ({row.winRate}%)
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums">
                              +{row.avgDiffCm}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-[#475569] dark:text-[#94A3B8]">
                              {row.avgTemp !== null ? `${row.avgTemp}°C` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              {/* Top Stone Grinds & Constructions */}
              <Card
                title={
                  lang === 'no'
                    ? 'Vinnende steinsliper & konstruksjoner'
                    : 'Winning Stone Grinds & Constructions'
                }
                subtitle={
                  lang === 'no'
                    ? 'Anonymiserte glid- og festetester aggregert på slip og konstruksjon'
                    : 'Anonymized fleet tests aggregated by stone grind and ski construction'
                }
                noPadding
              >
                {leaderboards.topGrinds.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#475569] dark:text-[#94A3B8]">
                    {lang === 'no'
                      ? 'Ingen sliptester matcher filteret ennå.'
                      : 'No community grind tests match this filter yet.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F7F9FC] dark:bg-[#161F30] font-mono text-[11px] text-[#475569] dark:text-[#94A3B8]">
                          <th className="py-2.5 px-4">{lang === 'no' ? 'Slip / Spec' : 'Grind / Spec'}</th>
                          <th className="py-2.5 px-3 text-right">{lang === 'no' ? 'Seire' : 'Wins'}</th>
                          <th className="py-2.5 px-3 text-right">{lang === 'no' ? 'Snitt cm' : 'Avg cm'}</th>
                          <th className="py-2.5 px-4 text-right">{lang === 'no' ? 'Snitt °C' : 'Avg °C'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                        {leaderboards.topGrinds.map((row, idx) => (
                          <tr key={row.label}>
                            <td className="py-3 px-4">
                              <div className="font-bold flex items-center gap-1.5">
                                {idx === 0 && (
                                  <Layers size={13} className="text-[#0066FF] dark:text-[#00D2FF] shrink-0" />
                                )}
                                <span>{row.label}</span>
                              </div>
                              <div className="font-mono text-[11px] text-[#475569] dark:text-[#94A3B8]">
                                {row.appearances} {lang === 'no' ? 'tester' : 'tests'} ·{' '}
                                {row.venues.join(', ')}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                              {row.wins} ({row.winRate}%)
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums">
                              +{row.avgDiffCm}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-[#475569] dark:text-[#94A3B8]">
                              {row.avgTemp !== null ? `${row.avgTemp}°C` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          ) : (
            /* ANONYMIZED TEST FEED */
            <div className="space-y-3">
              {filteredTests.length === 0 ? (
                <Card>
                  <div className="py-10 text-center text-sm text-[#475569] dark:text-[#94A3B8]">
                    {lang === 'no'
                      ? 'Ingen delte tester matcher gjeldende filtre.'
                      : 'No shared community tests match your active filters.'}
                  </div>
                </Card>
              ) : (
                filteredTests.map((t) => {
                  const isOpen = expandedId === t.id;
                  const isMine = currentUid && t.contributorUid === currentUid;
                  return (
                    <div
                      key={t.id}
                      className="rounded-xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] overflow-hidden"
                    >
                      <div
                        onClick={() => setExpandedId(isOpen ? null : t.id)}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-[#F7F9FC]/70 dark:hover:bg-[#161F30]/60 transition-colors"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-bold">
                            <span>{t.location}</span>
                            <span className="text-[#94A3B8]">·</span>
                            <span className="font-mono text-xs text-[#059669] dark:text-[#10B981]">
                              #1 {t.winningLabel}
                            </span>
                          </div>
                          <div className="text-xs font-mono text-[#475569] dark:text-[#94A3B8] tabular-nums">
                            {t.date} · {t.sessionType === 'Product' ? t.productCategory || 'Product' : 'Grind/Fleet'} ·{' '}
                            {term(t.technique)} ·{' '}
                            {t.airTemp !== null ? `${t.airTemp}°C` : '—'} /{' '}
                            {t.snowTemp !== null ? `${t.snowTemp}°C` : '—'} ·{' '}
                            {t.humidity !== null ? `${t.humidity}%` : '—'} · {t.snowType}
                            {t.isBlindTest ? tx(' · blindtest', ' · blind test') : ''}
                          </div>
                          <div className="text-[11px] text-[#94A3B8]">
                            {t.contributorAlias} · {t.region}
                          </div>
                        </div>

                        <div
                          className="flex items-center gap-2 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {onApplyToRaceLab && (
                            <button
                              type="button"
                              onClick={() =>
                                onApplyToRaceLab({
                                  location: t.location,
                                  airTemp: t.airTemp,
                                  snowTemp: t.snowTemp,
                                  humidity: t.humidity,
                                })
                              }
                              className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0066FF]/50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                              title={lang === 'no' ? 'Åpne føre i 2027 Rennlab' : 'Open conditions in 2027 Race Lab'}
                            >
                              <Thermometer size={12} />
                              {tx('Rennlab', 'Race Lab')}
                              <ArrowUpRight size={12} />
                            </button>
                          )}
                          {isMine && (
                            <button
                              type="button"
                              disabled={deletingId === t.id}
                              onClick={async () => {
                                setDeletingId(t.id);
                                try {
                                  await onDeleteOwnTest(t.id);
                                } finally {
                                  setDeletingId(null);
                                }
                              }}
                              className="h-8 w-8 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-[#94A3B8] hover:text-red-500 flex items-center justify-center cursor-pointer"
                              aria-label={tx('Slett den delte testen min', 'Delete my shared test')}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setExpandedId(isOpen ? null : t.id)}
                            className="h-8 w-8 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8] flex items-center justify-center cursor-pointer"
                            aria-label={tx('Vis eller skjul detaljer', 'Toggle details')}
                          >
                            {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="px-4 pb-4 pt-2 border-t border-[#E2E8F0] dark:border-[#1E293B] bg-[#F7F9FC]/60 dark:bg-[#161F30]/40">
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 font-mono text-xs">
                            {t.entries.map((e, idx) => (
                              <div
                                key={`${t.id}_${idx}`}
                                className="px-3 py-2 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-2"
                              >
                                <span className="truncate">
                                  <strong className="tabular-nums">#{e.rank}</strong> · {e.label}
                                </span>
                                <span
                                  className={`tabular-nums shrink-0 font-bold ${
                                    e.diffCm === 0
                                      ? 'text-[#059669] dark:text-[#10B981]'
                                      : 'text-[#475569] dark:text-[#94A3B8]'
                                  }`}
                                >
                                  {e.diffCm === 0 ? 'WIN' : `+${e.diffCm}cm`}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

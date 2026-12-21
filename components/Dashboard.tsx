import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  ScatterChart,
  Scatter,
  ZAxis,
} from 'recharts';
import {
  ArrowUpDown,
  ChevronRight,
  Target,
  ThermometerSnowflake,
  Trophy,
  Search,
  Layers,
  MapPin,
  BarChart3,
  GitBranch,
} from 'lucide-react';
import { Ski, TestSession } from '../types';
import { Card } from './Card';
import { TodayPanel } from './TodayPanel';
import { computeFleetAuthority, computeKickRanking, isGlideSession } from '../src/lib/analyticsEngine';
import { useI18n } from '../src/lib/i18n';

interface DashboardProps {
  skis: Ski[];
  sessions: TestSession[];
  onSelectSki: (id: string) => void;
  onSelectSession: (id: string) => void;
  onOpenRaceLab: () => void;
  onOpenNewTest: (skiIds?: string[]) => void;
  isDark?: boolean;
}

type DashTab = 'authority' | 'kick' | 'thermal' | 'venues' | 'path' | 'coverage';

export const Dashboard: React.FC<DashboardProps> = ({
  skis,
  sessions,
  onSelectSki,
  onSelectSession,
  onOpenRaceLab,
  onOpenNewTest,
  isDark = false,
}) => {
  const { tx, term } = useI18n();
  const [activeSubTab, setActiveSubTab] = useState<DashTab>('authority');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'bayesianZ' | 'elo' | 'winRate' | 'totalTests'>('bayesianZ');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const fleetSessions = useMemo(
    () => sessions.filter(isGlideSession),
    [sessions]
  );
  const productSessions = useMemo(
    () => sessions.filter((s) => s.session_type === 'Product'),
    [sessions]
  );

  const authority = useMemo(
    () => computeFleetAuthority(skis, sessions),
    [skis, sessions]
  );

  const kickRanking = useMemo(() => computeKickRanking(skis, sessions), [skis, sessions]);

  const filteredAuthority = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = authority.filter((m) => {
      if (!q) return true;
      return (
        m.id.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        (m.ski.grind || '').toLowerCase().includes(q) ||
        (m.ski.brand || '').toLowerCase().includes(q) ||
        (m.idealVenue || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      const mult = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'bayesianZ') return (a.bayesianZ - b.bayesianZ) * mult;
      if (sortBy === 'elo') return (a.elo - b.elo) * mult;
      if (sortBy === 'winRate') return (a.winRate - b.winRate) * mult;
      return (a.totalTests - b.totalTests) * mult;
    });
  }, [authority, search, sortBy, sortDir]);

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'bayesianZ' ? 'asc' : 'desc');
    }
  };

  // Thermal envelope KPIs
  const thermalStats = useMemo(() => {
    const temps = sessions
      .map((s) => s.air_temp)
      .filter((t): t is number => typeof t === 'number' && Number.isFinite(t));
    const venues = new Set(sessions.map((s) => s.location.split(',')[0].trim()).filter(Boolean));
    return {
      min: temps.length ? Math.min(...temps) : null,
      max: temps.length ? Math.max(...temps) : null,
      venueCount: venues.size,
    };
  }, [sessions]);

  // Thermal Sweet Spot Buckets
  const tempBuckets = useMemo(() => {
    const defs = [
      { label: '≤ -15°C', min: -50, max: -14.9 },
      { label: '-14..-10°C', min: -14.9, max: -9.9 },
      { label: '-9..-5°C', min: -9.9, max: -4.9 },
      { label: '-4..-1°C', min: -4.9, max: -0.9 },
      { label: '≥ 0°C', min: -0.9, max: 30 },
    ];
    return defs.map((b) => {
      const matching = fleetSessions.filter(
        (s) => s.air_temp !== null && s.air_temp >= b.min && s.air_temp < b.max
      );
      const grindWins: Record<string, number> = {};
      matching.forEach((s) => {
        const win = s.results.find((r) => r.rank === 1);
        const g = win?.grind || skis.find((k) => k.id === win?.ski_id)?.grind || 'Base';
        if (win) grindWins[g] = (grindWins[g] || 0) + 1;
      });
      const topGrind = Object.entries(grindWins).sort((a, c) => c[1] - a[1])[0]?.[0] || '—';
      return {
        label: b.label,
        sessions: matching.length,
        topGrind,
      };
    });
  }, [fleetSessions, skis]);

  // Sweet Spot Scatter for Top 14 Skis
  const sweetSpotScatter = useMemo(() => {
    return authority
      .filter((m) => m.idealTemp !== null)
      .slice(0, 14)
      .map((m) => ({
        name: m.name,
        id: m.id,
        idealTemp: Number(m.idealTemp!.toFixed(1)),
        elo: m.elo,
        tests: m.totalTests,
        grind: m.ski.grind || 'Base',
      }));
  }, [authority]);

  // Venue Matrix (Top 8 Skis x Top 6 Venues)
  const venueMatrix = useMemo(() => {
    const venueCounts: Record<string, number> = {};
    fleetSessions.forEach((s) => {
      const loc = s.location.split(',')[0].trim();
      venueCounts[loc] = (venueCounts[loc] || 0) + 1;
    });
    const topVenues = Object.entries(venueCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([v]) => v);

    const topSkis = authority.slice(0, 8);
    const rows = topSkis.map((m) => {
      const cells: Record<string, { avgRank: number; count: number } | null> = {};
      topVenues.forEach((v) => {
        const ranks: number[] = [];
        fleetSessions.forEach((s) => {
          if (s.location.split(',')[0].trim() === v) {
            const res = s.results.find((r) => r.ski_id === m.id);
            if (res) ranks.push(res.rank);
          }
        });
        cells[v] = ranks.length
          ? { avgRank: ranks.reduce((a, b) => a + b, 0) / ranks.length, count: ranks.length }
          : null;
      });
      return { metric: m, cells };
    });

    return { venues: topVenues, rows };
  }, [fleetSessions, authority]);

  // Winning Path Breakdown (Condition Band -> Grind -> Winning Skis)
  const winningPaths = useMemo(() => {
    const bands = [
      { key: tx('Kaldt (≤ -10 °C)', 'Deep Cold (≤ -10°C)'), match: (t: number) => t <= -10 },
      { key: tx('Middels (-9 til -3 °C)', 'Mid Winter (-9..-3°C)'), match: (t: number) => t > -10 && t <= -3 },
      { key: tx('Mildt og vått (> -3 °C)', 'Zero & Wet (> -3°C)'), match: (t: number) => t > -3 },
    ];

    return bands.map((band) => {
      const wins: Array<{ skiId: string; grind: string; loc: string }> = [];
      fleetSessions.forEach((s) => {
        if (s.air_temp === null || !band.match(s.air_temp)) return;
        const winner = s.results.find((r) => r.rank === 1);
        if (!winner || !winner.ski_id) return;
        const ski = skis.find((k) => k.id === winner.ski_id);
        wins.push({
          skiId: winner.ski_id,
          grind: winner.grind || ski?.grind || 'Universal',
          loc: s.location,
        });
      });

      const grindMap: Record<string, number> = {};
      const skiMap: Record<string, number> = {};
      wins.forEach((w) => {
        grindMap[w.grind] = (grindMap[w.grind] || 0) + 1;
        skiMap[w.skiId] = (skiMap[w.skiId] || 0) + 1;
      });

      return {
        band: band.key,
        totalWins: wins.length,
        topGrinds: Object.entries(grindMap)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3),
        topSkis: Object.entries(skiMap)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3),
      };
    });
  }, [fleetSessions, skis]);

  // Grain & Track Coverage
  const coverageBreakdown = useMemo(() => {
    const grains: Record<string, number> = {};
    const tracks: Record<string, number> = {};
    sessions.forEach((s) => {
      const g = s.grain_shape || 'Unlogged';
      const t = s.track_state || 'Unlogged';
      grains[g] = (grains[g] || 0) + 1;
      tracks[t] = (tracks[t] || 0) + 1;
    });
    return {
      grains: Object.entries(grains).sort((a, b) => b[1] - a[1]),
      tracks: Object.entries(tracks).sort((a, b) => b[1] - a[1]),
    };
  }, [sessions]);

  const leader = authority[0];
  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const tickFill = isDark ? '#94A3B8' : '#475569';
  const tooltipStyle = {
    backgroundColor: isDark ? '#111827' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '10px',
    color: isDark ? '#F1F5F9' : '#0E1726',
    fontSize: '12px',
  };

  const tabs: { id: DashTab; label: string; icon: React.ElementType }[] = [
    { id: 'authority', label: tx('Glid', 'Glide'), icon: Trophy },
    { id: 'kick', label: tx('Feste', 'Kick'), icon: Layers },
    { id: 'thermal', label: tx('Temperatur', 'Sweet Spots'), icon: ThermometerSnowflake },
    { id: 'venues', label: tx('Steder', 'Venue Matrix'), icon: MapPin },
    { id: 'path', label: tx('Vinnere', 'Winning Path'), icon: GitBranch },
    { id: 'coverage', label: tx('Dekning', 'Coverage'), icon: BarChart3 },
  ];

  return (
    <div className="space-y-6">
      <TodayPanel skis={skis} sessions={sessions} onSelectSki={onSelectSki} onStartTest={onOpenNewTest} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight">
            {tx('Hele skiparken', 'Your whole ski park')}
          </h2>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] mt-0.5">
            {tx('Rangering og mønstre fra alle testene dine.', 'Rankings and patterns from all your tests.')}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenRaceLab}
            className="h-10 px-4 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Target size={15} /> {tx('Rennlab', 'Race lab')}
          </button>
        </div>
      </div>

      {/* 4-Column Telemetry KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card
          onClick={leader ? () => onSelectSki(leader.id) : undefined}
          className="hover:border-[#0066FF]/40 dark:hover:border-[#00D2FF]/40"
        >
          <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
            {tx('Beste par totalt', 'Best pair overall')}
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-[#0066FF] dark:text-[#00D2FF]">
              {leader ? leader.name : '—'}
            </span>
            {leader && (
              <span className="font-mono text-xs font-semibold text-[#059669] dark:text-[#10B981] tabular-nums">
                Z {leader.bayesianZ.toFixed(2)}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-xs font-mono text-[#475569] dark:text-[#94A3B8] truncate">
            {leader
              ? tx(`Elo ${leader.elo} · ${leader.ski.grind || 'ukjent slip'} · ${leader.wins} seire på ${leader.totalTests} tester`, `Elo ${leader.elo} · ${leader.ski.grind || 'unknown grind'} · ${leader.wins} wins in ${leader.totalTests} tests`)
              : tx('Logg en test for å rangere skiene', 'Log a test session to rank skis')}
          </p>
        </Card>

        <Card>
          <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
            {tx('Aktive par', 'Active pairs')}
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums">
              {skis.filter((s) => s.is_active).length}
            </span>
            <span className="text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
              {authority.length} {tx('testet', 'tested')}
            </span>
          </div>
          <p className="mt-1.5 text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
            {skis.filter((s) => s.technique === 'Skate').length} {tx('skøyting ·', 'Skate ·')}{' '}
            {skis.filter((s) => s.technique === 'Classic').length} {tx('klassisk', 'Classic')}
          </p>
        </Card>

        <Card>
          <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
            {tx('Tester', 'Tests')}
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums">
              {sessions.length}
            </span>
            <span className="text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
              {sessions.reduce((sum, s) => sum + s.results.length, 0)} {tx('resultater', 'results')}
            </span>
          </div>
          <p className="mt-1.5 text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
            {fleetSessions.length} {tx('glid', 'glide')} ·{' '}
            {sessions.length - fleetSessions.length - productSessions.length} {tx('feste', 'kick')} ·{' '}
            {productSessions.length} {tx('produkt', 'product')}
          </p>
        </Card>

        <Card>
          <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
            {tx('Testet temperatur', 'Tested temperatures')}
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums">
              {thermalStats.min !== null
                ? `${thermalStats.min}°..${thermalStats.max! > 0 ? '+' : ''}${thermalStats.max}°`
                : '—'}
            </span>
          </div>
          <p className="mt-1.5 text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
            {thermalStats.venueCount} {tx('steder', 'venues')}
          </p>
        </Card>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 border-b border-[#E2E8F0] dark:border-[#1E293B]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`h-10 px-3.5 rounded-t-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-[#0066FF] dark:border-[#00D2FF] text-[#0066FF] dark:text-[#00D2FF]'
                  : 'border-transparent text-[#475569] dark:text-[#94A3B8] hover:text-[#0E1726] dark:hover:text-[#F1F5F9]'
              }`}
            >
              <Icon size={15} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      {activeSubTab === 'kick' && (
        <Card
          title={tx('Festerangering', 'Kick ranking')}
          subtitle={tx(
            'Festekarakter mot de andre parene i samme test. Par med få tester trekkes mot 0.',
            'Kick score against the other pairs in the same test. Pairs with few tests are pulled toward 0.'
          )}
          noPadding
        >
          {kickRanking.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#475569] dark:text-[#94A3B8]">
              {tx(
                'Logg en festetest med minst to par som har fått festekarakter.',
                'Log a kick test with at least two pairs that have a kick score.'
              )}
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-[#1E293B] text-xs text-[#475569] dark:text-[#94A3B8]">
                  <th className="py-3 px-4">{tx('Par', 'Pair')}</th>
                  <th className="py-3 px-2 text-right">{tx('Mot snittet', 'Vs. average')}</th>
                  <th className="py-3 px-2 text-right">{tx('Feste', 'Kick')}</th>
                  <th className="py-3 px-2 text-right">{tx('Glid', 'Glide')}</th>
                  <th className="py-3 px-4 text-right">{tx('Tester', 'Tests')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] tabular-nums">
                {kickRanking.map((m) => (
                  <tr
                    key={m.ski.id}
                    onClick={() => onSelectSki(m.ski.id)}
                    className="hover:bg-[#F7F9FC] dark:hover:bg-[#161F30] cursor-pointer"
                  >
                    <td className="py-3 px-4 font-bold">{m.name}</td>
                    <td className="py-3 px-2 text-right font-semibold">
                      {m.kickEdge > 0 ? '+' : ''}
                      {m.kickEdge.toFixed(1)}
                    </td>
                    <td className="py-3 px-2 text-right">{m.avgKick.toFixed(1)}</td>
                    <td className="py-3 px-2 text-right">{m.avgGlide?.toFixed(1) ?? '–'}</td>
                    <td className="py-3 px-4 text-right">{m.tests}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {activeSubTab === 'authority' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-8">
            <Card
              title={tx('Rangering av skiparken', 'Ski ranking')}
              subtitle={tx(
              'Negativ Z betyr raskere enn snittet i testene. Få tester trekker verdien mot 0.',
              'A negative Z means faster than the test average. Few tests pull it toward 0.'
            )}
              noPadding
              action={
                <div className="relative w-44 sm:w-56">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={tx('Søk ski, slip, sted ...', 'Filter ski, grind, venue...')}
                    className="w-full h-8 pl-8 pr-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs focus:outline-none focus:border-[#0066FF] dark:focus:border-[#00D2FF]"
                  />
                </div>
              }
            >
              {filteredAuthority.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#475569] dark:text-[#94A3B8]">
                  {tx('Ingen testede ski passer søket.', 'No tested skis match the current filter.')}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[660px]">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F7F9FC] dark:bg-[#161F30] text-[11px] font-mono uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                        <th className="py-3 px-4">#</th>
                        <th className="py-3 px-4">{tx('Skipar og slip', 'Pair and grind')}</th>
                        <th className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => toggleSort('bayesianZ')}
                            className="inline-flex items-center gap-1 hover:text-[#0E1726] dark:hover:text-[#F1F5F9] cursor-pointer"
                          >
                            {tx('Z-verdi ', 'Z-score ')}<ArrowUpDown size={11} />
                          </button>
                        </th>
                        <th className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => toggleSort('elo')}
                            className="inline-flex items-center gap-1 hover:text-[#0E1726] dark:hover:text-[#F1F5F9] cursor-pointer"
                          >
                            Elo <ArrowUpDown size={11} />
                          </button>
                        </th>
                        <th className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => toggleSort('winRate')}
                            className="inline-flex items-center gap-1 hover:text-[#0E1726] dark:hover:text-[#F1F5F9] cursor-pointer"
                          >
                            {tx('Seier % ', 'Win % ')}<ArrowUpDown size={11} />
                          </button>
                        </th>
                        <th className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => toggleSort('totalTests')}
                            className="inline-flex items-center gap-1 hover:text-[#0E1726] dark:hover:text-[#F1F5F9] cursor-pointer"
                          >
                            {tx('Tester ', 'Tests ')}<ArrowUpDown size={11} />
                          </button>
                        </th>
                        <th className="py-3 px-4">{tx('Best ved', 'Best at')}</th>
                        <th className="py-3 px-3" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] text-sm">
                      {filteredAuthority.map((m, idx) => (
                        <tr
                          key={m.id}
                          onClick={() => onSelectSki(m.id)}
                          className="hover:bg-[#F7F9FC] dark:hover:bg-[#161F30]/70 transition-colors cursor-pointer group"
                        >
                          <td className="py-3 px-4 font-mono text-xs text-[#94A3B8] tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-[#0E1726] dark:text-[#F1F5F9] group-hover:text-[#0066FF] dark:group-hover:text-[#00D2FF] transition-colors">
                              {m.name}
                            </div>
                            <div className="text-xs text-[#475569] dark:text-[#94A3B8] font-mono">
                              {m.ski.brand} · {m.ski.grind || tx('ukjent slip', 'unknown grind')} · {term(m.ski.construction)}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono font-bold tabular-nums">
                            <span
                              className={
                                m.bayesianZ <= -0.35
                                  ? 'text-[#059669] dark:text-[#10B981]'
                                  : m.bayesianZ >= 0.35
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-[#0E1726] dark:text-[#F1F5F9]'
                              }
                            >
                              {m.bayesianZ > 0 ? '+' : ''}
                              {m.bayesianZ.toFixed(2)}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono font-semibold tabular-nums">
                            {m.elo}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums">
                            {Math.round(m.winRate)}%
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-[#475569] dark:text-[#94A3B8]">
                            {m.totalTests}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-[#475569] dark:text-[#94A3B8] tabular-nums">
                            {m.idealTemp !== null ? `${m.idealTemp.toFixed(1)}°C` : '—'}
                            {m.idealVenue ? ` · ${m.idealVenue}` : ''}
                          </td>
                          <td className="py-3 px-3 text-right text-[#94A3B8] group-hover:text-[#0066FF] dark:group-hover:text-[#00D2FF]">
                            <ChevronRight size={16} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          {/* Recent Sessions Feed */}
          <div className="xl:col-span-4">
            <Card
              title={tx('Siste tester', 'Latest tests')}
              subtitle={tx('Trykk på en test for å se, dele eller skrive ut', 'Tap a test to view, share or print it')}
              noPadding
            >
              <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] max-h-[540px] overflow-y-auto">
                {sessions.slice(0, 10).map((s) => {
                  const winner = s.results.find((r) => r.rank === 1) || s.results[0];
                  const winnerLabel =
                    s.session_type === 'Product'
                      ? winner?.product_name || tx('Vinner', 'Winner')
                      : winner?.ski_id
                      ? `#${winner.ski_id}`
                      : '—';
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectSession(s.id)}
                      className="w-full text-left px-5 py-3.5 hover:bg-[#F7F9FC] dark:hover:bg-[#161F30]/70 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#0E1726] dark:text-[#F1F5F9] truncate">
                          {s.location}
                        </div>
                        <div className="text-xs font-mono text-[#475569] dark:text-[#94A3B8] mt-0.5 tabular-nums">
                          {s.date} · {s.air_temp !== null ? `${s.air_temp}°C` : 'N/A'} ·{' '}
                          {s.session_type === 'Product'
                            ? term(s.product_category || 'Product')
                            : tx(`${s.results.length} par`, `${s.results.length} pairs`)}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-xs font-bold text-[#059669] dark:text-[#10B981]">
                          {tx('Best: ', 'Best: ')}{winnerLabel}
                        </div>
                        <div className="text-[11px] text-[#94A3B8] font-mono">
                          {term(s.track_state || s.snow_type)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </Card>
          </div>
        </div>
      )}

      {activeSubTab === 'thermal' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card
            title={tx('Beste temperatur for hvert par', 'Best temperature for each pair')}
            subtitle={tx('Større boble betyr flere tester. Høyere opp er bedre.', 'A larger bubble means more tests. Higher is better.')}
          >
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 12, right: 16, bottom: 12, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis
                    type="number"
                    dataKey="idealTemp"
                    name={tx('Beste temperatur', 'Best temperature')}
                    unit="°C"
                    tick={{ fill: tickFill, fontSize: 11 }}
                    stroke={gridStroke}
                  />
                  <YAxis
                    type="number"
                    dataKey="elo"
                    name="Elo"
                    domain={['dataMin - 20', 'dataMax + 20']}
                    tick={{ fill: tickFill, fontSize: 11 }}
                    stroke={gridStroke}
                  />
                  <ZAxis type="number" dataKey="tests" range={[60, 260]} name={tx('Tester', 'Tests')} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ strokeDasharray: '3 3' }}
                    formatter={(value: any, name: any) => [value, name]}
                    labelFormatter={(_, payload) => {
                      const pt = payload?.[0]?.payload;
                      return pt ? `${pt.name} (${pt.grind})` : '';
                    }}
                  />
                  <Scatter
                    data={sweetSpotScatter}
                    fill={isDark ? '#00D2FF' : '#0066FF'}
                    onClick={(node: any) => {
                      if (node?.id) onSelectSki(node.id);
                    }}
                  />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card
            title={tx('Tester og beste slip per temperatur', 'Tests and best grind by temperature')}
            subtitle={tx('Antall tester i hvert intervall på 5 grader', 'Number of tests in each 5 degree interval')}
          >
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={tempBuckets} margin={{ top: 12, right: 16, bottom: 12, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: tickFill, fontSize: 11 }}
                    stroke={gridStroke}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: tickFill, fontSize: 11 }}
                    stroke={gridStroke}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val: any, _name: any, item: any) => [
                      tx(`${val} tester (beste slip: ${item.payload.topGrind})`, `${val} tests (best grind: ${item.payload.topGrind})`),
                      tx('Antall', 'Count'),
                    ]}
                  />
                  <Bar dataKey="sessions" radius={[6, 6, 0, 0]}>
                    {tempBuckets.map((entry, idx) => (
                      <Cell
                        key={entry.label}
                        fill={
                          idx <= 1
                            ? isDark
                              ? '#38BDF8'
                              : '#0284C7'
                            : idx === 2
                            ? isDark
                              ? '#00D2FF'
                              : '#0066FF'
                            : isDark
                            ? '#10B981'
                            : '#059669'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {activeSubTab === 'venues' && (
        <Card
          title={tx('Resultat per sted', 'Result by venue')}
          subtitle={tx('Snittplassering for de åtte beste parene. Lavere er bedre.', 'Average rank for your eight best pairs. Lower is better.')}
          noPadding
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F7F9FC] dark:bg-[#161F30] text-[11px] font-mono uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                  <th className="py-3 px-4">{tx('Skipar', 'Ski Pair')}</th>
                  {venueMatrix.venues.map((v) => (
                    <th key={v} className="py-3 px-4 text-center">
                      {v}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] text-sm">
                {venueMatrix.rows.map(({ metric, cells }) => (
                  <tr
                    key={metric.id}
                    onClick={() => onSelectSki(metric.id)}
                    className="hover:bg-[#F7F9FC] dark:hover:bg-[#161F30]/60 cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="font-bold">{metric.name}</div>
                      <div className="text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
                        {metric.ski.grind || tx('ukjent slip', 'unknown grind')} · Elo {metric.elo}
                      </div>
                    </td>
                    {venueMatrix.venues.map((v) => {
                      const c = cells[v];
                      if (!c) {
                        return (
                          <td
                            key={v}
                            className="py-3 px-4 text-center font-mono text-xs text-[#94A3B8]"
                          >
                            —
                          </td>
                        );
                      }
                      const tone =
                        c.avgRank <= 2
                          ? 'bg-[#059669]/15 text-[#059669] dark:text-[#10B981]'
                          : c.avgRank <= 4
                          ? 'bg-[#0066FF]/10 text-[#0066FF] dark:text-[#00D2FF]'
                          : 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#475569] dark:text-[#94A3B8]';
                      return (
                        <td key={v} className="py-3 px-4 text-center">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-md font-mono text-xs font-bold tabular-nums ${tone}`}
                          >
                            P{c.avgRank.toFixed(1)} ({c.count})
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {activeSubTab === 'path' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {winningPaths.map((wp) => (
            <Card
              key={wp.band}
              title={wp.band}
              subtitle={tx(`${wp.totalWins} testseire`, `${wp.totalWins} test wins`)}
            >
              <div className="space-y-5">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#475569] dark:text-[#94A3B8] mb-2">
                    {tx('Slip som vinner', 'Winning grinds')}
                  </p>
                  {wp.topGrinds.length === 0 ? (
                    <p className="text-xs text-[#94A3B8]">{tx('Ingen seire her ennå.', 'No wins in this band yet.')}</p>
                  ) : (
                    <div className="space-y-2">
                      {wp.topGrinds.map(([g, count]) => {
                        const pct = Math.round((count / Math.max(1, wp.totalWins)) * 100);
                        return (
                          <div key={g} className="space-y-1">
                            <div className="flex justify-between text-xs font-mono">
                              <span className="font-bold">{g}</span>
                              <span className="text-[#475569] dark:text-[#94A3B8] tabular-nums">
                                {count}W ({pct}%)
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] overflow-hidden">
                              <div
                                className="h-full bg-[#0066FF] dark:bg-[#00D2FF]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#475569] dark:text-[#94A3B8] mb-2">
                    {tx('Par som vinner', 'Winning pairs')}
                  </p>
                  <div className="space-y-1.5">
                    {wp.topSkis.map(([skiId, count]) => (
                      <button
                        key={skiId}
                        type="button"
                        onClick={() => onSelectSki(skiId)}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] hover:border-[#0066FF]/40 border border-transparent text-xs font-mono cursor-pointer"
                      >
                        <span className="font-bold">#{skiId}</span>
                        <span className="text-[#059669] dark:text-[#10B981] font-bold">
                          {count} {tx('seire', 'wins')}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {activeSubTab === 'coverage' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card title={tx('Snøtyper du har testet', 'Snow types you have tested')} subtitle={tx('Se hva du mangler tester på', 'See where you lack tests')}>
            <div className="space-y-3">
              {coverageBreakdown.grains.map(([g, count]) => {
                const pct = Math.round((count / Math.max(1, sessions.length)) * 100);
                return (
                  <div key={g} className="space-y-1">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="font-semibold">{term(g)}</span>
                      <span className="text-[#475569] dark:text-[#94A3B8] tabular-nums">
                        {count} {tx('tester (', 'tests (')}{pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] overflow-hidden">
                      <div
                        className="h-full bg-[#0066FF] dark:bg-[#00D2FF]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card title={tx('Spor du har testet', 'Tracks you have tested')} subtitle={tx('Hardt, blankt, mykt og vått', 'Hard, glazed, soft and wet')}>
            <div className="space-y-3">
              {coverageBreakdown.tracks.map(([t, count]) => {
                const pct = Math.round((count / Math.max(1, sessions.length)) * 100);
                return (
                  <div key={t} className="space-y-1">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="font-semibold">{term(t)}</span>
                      <span className="text-[#475569] dark:text-[#94A3B8] tabular-nums">
                        {count} {tx('tester (', 'tests (')}{pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] overflow-hidden">
                      <div
                        className="h-full bg-[#059669] dark:bg-[#10B981]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

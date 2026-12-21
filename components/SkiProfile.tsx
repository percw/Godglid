import React, { useMemo, useState } from 'react';
import {
  X,
  GitCompare,
  Trophy,
  ThermometerSnowflake,
  MapPin,
  Wrench,
  History,
  QrCode,
  Plus,
  Check,
} from 'lucide-react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
} from 'recharts';
import { GrindHistoryEntry, Ski, TestSession } from '../types';
import { computeFleetAuthority, isSessionInCurrentGrindEra } from '../src/lib/analyticsEngine';
import { useI18n } from '../src/lib/i18n';
import { CamberCurveSvg } from './CamberCurveSvg';

interface SkiProfileProps {
  ski: Ski;
  allSkis: Ski[];
  sessions: TestSession[];
  onClose: () => void;
  onSelectSession: (sessionId: string) => void;
  onCompareWithSki?: (skiId: string) => void;
  onUpsertSki?: (ski: Ski, isUpdate: boolean) => Promise<void> | void;
  onOpenQrStickers?: (skis: Ski[]) => void;
  isDark?: boolean;
}

export const SkiProfile: React.FC<SkiProfileProps> = ({
  ski,
  allSkis,
  sessions,
  onClose,
  onSelectSession,
  onCompareWithSki,
  onUpsertSki,
  onOpenQrStickers,
  isDark = false,
}) => {
  const { lang, t, tx, term } = useI18n();
  const [onlyCurrentGrind, setOnlyCurrentGrind] = useState(Boolean(ski.current_grind_since));
  const [showRegrindForm, setShowRegrindForm] = useState(false);
  const [newGrind, setNewGrind] = useState('');
  const [regrindDate, setRegrindDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [regrindShop, setRegrindShop] = useState('');
  const [regrindNotes, setRegrindNotes] = useState('');

  const authority = useMemo(
    () =>
      computeFleetAuthority(allSkis, sessions, { onlyCurrentGrind }).find((m) => m.id === ski.id),
    [allSkis, sessions, ski.id, onlyCurrentGrind]
  );

  const allSkiHistory = useMemo(() => {
    return sessions
      .filter((s) => s.session_type !== 'Product')
      .map((s) => {
        const res = s.results.find((r) => r.ski_id === ski.id);
        return res
          ? {
              session: s,
              result: res,
              isCurrentEra: isSessionInCurrentGrindEra(ski, s.date),
            }
          : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => new Date(b.session.date).getTime() - new Date(a.session.date).getTime());
  }, [sessions, ski]);

  const skiHistory = useMemo(
    () => (onlyCurrentGrind ? allSkiHistory.filter((h) => h.isCurrentEra) : allSkiHistory),
    [allSkiHistory, onlyCurrentGrind]
  );

  const preGrindCount = useMemo(
    () => allSkiHistory.filter((h) => !h.isCurrentEra).length,
    [allSkiHistory]
  );

  const handleLogRegrind = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedGrind = newGrind.trim();
    if (!cleanedGrind || !onUpsertSki) return;

    const existingHistory: GrindHistoryEntry[] = [...(ski.grind_history || [])];
    // Archive previous grind if not already recorded
    if (ski.grind && existingHistory.length === 0) {
      existingHistory.push({
        id: `grind_init_${Date.now()}`,
        date: ski.current_grind_since || ski.created_at.split('T')[0] || regrindDate,
        grind: ski.grind,
        notes: lang === 'no' ? 'Tidligere slip (arkivert ved omslip)' : 'Previous grind (archived on re-grind)',
      });
    }

    const newEntry: GrindHistoryEntry = {
      id: `grind_${Date.now()}`,
      date: regrindDate,
      grind: cleanedGrind,
      shop: regrindShop.trim() || undefined,
      notes: regrindNotes.trim() || undefined,
    };

    const updatedSki: Ski = {
      ...ski,
      grind: cleanedGrind,
      current_grind_since: regrindDate,
      grind_history: [newEntry, ...existingHistory].sort((a, b) => b.date.localeCompare(a.date)),
    };

    await onUpsertSki(updatedSki, true);
    setNewGrind('');
    setRegrindShop('');
    setRegrindNotes('');
    setShowRegrindForm(false);
    setOnlyCurrentGrind(true);
  };

  // 5-Axis Condition Radar (Cold, Mid, Zero/Wet, Hard Track, Consistency)
  const radarData = useMemo(() => {
    const scoreBucket = (predicate: (s: TestSession) => boolean) => {
      const items = skiHistory.filter(({ session }) => predicate(session));
      if (!items.length) return 40;
      const avgPct =
        items.reduce((acc, { session, result }) => {
          const n = Math.max(2, session.results.length);
          return acc + ((n - result.rank) / (n - 1)) * 100;
        }, 0) / items.length;
      return Math.round(Math.max(15, Math.min(100, avgPct)));
    };

    return [
      { axis: lang === 'no' ? 'Kaldt' : 'Deep Cold', value: scoreBucket((s) => s.air_temp !== null && s.air_temp <= -10) },
      {
        axis: lang === 'no' ? 'Mellom' : 'Mid Winter',
        value: scoreBucket((s) => s.air_temp !== null && s.air_temp > -10 && s.air_temp <= -3),
      },
      { axis: lang === 'no' ? 'Null / Vått' : 'Zero / Wet', value: scoreBucket((s) => s.air_temp !== null && s.air_temp > -3) },
      {
        axis: lang === 'no' ? 'Hardt spor' : 'Hard Track',
        value: scoreBucket((s) => s.track_state === 'Hard' || s.track_state === 'Glazed'),
      },
      {
        axis: lang === 'no' ? 'Stabilitet' : 'Consistency',
        value: authority
          ? Math.max(20, Math.min(100, Math.round(70 - authority.bayesianZ * 24)))
          : 50,
      },
    ];
  }, [skiHistory, authority, lang]);

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="sticky top-0 z-10 px-6 py-4 bg-white dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="font-display text-xl font-extrabold tracking-tight truncate">
                {ski.nickname ? `${ski.nickname} (#${ski.id})` : `Ski #${ski.id}`}
              </h2>
              <span className="font-mono text-xs text-[#0066FF] dark:text-[#00D2FF] font-bold">
                {term(ski.technique)}
              </span>
              {ski.current_grind_since && (
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                  {ski.grind} · {t('regrind.activeSince')} {ski.current_grind_since}
                </span>
              )}
            </div>
            <p className="text-xs font-mono text-[#475569] dark:text-[#94A3B8] mt-0.5">
              {ski.brand} {ski.model} {tx('· Slip ', '· Grind ')}{ski.grind || tx('ukjent slip', 'unknown grind')} · {term(ski.construction)}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenQrStickers && (
              <button
                type="button"
                onClick={() => onOpenQrStickers([ski])}
                className="h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0066FF]/50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                title={t('qr.stickers')}
              >
                <QrCode size={14} /> <span className="hidden sm:inline">{t('qr.stickers')}</span>
              </button>
            )}
            {onCompareWithSki && (
              <button
                type="button"
                onClick={() => onCompareWithSki(ski.id)}
                className="h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0066FF]/50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <GitCompare size={14} /> <span className="hidden sm:inline">H2H</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="h-9 w-9 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-center text-[#475569] dark:text-[#94A3B8] hover:text-[#0E1726] dark:hover:text-[#F1F5F9] cursor-pointer"
              aria-label={tx('Lukk skiprofilen', 'Close ski profile')}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Era Isolation Bar + Re-Grind Trigger */}
          <div className="p-3.5 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <Wrench size={15} className="text-[#0066FF] dark:text-[#00D2FF] shrink-0" />
              <span className="text-xs font-semibold">{t('regrind.title')}:</span>
              <div className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F17] p-0.5 text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => setOnlyCurrentGrind(true)}
                  className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                    onlyCurrentGrind
                      ? 'bg-[#0066FF] text-white'
                      : 'text-[#475569] dark:text-[#94A3B8]'
                  }`}
                >
                  {t('regrind.currentEra')}
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyCurrentGrind(false)}
                  className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                    !onlyCurrentGrind
                      ? 'bg-[#0066FF] text-white'
                      : 'text-[#475569] dark:text-[#94A3B8]'
                  }`}
                >
                  {t('regrind.allTime')} ({allSkiHistory.length})
                </button>
              </div>
              {preGrindCount > 0 && onlyCurrentGrind && (
                <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400">
                  {preGrindCount} {t('regrind.preGrindTag').toLowerCase()} {tx('skjult', 'hidden')}
                </span>
              )}
            </div>

            {onUpsertSki && (
              <button
                type="button"
                onClick={() => setShowRegrindForm((v) => !v)}
                className="h-8 px-3 rounded-lg bg-[#0E1726] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus size={13} /> {t('regrind.logNew')}
              </button>
            )}
          </div>

          {/* Inline Log Re-Grind Form */}
          {showRegrindForm && onUpsertSki && (
            <form
              onSubmit={handleLogRegrind}
              className="p-4 rounded-xl border border-[#0066FF]/40 dark:border-[#00D2FF]/40 bg-[#0066FF]/5 dark:bg-[#00D2FF]/5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-mono uppercase tracking-wider font-bold text-[#0066FF] dark:text-[#00D2FF]">
                  {lang === 'no'
                    ? `Registrer ny slip på #${ski.id} (nå: ${ski.grind || 'Ingen'})`
                    : `Log New Stone Grind on #${ski.id} (current: ${ski.grind || 'None'})`}
                </h4>
                <button
                  type="button"
                  onClick={() => setShowRegrindForm(false)}
                  className="text-xs text-[#64748B] hover:text-[#0E1726] dark:hover:text-white cursor-pointer"
                >
                  {lang === 'no' ? 'Avbryt' : 'Cancel'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-[#475569] dark:text-[#94A3B8] mb-1">
                    {lang === 'no' ? 'Ny slipkode *' : 'New Grind Code *'}
                  </label>
                  <input
                    required
                    value={newGrind}
                    onChange={(e) => setNewGrind(e.target.value)}
                    placeholder={tx('f.eks. fin lineær', 'e.g. fine linear')}
                    className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F17] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-[#475569] dark:text-[#94A3B8] mb-1">
                    {lang === 'no' ? 'Dato for slip *' : 'Grind Date *'}
                  </label>
                  <input
                    required
                    type="date"
                    value={regrindDate}
                    onChange={(e) => setRegrindDate(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F17] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-[#475569] dark:text-[#94A3B8] mb-1">
                    {lang === 'no' ? 'Sliperi / Maskin' : 'Shop / Machine'}
                  </label>
                  <input
                    value={regrindShop}
                    onChange={(e) => setRegrindShop(e.target.value)}
                    placeholder={tx('f.eks. navnet på sliperiet', 'e.g. the name of the grinder')}
                    className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F17] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-[#475569] dark:text-[#94A3B8] mb-1">
                    {lang === 'no' ? 'Notat' : 'Notes'}
                  </label>
                  <input
                    value={regrindNotes}
                    onChange={(e) => setRegrindNotes(e.target.value)}
                    placeholder={lang === 'no' ? 'Metting 3x BP88...' : 'Hotbox 3x BP88...'}
                    className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F17] text-sm"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 pt-1">
                <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                  {lang === 'no'
                    ? 'Tester før denne datoen merkes automatisk som "Før omslip" og påvirker ikke ny Elo/Z-score.'
                    : 'Tests dated before this re-grind will be tagged Pre-Grind and isolated from current Elo & Race Lab predictions.'}
                </p>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Check size={14} /> {lang === 'no' ? 'Lagre omslip' : 'Save Re-Grind'}
                </button>
              </div>
            </form>
          )}

          {/* Grind Timeline (if history exists) */}
          {ski.grind_history && ski.grind_history.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#475569] dark:text-[#94A3B8] flex items-center gap-1.5">
                <History size={12} /> {lang === 'no' ? 'Sliphistorikk' : 'Grind Timeline'}
              </div>
              <div className="flex flex-wrap gap-2">
                {ski.grind_history.map((g, idx) => (
                  <div
                    key={g.id}
                    className={`px-3 py-2 rounded-lg border text-xs font-mono ${
                      idx === 0
                        ? 'bg-[#059669]/10 border-[#059669]/30 text-[#059669] dark:text-[#10B981]'
                        : 'bg-[#F7F9FC] dark:bg-[#161F30] border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8]'
                    }`}
                  >
                    <div className="font-bold">
                      {g.grind} {idx === 0 && (lang === 'no' ? '(Aktiv)' : '(Active)')}
                    </div>
                    <div className="text-[10px] opacity-80">
                      {g.date}
                      {g.shop ? ` · ${g.shop}` : ''}
                      {g.notes ? ` · ${g.notes}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Top Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]">
              <div className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8]">
                {tx('Z-verdi', 'Z-score')}
              </div>
              <div className="font-mono text-xl font-bold tabular-nums mt-1 text-[#059669] dark:text-[#10B981]">
                {authority
                  ? `${authority.bayesianZ > 0 ? '+' : ''}${authority.bayesianZ.toFixed(2)}`
                  : '—'}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]">
              <div className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8]">
                {tx('Elo', 'Elo')}
              </div>
              <div className="font-mono text-xl font-bold tabular-nums mt-1">
                {authority?.elo ?? 1500}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]">
              <div className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8] flex items-center gap-1">
                <Trophy size={11} /> {tx('Resultater', 'Record')}
              </div>
              <div className="font-mono text-xl font-bold tabular-nums mt-1">
                {authority ? tx(`${authority.wins} seire / ${authority.totalTests} tester`, `${authority.wins} wins / ${authority.totalTests} tests`) : '0T'}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]">
              <div className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8] flex items-center gap-1">
                <ThermometerSnowflake size={11} /> {tx('Best ved', 'Best at')}
              </div>
              <div className="font-mono text-xl font-bold tabular-nums mt-1">
                {authority?.idealTemp !== null && authority?.idealTemp !== undefined
                  ? `${authority.idealTemp.toFixed(1)}°C`
                  : '—'}
              </div>
            </div>
          </div>

          {/* Digital Twin Camber Curve + Radar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-2">
              <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-[#475569] dark:text-[#94A3B8]">
                {tx('Spenn og trykksoner', 'Camber and pressure zones')}
              </h3>
              <CamberCurveSvg skis={[ski]} />
            </div>

            <div className="lg:col-span-5 space-y-2">
              <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-[#475569] dark:text-[#94A3B8]">
                {tx('Styrke på ulikt føre', 'Strength by snow type')}
              </h3>
              <div className="h-[224px] rounded-xl bg-[#F7F9FC] dark:bg-[#0B0F17] border border-[#E2E8F0] dark:border-[#1E293B] p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke={isDark ? '#1E293B' : '#CBD5E1'} />
                    <PolarAngleAxis
                      dataKey="axis"
                      tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 10 }}
                    />
                    <Radar
                      dataKey="value"
                      stroke={isDark ? '#00D2FF' : '#0066FF'}
                      fill={isDark ? '#00D2FF' : '#0066FF'}
                      fillOpacity={0.25}
                      strokeWidth={2}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Session History Log */}
          <div className="space-y-2">
            <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-[#475569] dark:text-[#94A3B8]">
              {tx('Alle tester med paret (', 'All tests with this pair (')}{skiHistory.length})
            </h3>
            {skiHistory.length === 0 ? (
              <p className="text-sm text-[#475569] dark:text-[#94A3B8] py-4">
                {onlyCurrentGrind && preGrindCount > 0
                  ? lang === 'no'
                    ? 'Ingen tester logget på den nye slipen ennå. Bytt til "All historikk" for å se eldre tester.'
                    : 'No tests logged since this re-grind yet. Switch to All-Time to view pre-grind tests.'
                  : lang === 'no'
                    ? 'Ingen testøkter logget på dette skiparet ennå.'
                    : 'No test sessions logged for this ski yet.'}
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#1E293B]">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="bg-[#F7F9FC] dark:bg-[#161F30] border-b border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8]">
                      <th className="py-2.5 px-3">{tx('Dato', 'Date')}</th>
                      <th className="py-2.5 px-3">{tx('Sted', 'Venue')}</th>
                      <th className="py-2.5 px-3">{tx('Temp.', 'Temp')}</th>
                      <th className="py-2.5 px-3">{tx('Plass', 'Rank')}</th>
                      <th className="py-2.5 px-3">{tx('Bak', 'Behind')}</th>
                      <th className="py-2.5 px-3">{tx('Slip / spor', 'Grind / Track')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                    {skiHistory.map(({ session, result, isCurrentEra }) => (
                      <tr
                        key={session.id}
                        onClick={() => {
                          onClose();
                          onSelectSession(session.id);
                        }}
                        className={`hover:bg-[#F7F9FC] dark:hover:bg-[#161F30]/70 cursor-pointer ${
                          !isCurrentEra ? 'opacity-65' : ''
                        }`}
                      >
                        <td className="py-2.5 px-3 tabular-nums">
                          <span>{session.date}</span>
                          {!isCurrentEra && (
                            <span className="ml-1.5 px-1.5 py-0.5 text-[9px] rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
                              {t('regrind.preGrindTag')}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-sans font-semibold text-[#0E1726] dark:text-[#F1F5F9]">
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={11} className="text-[#94A3B8]" />
                            {session.location}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 tabular-nums">
                          {session.air_temp !== null ? `${session.air_temp}°C` : '—'}
                        </td>
                        <td className="py-2.5 px-3 font-bold tabular-nums">
                          <span
                            className={
                              result.rank === 1
                                ? 'text-[#059669] dark:text-[#10B981]'
                                : 'text-[#0E1726] dark:text-[#F1F5F9]'
                            }
                          >
                            #{result.rank}/{session.results.length}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 tabular-nums">
                          {result.diff_cm === 0 ? 'WIN' : `+${result.diff_cm} cm`}
                        </td>
                        <td className="py-2.5 px-3 text-[#475569] dark:text-[#94A3B8]">
                          {result.grind || ski.grind || tx('ukjent slip', 'unknown grind')} · {term(session.track_state || 'Hard')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

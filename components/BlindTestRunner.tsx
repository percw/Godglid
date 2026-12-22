import React, { useEffect, useMemo, useState } from 'react';
import {
  EyeOff,
  Eye,
  Shuffle,
  Lock,
  Plus,
  Minus,
  Trophy,
  Save,
  RotateCcw,
  Check,
  QrCode,
  FlaskConical,
  Wind,
} from 'lucide-react';
import { Ski, TestResult } from '../types';
import { loadBlindDraft, saveBlindDraft } from '../src/lib/testDraft';
import { useI18n } from '../src/lib/i18n';
import { Card } from './Card';
import { describeSki } from '../src/lib/describeSki';

const BLIND_CODES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

interface BlindEntry {
  code: string;
  skiId?: string;
  productName?: string;
  label: string;
  sublabel: string;
  grind?: string;
  structure?: string;
}

interface BlindTestRunnerProps {
  skis: Ski[];
  waxInventory: string[];
  gloveMode: boolean;
  onOpenQrScan?: (onScanned: (skiId: string) => void) => void;
  onCommitBlindResults: (payload: {
    sessionType: 'Fleet' | 'Product';
    results: TestResult[];
    summaryNote: string;
  }) => Promise<void> | void;
}

interface BlindDraft {
  targetType: 'Fleet' | 'Product';
  phase: 'blind' | 'revealed';
  entries: BlindEntry[];
  runs: Array<Record<string, number>>;
  feelings: Record<string, number>;
  activeRunIdx: number;
}

export const BlindTestRunner: React.FC<BlindTestRunnerProps> = ({
  skis,
  waxInventory,
  gloveMode,
  onOpenQrScan,
  onCommitBlindResults,
}) => {
  const { lang, t, tx, term } = useI18n();
  const [draft] = useState(() => loadBlindDraft<BlindDraft>());
  const [targetType, setTargetType] = useState<BlindDraft['targetType']>(draft?.targetType ?? 'Fleet');
  const [phase, setPhase] = useState<'setup' | BlindDraft['phase']>(draft?.phase ?? 'setup');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customProduct, setCustomProduct] = useState('');
  const [search, setSearch] = useState('');

  // Locked blind mapping & multi-run scores: runs[runIdx][code] = diff_cm
  const [entries, setEntries] = useState<BlindEntry[]>(draft?.entries ?? []);
  const [runs, setRuns] = useState<BlindDraft['runs']>(draft?.runs ?? []);
  const [feelings, setFeelings] = useState<Record<string, number>>(draft?.feelings ?? {});
  const [activeRunIdx, setActiveRunIdx] = useState(draft?.activeRunIdx ?? 0);

  useEffect(() => {
    saveBlindDraft(phase === 'setup' ? null : { targetType, phase, entries, runs, feelings, activeRunIdx });
  }, [targetType, phase, entries, runs, feelings, activeRunIdx]);
  const [saving, setSaving] = useState(false);

  const activeSkis = useMemo(() => {
    const q = search.trim().toLowerCase();
    return skis
      .filter((s) => s.is_active)
      .filter((s) => {
        if (!q) return true;
        return (
          s.id.toLowerCase().includes(q) ||
          (s.nickname || '').toLowerCase().includes(q) ||
          (s.grind || '').toLowerCase().includes(q)
        );
      });
  }, [skis, search]);

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 8) return prev;
      return [...prev, id];
    });
  };

  const handleLockAndStart = (shuffle: boolean) => {
    if (selectedIds.length < 2) return;
    const ordered = [...selectedIds];
    if (shuffle) {
      for (let i = ordered.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
      }
    }

    const mapped: BlindEntry[] = ordered.map((id, idx) => {
      const code = BLIND_CODES[idx] || String(idx + 1);
      if (targetType === 'Fleet') {
        const ski = skis.find((s) => s.id === id);
        return {
          code,
          skiId: id,
          label: ski?.nickname ? `#${ski.id} ${ski.nickname}` : `#${id}`,
          sublabel: ski ? `${term(ski.technique)} · ${describeSki(ski, term)}` : tx('Ski', 'Skis'),
          grind: ski?.grind,
          structure: ski?.structure,
        };
      }
      return {
        code,
        productName: id,
        label: id,
        sublabel: lang === 'no' ? 'Produkt / Smøring' : 'Wax / Product',
      };
    });

    const initialRun: Record<string, number> = {};
    const initialFeel: Record<string, number> = {};
    mapped.forEach((e) => {
      initialRun[e.code] = 0;
      initialFeel[e.code] = 7;
    });

    setEntries(mapped);
    setRuns([initialRun]);
    setFeelings(initialFeel);
    setActiveRunIdx(0);
    setPhase('blind');
  };

  const adjustDiff = (code: string, delta: number) => {
    setRuns((prev) =>
      prev.map((run, idx) => {
        if (idx !== activeRunIdx) return run;
        const nextVal = Math.max(0, (run[code] || 0) + delta);
        return { ...run, [code]: nextVal };
      })
    );
  };

  const setBestInRun = (code: string) => {
    setRuns((prev) =>
      prev.map((run, idx) => {
        if (idx !== activeRunIdx) return run;
        return { ...run, [code]: 0 };
      })
    );
  };

  const addAnotherRun = () => {
    const fresh: Record<string, number> = {};
    entries.forEach((e) => {
      fresh[e.code] = 0;
    });
    setRuns((prev) => [...prev, fresh]);
    setActiveRunIdx(runs.length);
  };

  const aggregatedStandings = useMemo(() => {
    if (entries.length === 0 || runs.length === 0) return [];
    const list = entries.map((entry) => {
      const runDiffs = runs.map((r) => r[entry.code] ?? 0);
      const avgDiff = Math.round(runDiffs.reduce((a, b) => a + b, 0) / runDiffs.length);
      return {
        entry,
        runDiffs,
        avgDiff,
        feeling: feelings[entry.code] ?? 7,
      };
    });
    list.sort((a, b) => a.avgDiff - b.avgDiff);
    // Normalize relative to fastest avg so winner is 0 cm
    const minAvg = list[0]?.avgDiff ?? 0;
    return list.map((item, idx) => ({
      ...item,
      rank: idx + 1,
      normalizedDiff: Math.max(0, item.avgDiff - minAvg),
    }));
  }, [entries, runs, feelings]);

  const handleSaveRevealed = async () => {
    setSaving(true);
    try {
      const results: TestResult[] = aggregatedStandings.map((item) => ({
        id: `blind_${item.entry.code}_${Date.now()}_${item.rank}`,
        rank: item.rank,
        diff_cm: item.normalizedDiff,
        blind_code: item.entry.code,
        ski_id: item.entry.skiId,
        product_name: item.entry.productName,
        grind: item.entry.grind,
        structure: item.entry.structure,
        feeling: item.feeling,
        is_race_pair: item.rank === 1,
      }));

      const summaryNote = `${tx('Blindtest', 'Blind test')} (${runs.length} ${tx('drag', 'runs')}): ${aggregatedStandings
        .map((s) => `${s.entry.code} = ${s.entry.label} (+${s.normalizedDiff} cm)`)
        .join(', ')}`;

      await onCommitBlindResults({
        sessionType: targetType,
        results,
        summaryNote,
      });

      // Reset cleanly after save
      saveBlindDraft(null);
      setPhase('setup');
      setSelectedIds([]);
      setEntries([]);
      setRuns([]);
    } finally {
      setSaving(false);
    }
  };

  // --- PHASE 1: SETUP ---
  if (phase === 'setup') {
    return (
      <Card
        title={t('logger.blindSetup')}
        subtitle={
          lang === 'no'
            ? 'Eliminer bekreftelsesbias: skjule ski-ID eller voksnavn før testeren går ut i løypa.'
            : 'Eliminate confirmation bias: mask ski IDs or wax names before the tester steps on snow.'
        }
      >
        <div className="space-y-4">
          {/* Fleet vs Product Blind Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F7F9FC] dark:bg-[#161F30] p-1">
              <button
                type="button"
                onClick={() => {
                  setTargetType('Fleet');
                  setSelectedIds([]);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  targetType === 'Fleet'
                    ? 'bg-white dark:bg-[#0B0F17] text-[#0066FF] dark:text-[#00D2FF]'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                <Wind size={13} /> {lang === 'no' ? 'Skipar (Blind)' : 'Ski Pairs (Blind)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTargetType('Product');
                  setSelectedIds([]);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  targetType === 'Product'
                    ? 'bg-white dark:bg-[#0B0F17] text-[#0066FF] dark:text-[#00D2FF]'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                <FlaskConical size={13} /> {lang === 'no' ? 'Smøring / Topping' : 'Wax / Topping'}
              </button>
            </div>

            {targetType === 'Fleet' && onOpenQrScan && (
              <button
                type="button"
                onClick={() =>
                  onOpenQrScan((scannedId) => {
                    if (skis.some((s) => s.id === scannedId)) {
                      setSelectedIds((prev) =>
                        prev.includes(scannedId) || prev.length >= 8 ? prev : [...prev, scannedId]
                      );
                    }
                  })
                }
                className="h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#161F30] hover:border-[#0066FF]/50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <QrCode size={14} /> {t('sync.scanQr')}
              </button>
            )}
          </div>

          {targetType === 'Fleet' ? (
            <>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'no' ? 'Søk ski #, kallenavn eller slip...' : 'Search ski #, nickname, or grind...'}
                className="w-full h-10 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs"
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-64 overflow-y-auto pr-1">
                {activeSkis.map((s) => {
                  const chosen = selectedIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleItem(s.id)}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        chosen
                          ? 'bg-[#0066FF]/10 dark:bg-[#00D2FF]/15 border-[#0066FF] dark:border-[#00D2FF]'
                          : 'bg-[#F7F9FC] dark:bg-[#161F30] border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0066FF]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-xs font-bold">
                        <span>#{s.id}</span>
                        {chosen && <Check size={13} className="text-[#0066FF] dark:text-[#00D2FF]" />}
                      </div>
                      <div className="text-[11px] font-semibold truncate mt-0.5">
                        {s.nickname}
                      </div>
                      <div className="text-[10px] font-mono text-[#64748B] truncate">
                        {term(s.technique)} · {describeSki(s, term)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customProduct}
                  onChange={(e) => setCustomProduct(e.target.value)}
                  placeholder={lang === 'no' ? 'Legg til voks / topping...' : 'Add custom wax / topping...'}
                  className="flex-1 h-10 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const v = customProduct.trim();
                    if (v && !selectedIds.includes(v) && selectedIds.length < 8) {
                      setSelectedIds((prev) => [...prev, v]);
                      setCustomProduct('');
                    }
                  }}
                  className="h-10 px-3.5 rounded-lg bg-[#0E1726] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17] text-xs font-bold cursor-pointer"
                >
                  + {lang === 'no' ? 'Legg til' : 'Add'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {waxInventory.slice(0, 14).map((prod) => {
                  const chosen = selectedIds.includes(prod);
                  return (
                    <button
                      key={prod}
                      type="button"
                      onClick={() => toggleItem(prod)}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                        chosen
                          ? 'bg-[#0066FF]/10 dark:bg-[#00D2FF]/15 border-[#0066FF] dark:border-[#00D2FF] text-[#0066FF] dark:text-[#00D2FF]'
                          : 'bg-[#F7F9FC] dark:bg-[#161F30] border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    >
                      {prod}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Selected Count + Launch */}
          <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
              {selectedIds.length} / 8 {lang === 'no' ? 'valgt (minst 2)' : 'selected (min 2)'}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={selectedIds.length < 2}
                onClick={() => handleLockAndStart(false)}
                className="h-10 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#161F30] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Lock size={14} /> {lang === 'no' ? 'Start i valgt rekkefølge' : 'Keep Order & Lock'}
              </button>
              <button
                type="button"
                disabled={selectedIds.length < 2}
                onClick={() => handleLockAndStart(true)}
                className="h-10 px-4 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Shuffle size={14} /> {t('logger.blindLock')}
              </button>
            </div>
          </div>
        </div>
      </Card>
    );
  }

  // --- PHASE 2: ACTIVE BLIND TESTING ---
  if (phase === 'blind') {
    const activeRun = runs[activeRunIdx] || {};
    return (
      <div className="space-y-4">
        <div className="p-4 rounded-xl bg-[#0E1726] dark:bg-[#161F30] text-white border border-[#00D2FF]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <EyeOff size={18} className="text-[#00D2FF] shrink-0" />
            <span className="text-xs sm:text-sm font-bold">{t('logger.blindActiveBanner')}</span>
          </div>
          <button
            type="button"
            onClick={() => setPhase('revealed')}
            className="h-10 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Eye size={15} /> {t('logger.blindReveal')}
          </button>
        </div>

        {/* Multi-Run Tabs */}
        <div className="flex items-center gap-2 flex-wrap">
          {runs.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveRunIdx(idx)}
              className={`h-9 px-3.5 rounded-lg font-mono text-xs font-bold border cursor-pointer ${
                activeRunIdx === idx
                  ? 'bg-[#0066FF] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17] border-transparent'
                  : 'bg-white dark:bg-[#111827] border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              {lang === 'no' ? `Drag ${idx + 1}` : `Run ${idx + 1}`}
            </button>
          ))}
          <button
            type="button"
            onClick={addAnotherRun}
            className="h-9 px-3.5 rounded-lg border border-dashed border-[#0066FF]/50 text-[#0066FF] dark:text-[#00D2FF] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} /> {t('logger.addRun')}
          </button>
        </div>

        {/* Blind Code Cards (Identities Strictly Masked!) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {entries.map((entry) => {
            const currentVal = activeRun[entry.code] ?? 0;
            const avgItem = aggregatedStandings.find((s) => s.entry.code === entry.code);
            return (
              <div
                key={entry.code}
                className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#0E1726] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17] font-display font-black text-xl flex items-center justify-center">
                      {entry.code}
                    </div>
                    <div>
                      <div className="font-bold text-sm">
                        {lang === 'no' ? `Blindkode ${entry.code}` : `Blind Pair ${entry.code}`}
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B]">
                        {lang === 'no' ? 'Snitt' : 'Avg'}:{' '}
                        {avgItem ? `+${avgItem.normalizedDiff} cm` : '0 cm'} · #{avgItem?.rank ?? 1}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setBestInRun(entry.code)}
                    className={`px-3 rounded-lg font-mono text-xs font-bold border cursor-pointer ${
                      gloveMode ? 'h-11' : 'h-8'
                    } ${
                      currentVal === 0
                        ? 'bg-[#059669]/15 border-[#059669] text-[#059669] dark:text-[#10B981]'
                        : 'border-[#E2E8F0] dark:border-[#1E293B] text-[#64748B]'
                    }`}
                  >
                    {tx('0 cm (best)', '0 cm (best)')}
                  </button>
                </div>

                {/* Glove-Friendly Diff Controls */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustDiff(entry.code, -10)}
                    className={`flex-1 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] font-mono font-bold hover:border-[#0066FF] cursor-pointer ${
                      gloveMode ? 'h-13 text-sm' : 'h-10 text-xs'
                    }`}
                  >
                    -10
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustDiff(entry.code, -5)}
                    className={`flex-1 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] font-mono font-bold hover:border-[#0066FF] flex items-center justify-center cursor-pointer ${
                      gloveMode ? 'h-13 text-sm' : 'h-10 text-xs'
                    }`}
                  >
                    <Minus size={14} />5
                  </button>
                  <div className="w-20 text-center font-mono text-base font-extrabold tabular-nums">
                    +{currentVal}
                    <span className="text-[10px] font-normal text-[#94A3B8] ml-0.5">cm</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => adjustDiff(entry.code, 5)}
                    className={`flex-1 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] font-mono font-bold hover:border-[#0066FF] flex items-center justify-center cursor-pointer ${
                      gloveMode ? 'h-13 text-sm' : 'h-10 text-xs'
                    }`}
                  >
                    <Plus size={14} />5
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustDiff(entry.code, 20)}
                    className={`flex-1 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] font-mono font-bold hover:border-[#0066FF] cursor-pointer ${
                      gloveMode ? 'h-13 text-sm' : 'h-10 text-xs'
                    }`}
                  >
                    +20
                  </button>
                </div>

                {/* Quick Feeling 1-10 */}
                <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B]">
                  <span>{lang === 'no' ? 'Følelse (1-10)' : 'Ski Feel (1-10)'}</span>
                  <div className="flex items-center gap-1">
                    {[5, 6, 7, 8, 9, 10].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setFeelings((prev) => ({ ...prev, [entry.code]: val }))}
                        className={`w-7 h-7 rounded font-bold cursor-pointer ${
                          feelings[entry.code] === val
                            ? 'bg-[#0066FF] text-white'
                            : 'bg-[#F7F9FC] dark:bg-[#161F30] text-[#475569] dark:text-[#94A3B8]'
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // --- PHASE 3: REVEALED LEADERBOARD ---
  return (
    <Card
      title={lang === 'no' ? 'Blindtest avslørt — Resultat' : 'Blind Test Unblinded — Results'}
      subtitle={
        lang === 'no'
          ? `Snitt over ${runs.length} drag, normalisert mot raskeste kode.`
          : `Averaged across ${runs.length} blind run(s), normalized to fastest code.`
      }
      action={
        <button
          type="button"
          onClick={() => setPhase('blind')}
          className="h-8 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw size={13} /> {lang === 'no' ? 'Tilbake til drag' : 'Back to Runs'}
        </button>
      }
    >
      <div className="space-y-3">
        {aggregatedStandings.map((item) => (
          <div
            key={item.entry.code}
            className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              item.rank === 1
                ? 'bg-[#059669]/10 border-[#059669]/40'
                : 'bg-[#F7F9FC] dark:bg-[#161F30] border-[#E2E8F0] dark:border-[#1E293B]'
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-9 h-9 rounded-lg font-mono font-extrabold text-sm flex items-center justify-center ${
                  item.rank === 1
                    ? 'bg-[#059669] text-white'
                    : 'bg-white dark:bg-[#0B0F17] border border-[#E2E8F0] dark:border-[#1E293B]'
                }`}
              >
                {item.rank === 1 ? <Trophy size={16} /> : `#${item.rank}`}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#0E1726] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17] font-bold">
                    {tx('Kode ', 'Code ')}{item.entry.code}
                  </span>
                  <span className="font-bold text-sm">{item.entry.label}</span>
                </div>
                <div className="text-xs font-mono text-[#475569] dark:text-[#94A3B8] mt-0.5">
                  {item.entry.sublabel} {tx('· Drag: [', '· Runs: [')}{item.runDiffs.map((d) => `+${d}`).join(', ')}{tx('] · Følelse', '] · Feel')}{' '}
                  {item.feeling}/10
                </div>
              </div>
            </div>

            <div className="font-mono text-lg font-extrabold tabular-nums">
              {item.normalizedDiff === 0 ? (
                <span className="text-[#059669] dark:text-[#10B981]">{tx('Best (0 cm)', 'Best (0 cm)')}</span>
              ) : (
                <span>+{item.normalizedDiff} cm</span>
              )}
            </div>
          </div>
        ))}

        <div className="pt-3 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setPhase('setup');
              setSelectedIds([]);
            }}
            className="h-10 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-semibold cursor-pointer"
          >
            {lang === 'no' ? 'Forkast' : 'Discard'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveRevealed}
            className="h-10 px-5 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Save size={15} /> {lang === 'no' ? 'Lagre blindtest' : 'Save Blind Session'}
          </button>
        </div>
      </div>
    </Card>
  );
};

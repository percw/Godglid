import React, { useMemo } from 'react';
import { X, Trophy, ThermometerSnowflake } from 'lucide-react';
import { Ski, TestSession } from '../types';
import { computeFleetAuthority, computeHeadToHead } from '../src/lib/analyticsEngine';
import { CamberCurveSvg } from './CamberCurveSvg';
import { useI18n } from '../src/lib/i18n';

interface CompareSkisModalProps {
  skiIds: string[];
  allSkis: Ski[];
  sessions: TestSession[];
  onClose: () => void;
  onSelectSession: (sessionId: string) => void;
}

const ACCENT_CLASSES = [
  'text-[#0066FF] dark:text-[#00D2FF]',
  'text-[#059669] dark:text-[#10B981]',
  'text-[#D97706] dark:text-[#F59E0B]',
];

export const CompareSkisModal: React.FC<CompareSkisModalProps> = ({
  skiIds,
  allSkis,
  sessions,
  onClose,
  onSelectSession,
}) => {
  const { tx, term } = useI18n();
  const selectedSkis = useMemo(
    () =>
      skiIds
        .slice(0, 3)
        .map((id) => allSkis.find((s) => s.id === id))
        .filter((s): s is Ski => Boolean(s)),
    [skiIds, allSkis]
  );

  const authorityMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeFleetAuthority>[number]>();
    computeFleetAuthority(allSkis, sessions).forEach((m) => map.set(m.id, m));
    return map;
  }, [allSkis, sessions]);

  const h2h = useMemo(
    () => computeHeadToHead(selectedSkis, sessions),
    [selectedSkis, sessions]
  );

  if (selectedSkis.length < 2) return null;

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 px-6 py-4 bg-white dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.14em] text-[#0066FF] dark:text-[#00D2FF] font-bold">
              {tx('Sammenlign ski', 'Compare skis')}
            </p>
            <h2 className="font-display text-xl font-extrabold tracking-tight mt-0.5">
              {selectedSkis.map((s) => s.nickname || `#${s.id}`).join(' vs ')}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-center text-[#475569] dark:text-[#94A3B8] hover:text-[#0E1726] dark:hover:text-[#F1F5F9] cursor-pointer"
            aria-label={tx('Lukk sammenligningen', 'Close comparison')}
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Side-by-Side Scorecards */}
          <div
            className={`grid grid-cols-1 ${
              selectedSkis.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
            } gap-4`}
          >
            {selectedSkis.map((ski, idx) => {
              const auth = authorityMap.get(ski.id);
              const wins = h2h.pairwiseWins[ski.id] || 0;
              const avgDiff = h2h.avgDiffBySki[ski.id] || 0;
              const tempInfo = h2h.tempRangeBySki[ski.id];
              return (
                <div
                  key={ski.id}
                  className="p-4 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className={`font-display text-lg font-extrabold ${ACCENT_CLASSES[idx]}`}>
                        {ski.nickname || `#${ski.id}`}
                      </div>
                      <div className="text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
                        {ski.brand} · {ski.grind || tx('ukjent slip', 'unknown grind')} · {term(ski.construction)}
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="text-[10px] uppercase text-[#94A3B8]">{tx('Seire mot hverandre', 'Wins against each other')}</div>
                      <div className="text-lg font-extrabold tabular-nums inline-flex items-center gap-1">
                        <Trophy size={13} className="text-[#D97706]" />
                        {wins}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#1E293B] font-mono text-xs">
                    <div>
                      <div className="text-[10px] text-[#94A3B8]">{tx('Z', 'Z')}</div>
                      <div className="font-bold tabular-nums">
                        {auth ? auth.bayesianZ.toFixed(2) : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#94A3B8]">Elo</div>
                      <div className="font-bold tabular-nums">{auth?.elo ?? 1500}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#94A3B8]">{tx('Snitt bak', 'Average behind')}</div>
                      <div className="font-bold tabular-nums">+{Math.round(avgDiff)}cm</div>
                    </div>
                  </div>

                  {/* Thermal Window Bar (-22°C to +6°C) */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-mono text-[#475569] dark:text-[#94A3B8]">
                      <span className="inline-flex items-center gap-1">
                        <ThermometerSnowflake size={10} /> {tx('Temperaturområde', 'Temperature range')}
                      </span>
                      <span className="tabular-nums">
                        {tempInfo.sweetAvg !== null
                          ? tx(`Best ved ${tempInfo.sweetAvg.toFixed(1)} °C`, `Best at ${tempInfo.sweetAvg.toFixed(1)} °C`)
                          : `${tempInfo.min}°..${tempInfo.max}°C`}
                      </span>
                    </div>
                    <div className="relative h-2 rounded-full bg-[#E2E8F0] dark:bg-[#0B0F17] overflow-hidden">
                      {(() => {
                        const left = Math.max(0, Math.min(95, ((tempInfo.min + 22) / 28) * 100));
                        const right = Math.max(left + 5, Math.min(100, ((tempInfo.max + 22) / 28) * 100));
                        return (
                          <div
                            className="absolute top-0 bottom-0 rounded-full"
                            style={{
                              left: `${left}%`,
                              width: `${right - left}%`,
                              backgroundColor: idx === 0 ? '#0066FF' : idx === 1 ? '#10B981' : '#F59E0B',
                            }}
                          />
                        );
                      })()}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Overlaid Camber Curve Digital Twin */}
          <div className="space-y-2">
            <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-[#475569] dark:text-[#94A3B8]">
              {tx('Spenn og trykksoner lagt oppå hverandre', 'Camber and pressure zones overlaid')}
            </h3>
            <CamberCurveSvg skis={selectedSkis} height={200} />
          </div>

          {/* Shared Sessions Head-to-Head Ledger */}
          <div className="space-y-2">
            <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-[#475569] dark:text-[#94A3B8]">
              {tx('Tester der de møttes (', 'Tests where they met (')}{h2h.sharedSessions.length})
            </h3>
            {h2h.sharedSessions.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-center text-sm text-[#475569] dark:text-[#94A3B8]">
                {tx('Disse skiene har ikke vært i samme test ennå. Logg en test med dem for et sikkert svar.', 'These skis have not been in the same test yet. Log a test with them for a reliable answer.')}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#1E293B]">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="bg-[#F7F9FC] dark:bg-[#161F30] border-b border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8]">
                      <th className="py-2.5 px-3">{tx('Dato', 'Date')}</th>
                      <th className="py-2.5 px-3">{tx('Sted', 'Venue')}</th>
                      <th className="py-2.5 px-3">{tx('Luft', 'Air')}</th>
                      {selectedSkis.map((ski, idx) => (
                        <th key={ski.id} className={`py-2.5 px-3 font-bold ${ACCENT_CLASSES[idx]}`}>
                          {ski.nickname || `#${ski.id}`}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                    {h2h.sharedSessions.map((m) => {
                      const rankEntries = Object.values(m.ranks) as Array<{
                        rank: number;
                        diffCm: number;
                      }>;
                      const bestRank = Math.min(...rankEntries.map((r) => r.rank));
                      return (
                        <tr
                          key={m.sessionId}
                          onClick={() => {
                            onClose();
                            onSelectSession(m.sessionId);
                          }}
                          className="hover:bg-[#F7F9FC] dark:hover:bg-[#161F30]/70 cursor-pointer"
                        >
                          <td className="py-2.5 px-3 tabular-nums">{m.date}</td>
                          <td className="py-2.5 px-3 font-sans font-semibold text-[#0E1726] dark:text-[#F1F5F9]">
                            {m.location}
                          </td>
                          <td className="py-2.5 px-3 tabular-nums">
                            {m.airTemp !== null ? `${m.airTemp}°C` : '—'}
                          </td>
                          {selectedSkis.map((ski) => {
                            const r = m.ranks[ski.id];
                            if (!r) {
                              return (
                                <td key={ski.id} className="py-2.5 px-3 text-[#94A3B8]">
                                  —
                                </td>
                              );
                            }
                            const isBest = r.rank === bestRank;
                            return (
                              <td
                                key={ski.id}
                                className={`py-2.5 px-3 tabular-nums ${
                                  isBest
                                    ? 'font-extrabold text-[#059669] dark:text-[#10B981]'
                                    : 'text-[#475569] dark:text-[#94A3B8]'
                                }`}
                              >
                                P{r.rank} ({r.diffCm === 0 ? '0cm' : `+${r.diffCm}cm`})
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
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

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Minus, Plus, Trophy, X } from 'lucide-react';
import {
  knockoutResults,
  knockoutRounds,
  setRunWinner,
  type KnockoutState,
} from '../src/lib/knockout';
import { useI18n } from '../src/lib/i18n';
import { ScrollRuler } from './ScrollRuler';

interface DuelModeProps {
  state: KnockoutState;
  /** How a pair or product is shown, by its id in the slots. */
  describe: (id: string) => { title: string; detail: string };
  onChange: (state: KnockoutState) => void;
  onClose: () => void;
  /** Shown with the result, before saving. */
  conditions: React.ReactNode;
  onSave: () => void;
  saving: boolean;
  error?: string;
}

const MAX_GAP_CM = 500;
/** The gap that puts the slower pair at the bottom of its lane. */
const FULL_LANE_CM = 120;

/** One duel at a time on the whole screen: tap the winner, drag the gap, go on. */
export const DuelMode: React.FC<DuelModeProps> = ({
  state,
  describe,
  onChange,
  onClose,
  conditions,
  onSave,
  saving,
  error,
}) => {
  const { tx } = useI18n();
  const rounds = knockoutRounds(state);
  const duels = rounds.flat();
  const standings = knockoutResults(state);
  const [openIndex, setOpenIndex] = useState(() => {
    const next = duels.findIndex((d) => !d.winner);
    return next < 0 ? duels.length : next;
  });
  const showResult = openIndex >= duels.length && !!standings;
  const index = Math.min(openIndex, duels.length - 1);
  const duel = duels[index];
  const round = rounds.findIndex((r) => r.includes(duel));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const roundName = () => {
    const runs = rounds[round].length;
    if (round === rounds.length - 1) return tx('Finale', 'Final');
    if (round === rounds.length - 2 && runs === 2) return tx('Semifinale', 'Semifinal');
    if (round === rounds.length - 3 && runs === 4) return tx('Kvartfinale', 'Quarterfinal');
    return tx(`Runde ${round + 1}`, `Round ${round + 1}`);
  };

  const setGap = (cm: number) =>
    onChange({ ...state, gaps: { ...state.gaps, [duel.id]: Math.min(MAX_GAP_CM, Math.max(0, cm)) } });

  const pickWinner = (id: string) => {
    navigator.vibrate?.(20);
    onChange(setRunWinner(state, duel.id, id));
  };

  const goOn = () => {
    const next = duels.findIndex((d, i) => i > index && !d.winner);
    const earlier = duels.findIndex((d) => !d.winner);
    setOpenIndex(next >= 0 ? next : earlier >= 0 ? earlier : duels.length);
  };

  const lane = (id: string) => {
    const { title, detail } = describe(id);
    const won = duel.winner === id;
    const behind = duel.winner && !won ? Math.min(duel.gapCm / FULL_LANE_CM, 1) : 0;
    return (
      <button
        key={id}
        type="button"
        aria-pressed={won}
        aria-label={tx(`${title} vant`, `${title} won`)}
        onClick={() => pickWinner(id)}
        className={`relative min-w-0 rounded-2xl border-2 overflow-hidden cursor-pointer transition-colors ${
          won
            ? 'border-[#059669] bg-[#059669]/10 dark:border-[#10B981]'
            : 'border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#111827]'
        }`}
      >
        {/* The two grooves of a ski track */}
        <span aria-hidden="true" className="absolute inset-y-0 left-1/3 w-1.5 -ml-1 bg-[#E2E8F0] dark:bg-[#1E293B]" />
        <span aria-hidden="true" className="absolute inset-y-0 right-1/3 w-1.5 -mr-1 bg-[#E2E8F0] dark:bg-[#1E293B]" />
        <span
          className="absolute inset-x-2 top-2 bottom-2 flex flex-col pointer-events-none"
          style={{ justifyContent: duel.winner ? 'flex-start' : 'center' }}
        >
          <span aria-hidden="true" style={{ flexGrow: behind, transition: 'flex-grow 90ms linear' }} />
          <span
            className={`shrink-0 rounded-xl px-2 py-3 text-center ${
              won ? 'bg-[#059669] text-white' : 'bg-[#0E1726] text-white dark:bg-[#F1F5F9] dark:text-[#0E1726]'
            }`}
          >
            <span className="block font-display text-2xl font-extrabold leading-tight break-words line-clamp-3">{title}</span>
            {detail && <span className="mt-1 block text-sm leading-snug line-clamp-2">{detail}</span>}
          </span>
          <span aria-hidden="true" style={{ flexGrow: duel.winner ? 1 - behind : 0 }} />
        </span>
      </button>
    );
  };

  const squareButton =
    'h-14 w-14 shrink-0 rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#111827] inline-flex items-center justify-center cursor-pointer';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tx('Dueller', 'Duels')}
      className="no-print fixed inset-0 z-[70] flex flex-col bg-[#F7F9FC] dark:bg-[#0B0F17] text-[#0E1726] dark:text-[#F1F5F9] pt-safe pb-safe"
    >
      <div className="w-full max-w-xl mx-auto flex-1 min-h-0 flex flex-col px-4 py-3 gap-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold leading-tight">
              {showResult ? tx('Resultat', 'Result') : roundName()}
            </h2>
            {!showResult && (
              <p className="text-sm">
                {tx(`Duell ${index + 1} av ${duels.length}`, `Duel ${index + 1} of ${duels.length}`)}
              </p>
            )}
          </div>
          <button type="button" onClick={onClose} aria-label={tx('Lukk duellene', 'Close the duels')} className={squareButton}>
            <X size={22} />
          </button>
        </div>

        {/* One mark for each duel, to go back and correct */}
        <div className="flex gap-1.5">
          {duels.map((d, i) => (
            <button
              key={d.id}
              type="button"
              disabled={!d.a || !d.b}
              aria-label={tx(`Gå til duell ${i + 1}`, `Go to duel ${i + 1}`)}
              aria-current={!showResult && i === index ? 'step' : undefined}
              onClick={() => setOpenIndex(i)}
              className="flex-1 h-8 flex items-center cursor-pointer disabled:cursor-default"
            >
              <span
                className={`w-full rounded-full ${!showResult && i === index ? 'h-3' : 'h-1.5'} ${
                  d.winner ? 'bg-[#059669]' : !showResult && i === index ? 'bg-[#0066FF] dark:bg-[#00D2FF]' : 'bg-[#CBD5E1] dark:bg-[#334155]'
                }`}
              />
            </button>
          ))}
        </div>

        {showResult ? (
          <>
            <div className="flex-1 min-h-0 overflow-y-auto space-y-5">
              <ol className="rounded-2xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                {standings!.map((r) => {
                  const { title, detail } = describe(r.ski_id!);
                  return (
                    <li key={r.ski_id} className="px-4 py-3 flex items-center gap-3">
                      <span className="w-7 text-center text-lg font-extrabold tabular-nums">
                        {r.rank === 1 ? <Trophy size={22} className="text-[#059669]" /> : r.rank}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold truncate">{title}</span>
                        {detail && <span className="block text-sm truncate">{detail}</span>}
                      </span>
                      <span className="font-bold tabular-nums whitespace-nowrap">
                        {r.rank === 1 ? tx('Vinner', 'Winner') : `+${r.diff_cm} cm`}
                      </span>
                    </li>
                  );
                })}
              </ol>
              {conditions}
            </div>
            {error && <p role="alert" className="text-sm font-semibold text-red-600 dark:text-red-400">{error}</p>}
            <button
              type="button"
              onClick={onSave}
              disabled={saving}
              className="h-14 shrink-0 rounded-2xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-lg font-bold cursor-pointer disabled:opacity-50"
            >
              {tx('Lagre testen', 'Save the test')}
            </button>
          </>
        ) : (
          <>
            <div className="flex-1 min-h-0 grid grid-cols-2 gap-3">{[duel.a, duel.b].map(lane)}</div>
            {duel.winner ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <button type="button" onClick={() => setGap(duel.gapCm - 1)} aria-label={tx('1 cm mindre', '1 cm less')} className={squareButton}>
                    <Minus size={20} />
                  </button>
                  <p className="text-center">
                    <span className="block text-sm">{describe(duel.winner).title} {tx('vant med', 'won by')}</span>
                    <strong className="font-display text-4xl font-extrabold tabular-nums">{duel.gapCm} cm</strong>
                  </p>
                  <button type="button" onClick={() => setGap(duel.gapCm + 1)} aria-label={tx('1 cm mer', '1 cm more')} className={squareButton}>
                    <Plus size={20} />
                  </button>
                </div>
                <ScrollRuler
                  key={duel.id}
                  min={0}
                  max={MAX_GAP_CM}
                  value={duel.gapCm}
                  label={tx('Avstand i cm', 'Gap in cm')}
                  unit="cm"
                  onChange={setGap}
                />
                <button
                  type="button"
                  onClick={goOn}
                  className="h-14 shrink-0 rounded-2xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-lg font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {duels.every((d) => d.winner) ? tx('Se resultatet', 'See the result') : tx('Neste duell', 'Next duel')}
                  <ArrowRight size={20} />
                </button>
              </>
            ) : (
              <p className="py-5 text-center text-lg font-bold">{tx('Trykk på paret som vant', 'Tap the pair that won')}</p>
            )}
          </>
        )}
      </div>
    </div>,
    document.body
  );
};

import React, { useState } from 'react';
import { Check, Undo2 } from 'lucide-react';
import type { Ski } from '../types';
import { useI18n } from '../src/lib/i18n';
import { soloResult, soloRunsPlanned, soloSkiAt, type SoloResult, type SoloTest } from '../src/lib/soloTest';
import { Badge } from './Badge';
import { Card } from './Card';

const MAX_PAIRS = 6;

interface SoloTestPanelProps {
  skis: Ski[];
  test: SoloTest;
  onChange: (test: SoloTest) => void;
  onUseResult: (result: SoloResult, runsPerPair: number) => void;
}

export const SoloTestPanel: React.FC<SoloTestPanelProps> = ({ skis, test, onChange, onUseResult }) => {
  const { lang, tx } = useI18n();
  const [input, setInput] = useState('');
  // Set when the user asks for more runs after a finished result
  const [wantsMore, setWantsMore] = useState(false);

  const { skiIds, lengths } = test;
  const started = lengths.length > 0;
  const result = soloResult(test);
  const showRun = skiIds.length >= 2 && (!result || wantsMore);
  const planned = soloRunsPlanned(result && wantsMore ? { skiIds, lengths: [...lengths, 0] } : test);
  const length = Number(input.replace(',', '.'));
  const valid = input.trim() !== '' && Number.isFinite(length) && length > 0 && length < 1000;

  const name = (id: string) => skis.find((s) => s.id === id)?.nickname || `#${id}`;
  const metres = (m: number) =>
    m.toLocaleString(lang === 'no' ? 'nb-NO' : 'en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 2 });

  const toggleSki = (id: string) =>
    onChange({
      lengths: [],
      skiIds: skiIds.includes(id) ? skiIds.filter((x) => x !== id) : [...skiIds, id].slice(0, MAX_PAIRS),
    });

  const addRun = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    onChange({ skiIds, lengths: [...lengths, length] });
    setInput('');
    setWantsMore(false);
    if (navigator.vibrate) navigator.vibrate(12);
  };

  const undo = () => {
    setInput(String(lengths[lengths.length - 1]).replace('.', lang === 'no' ? ',' : '.'));
    setWantsMore(false);
    onChange({ skiIds, lengths: lengths.slice(0, -1) });
  };

  return (
    <Card
      title={tx('Test alene', 'Test alone')}
      subtitle={tx(
        'Start fra samme merke hver gang og mål hvor langt skiene glir. Appen bestemmer rekkefølgen.',
        'Start from the same mark every time and measure how far the skis glide. The app sets the order.'
      )}
    >
      <div className="space-y-6">
        {!started && (
          <div>
            <p className="text-sm font-semibold mb-2">
              {tx(`Velg to til ${MAX_PAIRS} par`, `Pick two to ${MAX_PAIRS} pairs`)}
            </p>
            <div className="flex flex-wrap gap-2">
              {skis
                .filter((s) => s.is_active)
                .map((s) => {
                  const chosen = skiIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={chosen}
                      disabled={!chosen && skiIds.length >= MAX_PAIRS}
                      onClick={() => toggleSki(s.id)}
                      className={`h-11 px-4 rounded-lg border text-sm font-bold cursor-pointer disabled:opacity-40 ${
                        chosen
                          ? 'bg-[#0066FF] text-white border-transparent'
                          : 'border-[#E2E8F0] dark:border-[#1E293B]'
                      }`}
                    >
                      {name(s.id)}
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        {showRun && (
          <form onSubmit={addRun} className="space-y-4">
            <div>
              <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
                {tx(`Drag ${lengths.length + 1} av ${planned}`, `Run ${lengths.length + 1} of ${planned}`)}
              </p>
              <p className="font-display text-5xl font-extrabold tracking-tight text-[#0066FF] dark:text-[#00D2FF] truncate">
                {name(soloSkiAt(skiIds, lengths.length))}
              </p>
            </div>
            <div className="flex gap-2">
              <label className="flex-1 relative">
                <span className="sr-only">{tx('Glidlengde i meter', 'Glide length in metres')}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={tx('Glidlengde', 'Glide length')}
                  className="w-full h-14 pl-4 pr-10 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xl font-bold"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2">m</span>
              </label>
              <button
                type="submit"
                disabled={!valid}
                className="h-14 px-6 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-40"
              >
                <Check size={18} /> {tx('Neste', 'Next')}
              </button>
            </div>
          </form>
        )}

        {result && !wantsMore && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={result.clear ? 'success' : 'warning'}>
                {result.clear ? tx('Klar vinner', 'Clear winner') : tx('For jevnt', 'Too close')}
              </Badge>
              {!result.clear && (
                <span className="text-sm">
                  {tx('Forskjellen er ikke større enn variasjonen mellom dragene.', 'The gap is no larger than the variation between runs.')}
                </span>
              )}
            </div>
            <ol className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
              {result.standings.map((s) => (
                <li key={s.ski_id} className="py-2.5 flex items-baseline justify-between gap-3">
                  <span className="font-bold truncate">
                    {s.rank}. {name(s.ski_id)}
                  </span>
                  <span className="text-sm tabular-nums whitespace-nowrap">
                    {metres(s.averageM)} m
                    {s.diff_cm > 0 && <strong className="ml-3">+{s.diff_cm} cm</strong>}
                  </span>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onUseResult(result, lengths.length / skiIds.length)}
                className="h-12 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-bold cursor-pointer"
              >
                {tx('Bruk som testresultat', 'Use as test results')}
              </button>
              <button
                type="button"
                onClick={() => setWantsMore(true)}
                className="h-12 px-5 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] text-sm font-bold cursor-pointer"
              >
                {tx('Ta to runder til', 'Do two more rounds')}
              </button>
            </div>
          </div>
        )}

        {started && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={undo}
              className="h-11 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Undo2 size={15} /> {tx('Rett siste drag', 'Correct the last run')}
            </button>
          </div>
        )}
      </div>
    </Card>
  );
};

import React, { useState } from 'react';
import { Check, Undo2 } from 'lucide-react';
import type { Ski } from '../types';
import { useI18n } from '../src/lib/i18n';
import { isBalanced, soloIdAt, soloResult, soloRunsPlanned, type SoloResult, type SoloTest } from '../src/lib/soloTest';
import { Badge } from './Badge';
import { Card } from './Card';

const MAX_PAIRS = 6;

const CATEGORIES = ['Structure', 'Paraffin', 'Topping', 'Other'] as const;

interface SoloTestPanelProps {
  skis: Ski[];
  test: SoloTest;
  /** Quick choices for the chosen product category. */
  presets: string[];
  onChange: (test: SoloTest) => void;
  onUseResult: (result: SoloResult) => void;
}

const optionClass = (chosen: boolean) =>
  `min-h-11 px-4 py-2 rounded-lg border text-sm font-bold cursor-pointer disabled:opacity-40 ${
    chosen ? 'bg-[#0066FF] text-white border-transparent' : 'border-[#E2E8F0] dark:border-[#1E293B]'
  }`;

export const SoloTestPanel: React.FC<SoloTestPanelProps> = ({ skis, test, presets, onChange, onUseResult }) => {
  const { lang, tx } = useI18n();
  const [input, setInput] = useState('');
  const [productInput, setProductInput] = useState('');
  // Set when the user asks for more runs after a finished result
  const [wantsMore, setWantsMore] = useState(false);

  const { ids, lengths, category, before } = test;
  const started = lengths.length > 0 || !!before?.length;
  // The zero test runs until it is balanced; the first run with products on ends it for good
  const inZeroTest = !!before && lengths.length === 0 && !isBalanced(ids, before.length);
  const zeroJustDone = !!before && lengths.length === 0 && isBalanced(ids, before.length);
  const runs = inZeroTest ? before : lengths;
  const result = soloResult(test);
  const showRun = ids.length >= 2 && (!result || wantsMore);
  const planned = soloRunsPlanned(ids, runs.length + (result && wantsMore ? 1 : 0));
  const length = Number(input.replace(',', '.'));
  const valid = input.trim() !== '' && Number.isFinite(length) && length > 0 && length < 1000;

  const name = (id: string) => (category ? id : skis.find((s) => s.id === id)?.nickname || `#${id}`);
  const skiNumber = (id: string) => `${tx('Ski', 'Ski')} ${ids.indexOf(id) + 1}`;
  const metres = (m: number) =>
    m.toLocaleString(lang === 'no' ? 'nb-NO' : 'en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  const categoryNames = {
    Structure: tx('Struktur', 'Structure'),
    Paraffin: tx('Glider', 'Glide wax'),
    Topping: 'Topping',
    Other: tx('Annet', 'Other'),
  };

  const toggle = (id: string) =>
    onChange({
      ...test,
      ids: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].slice(0, MAX_PAIRS),
    });

  const addProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const product = productInput.trim();
    if (!product) return;
    if (!ids.includes(product)) toggle(product);
    setProductInput('');
  };

  const addRun = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    onChange(inZeroTest ? { ...test, before: [...before, length] } : { ...test, lengths: [...lengths, length] });
    setInput('');
    setWantsMore(false);
    if (navigator.vibrate) navigator.vibrate(12);
  };

  const undo = () => {
    const inBefore = lengths.length === 0;
    const from = inBefore ? before ?? [] : lengths;
    setInput(String(from[from.length - 1]).replace('.', lang === 'no' ? ',' : '.'));
    setWantsMore(false);
    onChange(inBefore ? { ...test, before: from.slice(0, -1) } : { ...test, lengths: from.slice(0, -1) });
  };

  const currentId = showRun ? soloIdAt(ids, runs.length) : '';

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
          <>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={!category}
                onClick={() => onChange({ ids: [], lengths: [] })}
                className={optionClass(!category)}
              >
                {tx('Skipar', 'Ski pairs')}
              </button>
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={category === c}
                  onClick={() => onChange({ ids: [], lengths: [], category: c, before: [] })}
                  className={optionClass(category === c)}
                >
                  {categoryNames[c]}
                </button>
              ))}
            </div>

            <div>
              <p className="text-sm font-semibold mb-2">
                {category
                  ? tx(`Velg to til ${MAX_PAIRS} å teste. Du trenger ett par ski til hver.`, `Pick two to ${MAX_PAIRS} to test. You need one pair of skis for each.`)
                  : tx(`Velg to til ${MAX_PAIRS} par`, `Pick two to ${MAX_PAIRS} pairs`)}
              </p>
              <div className="flex flex-wrap gap-2">
                {(category
                  ? [...new Set([...ids, ...presets])]
                  : skis.filter((s) => s.is_active).map((s) => s.id)
                ).map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={ids.includes(id)}
                    disabled={!ids.includes(id) && ids.length >= MAX_PAIRS}
                    onClick={() => toggle(id)}
                    className={optionClass(ids.includes(id))}
                  >
                    {name(id)}
                  </button>
                ))}
              </div>
              {category && (
                <form onSubmit={addProduct} className="mt-3 flex gap-2">
                  <input
                    type="text"
                    maxLength={80}
                    value={productInput}
                    onChange={(e) => setProductInput(e.target.value)}
                    aria-label={tx('Navn på smøring eller struktur', 'Name of wax or structure')}
                    placeholder={tx('Skriv et annet navn', 'Type another name')}
                    className="flex-1 min-w-0 h-11 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]"
                  />
                  <button
                    type="submit"
                    disabled={!productInput.trim() || ids.length >= MAX_PAIRS}
                    className={optionClass(false)}
                  >
                    {tx('Legg til', 'Add')}
                  </button>
                </form>
              )}
            </div>

            {category && (
              <label className="flex items-start gap-3 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!before}
                  onChange={(e) => onChange({ ...test, before: e.target.checked ? [] : undefined })}
                  className="mt-0.5 h-5 w-5 shrink-0"
                />
                <span>
                  <strong className="block">{tx('Ta en nulltest først', 'Do a zero test first')}</strong>
                  {tx(
                    'Mål skiene før du legger på noe. Appen trekker fra forskjellen de hadde fra før.',
                    'Measure the skis before anything goes on. The app takes away the difference they already had.'
                  )}
                </span>
              </label>
            )}
          </>
        )}

        {category && ids.length >= 2 && (!result || wantsMore) && (
          <div className="text-sm">
            <p className="font-semibold">
              {inZeroTest
                ? tx('Nulltest: merk skiene med nummer, og ikke legg på noe ennå.', 'Zero test: number the skis, and put nothing on yet.')
                : zeroJustDone
                ? tx('Nulltesten er ferdig. Legg dette på skiene nå:', 'The zero test is done. Put these on the skis now:')
                : tx('Dette er på skiene:', 'On the skis:')}
            </p>
            {!inZeroTest && (
              <ol className="mt-1">
                {ids.map((id) => (
                  <li key={id}>
                    {skiNumber(id)}: <strong>{id}</strong>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}

        {showRun && (
          <form onSubmit={addRun} className="space-y-4">
            <div>
              <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
                {tx(`Drag ${runs.length + 1} av ${planned}`, `Run ${runs.length + 1} of ${planned}`)}
              </p>
              <p className="font-display text-5xl font-extrabold tracking-tight text-[#0066FF] dark:text-[#00D2FF] truncate">
                {category ? skiNumber(currentId) : name(currentId)}
              </p>
              {category && !inZeroTest && <p className="mt-1 font-semibold">{currentId}</p>}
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
            {before && (
              <p className="text-sm">
                {tx('Forskjellen fra nulltesten er trukket fra.', 'The difference from the zero test is taken away.')}
              </p>
            )}
            <ol className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
              {result.standings.map((s) => (
                <li key={s.id} className="py-2.5 flex items-baseline justify-between gap-3">
                  <span className="font-bold truncate">
                    {s.rank}. {name(s.id)}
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
                onClick={() => onUseResult(result)}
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

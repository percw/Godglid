import React, { useMemo, useState } from 'react';
import type { Ski, TestSession } from '../types';
import { recommendAcross, sessionTemp } from '../src/lib/recommend';
import { useI18n } from '../src/lib/i18n';
import { Card } from './Card';

interface GroupRankingProps {
  /** Everyone's pairs and tests, also when the rest of the page shows one person. */
  skis: Ski[];
  sessions: TestSession[];
}

const TEMPERATURES = [-15, -10, -5, -2, 0, 3];

/** Which brands and grinds win when friends test against each other. */
export const GroupRanking: React.FC<GroupRankingProps> = ({ skis, sessions }) => {
  const { tx } = useI18n();
  const [by, setBy] = useState<'brand' | 'grind'>('brand');
  const [technique, setTechnique] = useState<Ski['technique']>('Skate');
  const [chosenTemp, setChosenTemp] = useState<number | null>(null);

  const temp = useMemo(() => {
    if (chosenTemp !== null) return chosenTemp;
    const latest = sessions.map(sessionTemp).find((t) => t !== null) ?? -5;
    return TEMPERATURES.reduce((a, b) => (Math.abs(b - latest!) < Math.abs(a - latest!) ? b : a));
  }, [chosenTemp, sessions]);

  const result = useMemo(
    () => recommendAcross(by, skis, sessions, technique, temp),
    [by, skis, sessions, technique, temp]
  );
  const hasAnything = useMemo(
    () =>
      (['brand', 'grind'] as const).some((kind) =>
        (['Skate', 'Classic'] as const).some((t) => recommendAcross(kind, skis, sessions, t, -5))
      ),
    [skis, sessions]
  );
  if (!hasAnything) return null;

  const best = result?.ranking[0];
  const widest = Math.max(1, ...(result?.ranking.map((c) => (best!.advantage - c.advantage)) ?? []));
  const degrees = (t: number) => `${t > 0 ? '+' : ''}${String(t).replace('-', '−')}°`;

  const choice = (label: string, active: boolean, onClick: () => void) => (
    <button
      key={label}
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`h-11 px-3.5 rounded-lg border text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
        active
          ? 'bg-[#0E1726] dark:bg-[#F1F5F9] text-white dark:text-[#0E1726] border-transparent'
          : 'border-[#E2E8F0] dark:border-[#1E293B]'
      }`}
    >
      {label}
    </button>
  );

  return (
    <Card
      title={tx('Merker og slip på tvers', 'Brands and grinds compared')}
      subtitle={tx('Fra alle testene der de møttes, uansett hvem som eier skiene.', 'From every test where they met, whoever owns the skis.')}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {choice(tx('Merke', 'Brand'), by === 'brand', () => setBy('brand'))}
          {choice(tx('Slip', 'Grind'), by === 'grind', () => setBy('grind'))}
          <span className="w-2" />
          {choice(tx('Skøyting', 'Skate'), technique === 'Skate', () => setTechnique('Skate'))}
          {choice(tx('Klassisk', 'Classic'), technique === 'Classic', () => setTechnique('Classic'))}
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {TEMPERATURES.map((t) => choice(degrees(t), t === temp, () => setChosenTemp(t)))}
        </div>

        {!result || !best ? (
          <p className="text-sm">
            {by === 'brand'
              ? tx('Test par av to forskjellige merker mot hverandre, så dukker de opp her.', 'Test pairs of two different brands against each other, and they appear here.')
              : tx('Test par med to forskjellige slip mot hverandre, så dukker de opp her.', 'Test pairs with two different grinds against each other, and they appear here.')}
          </p>
        ) : (
          <>
            <p className="text-sm font-semibold">
              {result.certainty === 'unsure'
                ? tx(
                    `${best.id} ligger først på ${degrees(temp)}, men det er for lite testet til å stole på det.`,
                    `${best.id} is ahead at ${degrees(temp)}, but there are too few tests to trust it.`
                  )
                : result.certainty === 'likely'
                ? tx(`${best.id} ser best ut på ${degrees(temp)}.`, `${best.id} looks best at ${degrees(temp)}.`)
                : tx(`${best.id} er best på ${degrees(temp)}.`, `${best.id} is best at ${degrees(temp)}.`)}
            </p>
            <ol className="space-y-3">
              {result.ranking.slice(0, 8).map((c, i) => {
                const behind = best.advantage - c.advantage;
                return (
                  <li key={c.id}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-bold truncate">
                        {i + 1}. {c.id}
                      </span>
                      <span className="font-bold tabular-nums whitespace-nowrap">
                        {i === 0 ? tx('Best', 'Best') : tx(`${Math.round(behind)} cm bak`, `${Math.round(behind)} cm behind`)}
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B]">
                      <div
                        className={`h-2 rounded-full ${i === 0 ? 'bg-[#059669]' : 'bg-[#0066FF] dark:bg-[#00D2FF]'}`}
                        style={{ width: `${100 - 80 * (behind / widest)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-[#475569] dark:text-[#94A3B8]">
                      {tx(
                        `${c.pairs} par, ${c.tests} ${c.tests === 1 ? 'test' : 'tester'}`,
                        `${c.pairs} ${c.pairs === 1 ? 'pair' : 'pairs'}, ${c.tests} ${c.tests === 1 ? 'test' : 'tests'}`
                      )}
                    </p>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
    </Card>
  );
};

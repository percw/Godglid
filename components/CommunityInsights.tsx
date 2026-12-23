import React, { useMemo, useState } from 'react';
import { FlaskConical, Smartphone, Users } from 'lucide-react';
import type { CommunityTest } from '../types';
import { loadOwnReferenceTests, type LocalText, type Measure } from '../src/lib/comparability';
import {
  buildInsight,
  CONDITIONS,
  findReversals,
  fromCommunity,
  fromReference,
  NEEDED,
  TOPICS,
  wantedTest,
  type Condition,
  type EvidenceTest,
  type Insight,
  type Level,
  type Origin,
  type Topic,
} from '../src/lib/evidence';
import { OPEN_TESTS } from '../src/lib/openTests';
import { useI18n } from '../src/lib/i18n';
import { Badge } from './Badge';
import { Card } from './Card';

interface CommunityInsightsProps {
  /** Tests shared by users. Empty until the user has shared one. */
  tests: CommunityTest[];
  /** Shared tests the user cannot see yet. */
  lockedCount: number;
  onStartTest: (topic: Topic, names: string[]) => void;
  onOpenMethod: () => void;
}

const MUTED = 'text-[#475569] dark:text-[#94A3B8]';
const LINK = 'text-[#0066FF] dark:text-[#00D2FF] font-semibold underline underline-offset-2';

const LEVEL_STYLE: Record<Level, string> = {
  none: 'border-dashed border-[#94A3B8]',
  thin: 'border-[#D97706]/50 bg-[#D97706]/10',
  even: 'border-[#0066FF]/40 bg-[#0066FF]/10 dark:border-[#00D2FF]/40 dark:bg-[#00D2FF]/10',
  likely: 'border-[#059669]/50 bg-[#059669]/10',
  clear: 'border-[#059669] bg-[#059669]/25',
};

const ORIGIN_ICON: Record<Origin, typeof Users> = { shared: Users, published: FlaskConical, device: Smartphone };

/** What everyone's tests and published studies show together, and which tests are missing. */
export const CommunityInsights: React.FC<CommunityInsightsProps> = ({ tests, lockedCount, onStartTest, onOpenMethod }) => {
  const { lang, tx, term } = useI18n();
  const local = (text: string | LocalText) => (typeof text === 'string' ? text : text[lang]);
  const number = (value: number) =>
    value.toLocaleString(lang === 'no' ? 'nb-NO' : 'en-GB', { maximumFractionDigits: 1 });

  const evidence = useMemo<EvidenceTest[]>(
    () =>
      [
        ...tests.map(fromCommunity),
        ...loadOwnReferenceTests().map((t) => fromReference(t, 'device')),
        ...OPEN_TESTS.map((t) => fromReference(t, 'published')),
      ].filter((t): t is EvidenceTest => t !== null),
    [tests]
  );
  const map = useMemo(
    () => TOPICS.map((topic) => ({ topic, cells: CONDITIONS.map((condition) => buildInsight(evidence, topic, condition)) })),
    [evidence]
  );
  const [chosen, setChosen] = useState<{ topic: Topic; condition: Condition } | null>(null);
  const strongest = useMemo(() => {
    const rank: Level[] = ['none', 'thin', 'even', 'likely', 'clear'];
    return map
      .flatMap((row) => row.cells)
      .reduce((a, b) =>
        rank.indexOf(b.level) > rank.indexOf(a.level) || (b.level === a.level && b.tests.length > a.tests.length) ? b : a
      );
  }, [map]);
  const insight = chosen
    ? map.find((row) => row.topic === chosen.topic)!.cells.find((cell) => cell.condition === chosen.condition)!
    : strongest;
  const wanted = useMemo(() => wantedTest(evidence, insight), [evidence, insight]);
  const reversals = useMemo(() => findReversals(evidence, insight.topic).slice(0, 1), [evidence, insight.topic]);

  const range: Record<Condition, string> = { cold: tx('−8° og kaldere', '−8° and colder'), middle: tx('−8° til −1°', '−8° to −1°'), warm: tx('Over −1°', 'Above −1°') };
  const at: Record<Condition, string> = {
    cold: tx('på −8° og kaldere', 'at −8° and colder'),
    middle: tx('mellom −8° og −1°', 'between −8° and −1°'),
    warm: tx('over −1°', 'above −1°'),
  };
  const levelName: Record<Level, string> = {
    none: tx('Mangler', 'Missing'),
    thin: tx('For lite', 'Too little'),
    even: tx('Jevnt', 'Even'),
    likely: tx('Peker mot', 'Points to'),
    clear: tx('Tydelig', 'Clear'),
  };
  const originName: Record<Origin, string> = {
    shared: tx('Delt i GodGlid', 'Shared in GodGlid'),
    published: tx('Publisert studie', 'Published study'),
    device: tx('Bare på din enhet', 'Only on your device'),
  };
  const measureName: Record<Measure, string> = {
    cm: tx('Målt i cm', 'Measured in cm'),
    metres: tx('Målt i meter', 'Measured in metres'),
    seconds: tx('Målt i sekunder', 'Measured in seconds'),
    friction: tx('Målt friksjon', 'Measured friction'),
    score: tx('Karakter', 'Score'),
    rank: tx('Bare rekkefølge', 'Order only'),
  };
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const testCount = (n: number) => count(n, tx('test', 'test'), tx('tester', 'tests'));

  const headline = ({ level, ranking }: Insight): string => {
    const names = ranking.filter((c) => c.inTopGroup).map((c) => local(c.name));
    const best = ranking[0] && local(ranking[0].name);
    switch (level) {
      case 'none':
        return tx('Ingen har testet dette ennå', 'Nobody has tested this yet');
      case 'thin':
        return ranking.every((c) => c.wins + c.losses === 0)
          ? tx('Ingen forskjell funnet så langt', 'No difference found so far')
          : tx(`${best} ligger først, men det er for lite testet til å stole på`, `${best} is ahead, but there are too few tests to trust it`);
      case 'even':
        return names.length === 2
          ? tx(`${names[0]} og ${names[1]} er for jevne til å skille`, `${names[0]} and ${names[1]} are too close to call`)
          : tx(`${names.length} er for jevne til å skille`, `${names.length} are too close to call`);
      case 'likely':
        return tx(`Det meste peker mot ${best}`, `Most of it points to ${best}`);
      case 'clear':
        return tx(`${best} vinner tydelig`, `${best} clearly wins`);
    }
  };

  const basis = ({ tests: used }: Insight): string => {
    const of = (origin: Origin) => used.filter((t) => t.origin === origin);
    const shared = of('shared');
    const people = new Set(shared.map((t) => t.by)).size;
    return [
      shared.length > 0 && tx(`${testCount(shared.length)} fra ${count(people, 'person', 'personer')} i GodGlid`, `${testCount(shared.length)} by ${count(people, 'person', 'people')} in GodGlid`),
      of('published').length > 0 && count(of('published').length, tx('publisert test', 'published test'), tx('publiserte tester', 'published tests')),
      of('device').length > 0 && tx(`${testCount(of('device').length)} bare du ser`, `${testCount(of('device').length)} only you see`),
    ]
      .filter(Boolean)
      .join(' · ');
  };

  const behindText = (behind: { cm: number; tests: number }) =>
    behind.cm >= 0
      ? tx(`${number(behind.cm)} cm bak lederen (målt i ${testCount(behind.tests)})`, `${number(behind.cm)} cm behind the leader (measured in ${testCount(behind.tests)})`)
      : tx(`${number(-behind.cm)} cm foran lederen da de møttes (${testCount(behind.tests)})`, `${number(-behind.cm)} cm ahead of the leader when they met (${testCount(behind.tests)})`);

  return (
    <div className="space-y-4">
      <Card
        title={tx('Dette vet vi så langt', 'What we know so far')}
        subtitle={tx('Trykk på en rute for å se hva testene viser.', 'Tap a square to see what the tests show.')}
      >
        <div className="grid grid-cols-[4.5rem_repeat(3,minmax(0,1fr))] sm:grid-cols-[7rem_repeat(3,minmax(0,1fr))] gap-1.5 text-xs">
          <span />
          {CONDITIONS.map((condition) => (
            <span key={condition} className={`self-end text-center font-semibold ${MUTED}`}>
              {range[condition]}
            </span>
          ))}
          {map.map(({ topic, cells }) => (
            <React.Fragment key={topic}>
              <span className="self-center text-sm font-bold">{term(topic)}</span>
              {cells.map((cell) => {
                const active = cell === insight;
                return (
                  <button
                    key={cell.condition}
                    type="button"
                    aria-pressed={active}
                    aria-label={`${term(topic)} ${at[cell.condition]}: ${levelName[cell.level]}, ${testCount(cell.tests.length)}`}
                    onClick={() => setChosen({ topic, condition: cell.condition })}
                    className={`min-h-14 px-1 rounded-lg border flex flex-col items-center justify-center cursor-pointer ${LEVEL_STYLE[cell.level]} ${
                      active ? 'ring-2 ring-[#0E1726] dark:ring-[#F1F5F9]' : ''
                    }`}
                  >
                    <span className="font-bold">{levelName[cell.level]}</span>
                    <span className={`tabular-nums ${MUTED}`}>{testCount(cell.tests.length)}</span>
                  </button>
                );
              })}
            </React.Fragment>
          ))}
        </div>
        {lockedCount > 0 && (
          <p className={`mt-3 text-sm ${MUTED}`}>
            {tx(
              `${count(lockedCount, 'delt test', 'delte tester')} til teller med når du har delt én selv.`,
              `${count(lockedCount, 'more shared test counts', 'more shared tests count')} once you have shared one yourself.`
            )}
          </p>
        )}
      </Card>

      <Card>
        <p className={`text-sm font-semibold ${MUTED}`}>
          {term(insight.topic)} {at[insight.condition]}
        </p>
        <h2 className="mt-1 font-display text-xl font-extrabold tracking-tight">{headline(insight)}</h2>
        {insight.level !== 'none' && <p className={`mt-1 text-sm ${MUTED}`}>{basis(insight)}</p>}
        {insight.level === 'thin' && (
          <p className={`mt-1 text-sm ${MUTED}`}>
            {tx(
              `Vi trenger minst ${NEEDED} tester fra ${NEEDED} ulike kilder før vi peker på en vinner.`,
              `We need at least ${NEEDED} tests from ${NEEDED} different sources before we name a winner.`
            )}
          </p>
        )}
        {insight.level === 'likely' && (
          <p className={`mt-1 text-sm ${MUTED}`}>{tx('Det kan fortsatt være tilfeldig.', 'It may still be chance.')}</p>
        )}

        {insight.ranking.length > 0 && (
          <ol className="mt-4 divide-y divide-[#E2E8F0] dark:divide-[#1E293B] border-t border-[#E2E8F0] dark:border-[#1E293B]">
            {insight.ranking.slice(0, 10).map((c) => (
              <li key={c.key} className="py-2.5">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-bold min-w-0">{local(c.name)}</span>
                  <span className="tabular-nums whitespace-nowrap">
                    {[
                      c.wins > 0 && tx(`${c.wins} vunnet`, `${c.wins} won`),
                      c.ties > 0 && tx(`${c.ties} likt`, `${c.ties} tied`),
                      c.losses > 0 && tx(`${c.losses} tapt`, `${c.losses} lost`),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
                <p className={`text-xs ${MUTED}`}>
                  {[
                    tx(`${testCount(c.tests)}, ${count(c.sources, 'kilde', 'kilder')}`, `${testCount(c.tests)}, ${count(c.sources, 'source', 'sources')}`),
                    c.behind && behindText(c.behind),
                    insight.level !== 'thin' && !c.inTopGroup && tx('tydelig bak', 'clearly behind'),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </li>
            ))}
          </ol>
        )}
        {insight.ranking.length > 10 && (
          <p className={`text-xs ${MUTED}`}>{tx(`Og ${insight.ranking.length - 10} til.`, `And ${insight.ranking.length - 10} more.`)}</p>
        )}
        {insight.apart.length > 0 && (
          <div className="mt-3 text-sm space-y-1">
            <p className="font-bold">{tx('Har aldri møtt de over, så vi vet ikke hvem som er best:', 'Never met the ones above, so we do not know which is best:')}</p>
            {insight.apart.slice(0, 5).map((names) => (
              <p key={names.map(local).join()} className={MUTED}>
                {names.map(local).join(', ')}
              </p>
            ))}
          </div>
        )}
      </Card>

      {reversals.map((r) => (
        <Card key={`${local(r.a)}-${local(r.b)}`}>
          <h3 className="font-extrabold tracking-tight">{tx('Vinneren skifter med føret', 'The winner changes with the conditions')}</h3>
          <p className="mt-1 text-sm leading-relaxed">
            {tx(
              `${local(r.a)} slo ${local(r.b)} ${at[r.aWins]}, men tapte ${at[r.bWins]}. Det bygger på ${testCount(r.tests)}.`,
              `${local(r.a)} beat ${local(r.b)} ${at[r.aWins]}, but lost ${at[r.bWins]}. This rests on ${testCount(r.tests)}.`
            )}
          </p>
        </Card>
      ))}

      <Card>
        <h3 className="font-extrabold tracking-tight">{tx('Testen vi trenger mest her', 'The test we need most here')}</h3>
        <p className="mt-1 text-sm leading-relaxed">
          {!wanted
            ? insight.level === 'clear'
              ? tx('Her er svaret tydelig. Velg en rute med færre tester for å hjelpe mest.', 'The answer is clear here. Pick a square with fewer tests to help the most.')
              : tx(`Alt teller. Test to mot hverandre ${at[insight.condition]}, og del resultatet.`, `Anything counts. Test two against each other ${at[insight.condition]}, and share the result.`)
            : wanted.reason === 'untested'
            ? tx(
                `${local(wanted.a)} mot ${local(wanted.b)} er testet ${at[wanted.from!]}, men ingen har prøvd ${at[insight.condition]}.`,
                `${local(wanted.a)} against ${local(wanted.b)} was tested ${at[wanted.from!]}, but nobody has tried ${at[insight.condition]}.`
              )
            : wanted.reason === 'repeat'
            ? tx(
                `${local(wanted.a)} mot ${local(wanted.b)} en gang til, av noen andre. Da vet vi om resultatet holder.`,
                `${local(wanted.a)} against ${local(wanted.b)} once more, by someone else. Then we know if the result holds.`
              )
            : tx(
                `${local(wanted.a)} mot ${local(wanted.b)}. De er de vanskeligste å skille nå.`,
                `${local(wanted.a)} against ${local(wanted.b)}. They are the hardest to tell apart now.`
              )}
        </p>
        <button
          type="button"
          onClick={() => onStartTest(insight.topic, wanted ? [local(wanted.a), local(wanted.b)] : [])}
          className="mt-4 h-12 px-5 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white font-bold cursor-pointer"
        >
          {tx('Start en test', 'Start a test')}
        </button>
      </Card>

      {insight.tests.length > 0 && (
        <Card title={tx('Testene bak', 'The tests behind it')}>
          <ul className="space-y-3">
            {insight.tests.map((test) => {
              const Icon = ORIGIN_ICON[test.origin];
              return (
                <li
                  key={test.id}
                  className={`rounded-lg border p-3 ${
                    test.origin === 'shared' ? 'border-[#E2E8F0] dark:border-[#1E293B]' : 'border-dashed border-[#94A3B8]'
                  }`}
                >
                  <p className="text-sm font-bold">{local(test.title)}</p>
                  <p className={`text-xs break-words ${MUTED}`}>
                    {number(test.temp).replace('-', '−')} °C
                    {test.detail && ' · '}
                    {test.url && /^https?:\/\//.test(test.url) ? (
                      <a href={test.url} target="_blank" rel="noreferrer" className={LINK}>
                        {test.detail}
                      </a>
                    ) : (
                      test.detail
                    )}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge variant={test.origin === 'shared' ? 'success' : test.origin === 'published' ? 'primary' : 'outline'}>
                      <Icon size={12} className="mr-1" /> {originName[test.origin]}
                    </Badge>
                    <Badge>{measureName[test.measure]}</Badge>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <p className={`text-sm leading-relaxed ${MUTED}`}>
        {tx(
          'Vi sammenligner bare det som møttes i samme test. Hver person eller studie har én stemme per rute. Snøtypen er ikke skilt ut ennå, og folk kan ha delt mest av det de liker.',
          'We only compare what met in the same test. Each person or study has one vote per square. Snow type is not separated yet, and people may have shared mostly what they like.'
        )}
        <button type="button" onClick={onOpenMethod} className={`block min-h-11 cursor-pointer ${LINK}`}>
          {tx('Slik regner vi', 'How we calculate')}
        </button>
      </p>
    </div>
  );
};

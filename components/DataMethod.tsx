import React, { useMemo, useState } from 'react';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import {
  acrossTests,
  compareEntries,
  loadOwnReferenceTests,
  parseEntries,
  saveOwnReferenceTests,
  type ComparedEntry,
  type LocalText,
  type Measure,
  type ReferenceTest,
  type TestKind,
} from '../src/lib/comparability';
import { buildFindings } from '../src/lib/findings';
import { MORE_SOURCES, OPEN_TESTS } from '../src/lib/openTests';
import { useI18n } from '../src/lib/i18n';
import { Badge } from './Badge';
import { Card } from './Card';

const FIELD =
  'w-full min-h-11 px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#161F30] text-base';
const MUTED = 'text-[#475569] dark:text-[#94A3B8]';
const LINK = 'text-[#0066FF] dark:text-[#00D2FF] font-semibold underline underline-offset-2';

const KINDS: TestKind[] = ['Glide', 'Structure', 'Kick'];
const GLIDE_MEASURES: Measure[] = ['rank', 'cm', 'metres', 'seconds', 'friction', 'score'];
const KICK_MEASURES: Measure[] = ['rank', 'score'];

const Choice: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({ active, onClick, children }) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`h-11 px-3.5 rounded-lg border text-sm font-semibold cursor-pointer ${
      active
        ? 'bg-[#0E1726] dark:bg-[#F1F5F9] text-white dark:text-[#0E1726] border-transparent'
        : 'border-[#E2E8F0] dark:border-[#1E293B]'
    }`}
  >
    {children}
  </button>
);

const FINDINGS = buildFindings();

export const DataMethod: React.FC<{ onNewTest: () => void }> = ({ onNewTest }) => {
  const { lang, tx, term } = useI18n();
  const [own, setOwn] = useState<ReferenceTest[]>(loadOwnReferenceTests);
  const [kind, setKind] = useState<TestKind | 'All'>('All');
  const [adding, setAdding] = useState(false);
  const [storeFailed, setStoreFailed] = useState(false);

  const local = (text: string | LocalText) => (typeof text === 'string' ? text : text[lang]);
  const number = (value: number, digits = 0) =>
    value.toLocaleString(lang === 'no' ? 'nb-NO' : 'en-GB', { maximumFractionDigits: digits });
  const range = (low: number, high: number, digits = 0) => {
    const [a, b] = [number(low, digits), number(high, digits)];
    return a === b ? a : tx(`${a} til ${b}`, `${a} to ${b}`);
  };

  const shown = useMemo(
    () => [...own, ...OPEN_TESTS].filter((test) => kind === 'All' || test.kind === kind),
    [own, kind]
  );
  // Glide and grip are different qualities, so they are never averaged together
  const across = useMemo(() => (kind === 'All' ? [] : acrossTests(shown)), [shown, kind]);

  const store = (tests: ReferenceTest[]) => {
    setOwn(tests);
    setStoreFailed(!saveOwnReferenceTests(tests));
  };

  const behind = (row: ComparedEntry, allTied: boolean): string => {
    const { distance } = row;
    if (allTied) return tx('Likt', 'Tied');
    if (row.place === 1) return tx('Best', 'Best');
    if (!distance) return tx(`Nr. ${row.place}`, `No. ${row.place}`);
    if (distance.basis === 'measured') return tx(`${number(distance.low, 1)} cm bak`, `${number(distance.low, 1)} cm behind`);
    const cm = range(Math.round(distance.low / 10) * 10, Math.round(distance.high / 10) * 10);
    return tx(`ca. ${cm} cm bak`, `about ${cm} cm behind`);
  };

  const conditions = (test: ReferenceTest) =>
    [
      test.airTemp !== undefined && tx(`Luft ${number(test.airTemp, 1)} °C`, `Air ${number(test.airTemp, 1)} °C`),
      test.snowTemp !== undefined && tx(`Snø ${number(test.snowTemp, 1)} °C`, `Snow ${number(test.snowTemp, 1)} °C`),
      test.runs && tx(`${test.runs} kjøringer hver`, `${test.runs} runs each`),
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">{tx('Data og metode', 'Data and method')}</h1>
        <p className={`mt-1 text-sm max-w-2xl ${MUTED}`}>
          {tx(
            'Dette viser åpne tester så langt. Hvert funn har kilde, og du ser hva som gjør det usikkert.',
            'This is what open tests show so far. Every finding has a source, and you see what makes it uncertain.'
          )}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {FINDINGS.map((finding) => (
          <Card key={finding.testId}>
            <h2 className="text-lg font-extrabold tracking-tight">{local(finding.title)}</h2>
            <p className="mt-2 text-sm leading-relaxed">{local(finding.text)}</p>
            <p className={`mt-3 text-xs ${MUTED}`}>{local(finding.basis)}</p>
            <button
              type="button"
              onClick={() => {
                setKind('All');
                // Wait until a filtered-out test is back on the page
                setTimeout(() => document.getElementById(`test-${finding.testId}`)?.scrollIntoView({ behavior: 'smooth' }));
              }}
              className={`mt-1 min-h-11 text-sm cursor-pointer ${LINK}`}
            >
              {tx('Se tallene', 'See the numbers')}
            </button>
          </Card>
        ))}
      </div>

      <Card title={tx('Test det selv, så andre kan stole på det', 'Test it yourself, so others can trust it')}>
        <ol className="list-decimal pl-5 space-y-2 text-sm leading-relaxed max-w-2xl">
          <li>{tx('Nulltest først: kjør skiene med lik smøring, så du vet hvor ulike de er fra før.', 'Zero test first: run the skis with the same wax, so you know how different they already are.')}</li>
          <li>{tx('Endre bare én ting om gangen.', 'Change only one thing at a time.')}</li>
          <li>{tx('Kjør flere runder, og snu rekkefølgen annenhver gang. Da slår ikke endringer i snøen ut for ett par.', 'Run several rounds, and reverse the order every other time. Then changes in the snow do not favour one pair.')}</li>
          <li>{tx('Mål cm og hvor langt den beste gled. Da kan testen sammenlignes med andre.', 'Measure cm and how far the best one glided. Then the test can be compared with others.')}</li>
          <li>{tx('Skriv ned føret, og ta med tester som ble uavgjort.', 'Write down the conditions, and keep tests that ended in a tie.')}</li>
        </ol>
        <button
          type="button"
          onClick={onNewTest}
          className="mt-4 h-12 px-5 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white font-bold cursor-pointer"
        >
          {tx('Start en test', 'Start a test')}
        </button>
      </Card>

      <h2 className="font-display text-xl font-extrabold tracking-tight pt-2">{tx('Alle testene', 'All tests')}</h2>

      <div className="flex flex-wrap gap-2">
        {(['All', ...KINDS] as const).map((k) => (
          <Choice key={k} active={kind === k} onClick={() => setKind(k)}>
            {term(k)}
          </Choice>
        ))}
        <button
          type="button"
          onClick={() => setAdding((open) => !open)}
          aria-expanded={adding}
          className="h-11 px-3.5 rounded-lg border border-[#0066FF] dark:border-[#00D2FF] text-[#0066FF] dark:text-[#00D2FF] text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus size={16} /> {tx('Legg til test', 'Add a test')}
        </button>
      </div>

      {storeFailed && (
        <p role="alert" className="text-sm font-semibold text-red-600 dark:text-red-400">
          {tx('Enheten lot oss ikke lagre. Testen forsvinner når du lukker siden.', 'This device did not let us save. The test is lost when you close the page.')}
        </p>
      )}

      {adding && (
        <AddTest
          onAdd={(test) => {
            store([test, ...own]);
            setKind(test.kind);
            setAdding(false);
          }}
        />
      )}

      {across.length > 0 && (
        <Card
          title={tx('På tvers av testene', 'Across the tests')}
          subtitle={tx('Andel motstandere slått, i snitt. Bare det som er med i minst to tester.', 'Share of opponents beaten, on average. Only what took part in at least two tests.')}
        >
          <ol className="space-y-3">
            {across.map((item) => (
              <li key={local(item.name)}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-bold">{local(item.name)}</span>
                  <span className="tabular-nums whitespace-nowrap">
                    <strong>{number(item.beaten)} %</strong>{' '}
                    <span className={MUTED}>{tx(`av ${item.tests} tester`, `from ${item.tests} tests`)}</span>
                  </span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B]">
                  <div className="h-2 rounded-full bg-[#0066FF] dark:bg-[#00D2FF]" style={{ width: `${item.beaten}%` }} />
                </div>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {shown.length === 0 && (
        <p className="text-sm">
          {tx(
            'Vi har ikke funnet festetester som fritt kan gjengis her. Legg inn en selv, så ser bare du den.',
            'We have not found grip tests that may be reproduced here. Add one yourself, and only you will see it.'
          )}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2 items-start">
        {shown.map((test) => {
          const rows = compareEntries(test);
          const estimated = rows.some((row) => row.distance?.basis === 'estimated');
          const measured = rows.some((row) => row.distance?.basis === 'measured');
          const mine = own.some((t) => t.id === test.id);
          return (
            <div key={test.id} id={`test-${test.id}`} className="scroll-mt-20">
              <Card
                title={local(test.title)}
                subtitle={[term(test.kind), conditions(test)].filter(Boolean).join(' · ')}
                action={
                  <Badge variant={measured ? 'success' : estimated ? 'warning' : 'default'}>
                    {measured
                      ? tx('Målt avstand', 'Measured distance')
                      : estimated
                      ? tx('Anslått avstand', 'Estimated distance')
                      : tx('Bare rekkefølge', 'Order only')}
                  </Badge>
                }
              >
                <ol className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] -my-2">
                  {rows.map((row, i) => (
                    <li key={i} className="py-2.5">
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="font-bold min-w-0">
                          {rows.some((r) => r.place > 1) && `${row.place}. `}
                          {local(row.entry.name)}
                        </span>
                        <span className="font-bold tabular-nums text-right">{behind(row, rows.every((r) => r.place === 1))}</span>
                      </div>
                      <div className={`flex items-baseline justify-between gap-3 text-xs ${MUTED}`}>
                        <span>
                          {test.measure === 'seconds' && `${number(row.entry.value, 2)} s`}
                          {test.measure === 'friction' && `µ ${number(row.entry.value, 4)}`}
                          {test.measure === 'metres' && `${number(row.entry.value, 2)} m`}
                          {test.measure === 'score' && tx(`Karakter ${number(row.entry.value, 1)}`, `Score ${number(row.entry.value, 1)}`)}
                          {row.clear === false && tx(' · for jevnt til å skille', ' · too close to call')}
                        </span>
                        <span className="tabular-nums text-right">
                          {row.percent && row.place > 1 &&
                            tx(`${range(row.percent.low, row.percent.high, 1)} % av glidet`, `${range(row.percent.low, row.percent.high, 1)}% of the glide`)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ol>
                <div className={`mt-4 text-xs space-y-1 ${MUTED}`}>
                  {test.note && <p>{local(test.note)}</p>}
                  {test.source && (
                    <p>
                      {tx('Kilde: ', 'Source: ')}
                      {/^https?:\/\//.test(test.source.url) ? (
                        <a href={test.source.url} target="_blank" rel="noreferrer" className={LINK}>
                          {test.source.label}
                        </a>
                      ) : (
                        test.source.label
                      )}
                      {test.source.licence &&
                        tx(
                          `. Lisens ${test.source.licence}. Avstand og rekkefølge er regnet ut av GodGlid.`,
                          `. Licence ${test.source.licence}. Distance and order calculated by GodGlid.`
                        )}
                    </p>
                  )}
                  {mine && (
                    <button
                      type="button"
                      onClick={() => store(own.filter((t) => t.id !== test.id))}
                      className="min-h-11 inline-flex items-center gap-1.5 font-semibold text-red-600 dark:text-red-400 cursor-pointer"
                    >
                      <Trash2 size={14} /> {tx('Slett', 'Delete')}
                    </button>
                  )}
                </div>
              </Card>
            </div>
          );
        })}
      </div>

      <Card title={tx('Slik regner vi', 'How we calculate')}>
        <dl className="space-y-4 text-sm max-w-2xl leading-relaxed">
          {[
            [
              tx('Andel slått', 'Share beaten'),
              tx(
                'Hvor mange prosent av de andre i testen du slo. Virker for alle tester, også når bare rekkefølgen er kjent. Uavgjort teller halvt. Tallet avhenger av hvem som var med.',
                'The percentage of the others in the test you beat. Works for every test, also when only the order is known. A tie counts as half. The number depends on who took part.'
              ),
            ],
            [
              tx('Målt i cm eller meter', 'Measured in cm or metres'),
              tx('Vises som målt. Kjenner vi glidelengden, viser vi også avstanden i prosent av glidet.', 'Shown as measured. When we know the glide length, we also show the gap in percent of the glide.'),
            ],
            [
              tx('Fra sekunder til cm', 'From seconds to cm'),
              tx(
                'Vi regner ut hvor langt bak den andre var da den beste var i mål. Farten ved start er ukjent, så du får et spenn: lavest hvis den beste holdt jevn fart, høyest hvis begge startet fra ro.',
                'We work out how far behind the other one was when the best one finished. The start speed is unknown, so you get a range: lowest if the best one kept an even speed, highest if both started from a standstill.'
              ),
            ],
            [
              tx('Fra friksjon til cm', 'From friction to cm'),
              tx(
                'Vi regner ut hvor langt en løper på 80 kg glir på flata fra 5 m/s, med luftmotstand. Spennet viser ett standardavvik hver vei når det er oppgitt.',
                'We work out how far an 80 kg skier glides on the flat from 5 m/s, with air drag. The range shows one standard deviation each way when it was published.'
              ),
            ],
            [
              tx('For jevnt til å skille', 'Too close to call'),
              tx(
                'Forskjellen til den beste er innenfor det vi kan vente fra kjøring til kjøring (Welchs t-test, 95 %). Den sier ikke noe om andre skipar eller annet føre.',
                'The gap to the best is within what we expect from run to run (Welch’s t-test, 95%). It says nothing about other pairs or other conditions.'
              ),
            ],
            [
              tx('Rekkefølge, karakterer og feste', 'Order, scores and grip'),
              tx(
                'Får aldri cm. En plassering sier ikke hvor stor forskjellen var, og en glidelengde sier ikke hvor godt skiene fester.',
                'Never get cm. A place does not say how big the gap was, and a glide length does not say how well skis grip.'
              ),
            ],
            [
              tx('Slik slår vi sammen tester i fellesskapet', 'How we combine tests in the community'),
              tx(
                'Hver test deles opp i dueller mellom det som var med. En duell blir vunnet eller lik, uansett om den ble målt i cm, sekunder eller bare rekkefølge. Så regner vi ut hvem som er sterkest når vi tar hensyn til hvem de møtte (Bradley-Terry). Produkter som aldri har møttes, heller ikke via andre, blir ikke rangert mot hverandre. Hver person eller studie har én stemme per føre. Vi sier «tydelig» først ved 97,5 % sannsynlighet, og bare med minst tre tester fra tre kilder. I prøver med oppdiktede produkter som var helt like, kåret metoden en tydelig vinner i omtrent 5 av 100 tilfeller eller færre.',
                'Every test is split into duels between what took part. A duel is won or tied, whether it was measured in cm, seconds or just order. Then we work out who is strongest, given who they met (Bradley-Terry). Products that never met, not even through others, are not ranked against each other. Each person or study has one vote per condition. We say “clear” only at 97.5% probability, and only with at least three tests from three sources. In trials with invented products that were exactly equal, the method named a clear winner in about 5 of 100 cases or fewer.'
              ),
            ],
            [
              tx('Sammenlign helst innenfor én test', 'Compare within one test first'),
              tx(
                'Snø, fart og bakke er forskjellig fra test til test. Anslagene viser størrelsen på forskjellen, ikke et resultat du kan vente i sporet. De brukes ikke når GodGlid anbefaler ski.',
                'Snow, speed and slope differ between tests. The estimates show the size of the difference, not a result to expect in the track. They are not used when GodGlid recommends skis.'
              ),
            ],
          ].map(([title, text]) => (
            <div key={title}>
              <dt className="font-bold">{title}</dt>
              <dd className={MUTED}>{text}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card
        title={tx('Flere tester', 'More tests')}
        subtitle={tx('Disse lenker vi til. Resultatene kan ikke gjengis her uten tillatelse.', 'We link to these. The results may not be reproduced here without permission.')}
      >
        <ul className="space-y-3 text-sm">
          {MORE_SOURCES.map((source) => (
            <li key={source.url}>
              <a href={source.url} target="_blank" rel="noreferrer" className={`${LINK} inline-flex items-center gap-1.5`}>
                {source.name} <ExternalLink size={13} />
              </a>
              <p className={MUTED}>{local(source.about)}</p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
};

const AddTest: React.FC<{ onAdd: (test: ReferenceTest) => void }> = ({ onAdd }) => {
  const { tx, term } = useI18n();
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<TestKind>('Glide');
  const [glideTopic, setGlideTopic] = useState<'Paraffin' | 'Topping'>('Paraffin');
  const [measure, setMeasure] = useState<Measure>('rank');
  const [glide, setGlide] = useState('');
  const [air, setAir] = useState('');
  const [url, setUrl] = useState('');
  const [lines, setLines] = useState('');

  const measures = kind === 'Kick' ? KICK_MEASURES : GLIDE_MEASURES;
  const { entries, unread } = useMemo(() => parseEntries(lines, measure), [lines, measure]);
  const toNumber = (text: string) => {
    const value = Number(text.trim().replace(',', '.').replace('−', '-'));
    return text.trim() && Number.isFinite(value) ? value : undefined;
  };
  const needsLength = measure === 'seconds' || measure === 'cm';
  // Friction and times of zero cannot be measured, so they are typing errors
  const zeroes = (measure === 'seconds' || measure === 'friction') && entries.some((e) => e.value <= 0);
  const ready = entries.length >= 2 && unread.length === 0 && !zeroes;

  const measureName: Record<Measure, string> = {
    rank: tx('Bare rekkefølge', 'Order only'),
    cm: tx('Cm bak den beste', 'Cm behind the best'),
    metres: tx('Glidelengde i meter', 'Glide length in metres'),
    seconds: tx('Sekunder', 'Seconds'),
    friction: tx('Friksjon (µ)', 'Friction (µ)'),
    score: tx('Karakter, høyest er best', 'Score, highest is best'),
  };
  const example: Record<Measure, string> = {
    rank: 'Produkt A\nProdukt B',
    cm: 'Produkt A 0\nProdukt B 15',
    metres: 'Produkt A 52,4\nProdukt B 51,9',
    seconds: 'Produkt A 7,32\nProdukt B 7,41',
    friction: 'Produkt A 0,031\nProdukt B 0,034',
    score: 'Produkt A 8\nProdukt B 6',
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    const glideM = toNumber(glide);
    onAdd({
      id: `own-${Date.now()}`,
      title: title.trim() || tx('Min test', 'My test'),
      kind,
      topic: kind === 'Glide' ? glideTopic : kind,
      measure,
      glideM: needsLength && glideM && glideM > 0 ? glideM : undefined,
      airTemp: toNumber(air),
      source: url.trim() ? { label: url.trim(), url: url.trim() } : undefined,
      entries,
    });
  };

  return (
    <Card
      title={tx('Legg til test', 'Add a test')}
      subtitle={tx('Lagres bare på denne enheten. Med temperatur teller den også i innsikten du ser i fellesskapet. Den deles ikke.', 'Saved on this device only. With a temperature it also counts in the community insight you see. It is not shared.')}
    >
      <form onSubmit={submit} className="space-y-4 max-w-2xl">
        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <Choice
              key={k}
              active={kind === k}
              onClick={() => {
                setKind(k);
                if (k === 'Kick' && !KICK_MEASURES.includes(measure)) setMeasure('rank');
              }}
            >
              {term(k)}
            </Choice>
          ))}
        </div>
        {kind === 'Glide' && (
          <div className="flex flex-wrap gap-2">
            {(['Paraffin', 'Topping'] as const).map((topic) => (
              <Choice key={topic} active={glideTopic === topic} onClick={() => setGlideTopic(topic)}>
                {term(topic)}
              </Choice>
            ))}
          </div>
        )}
        <label className="block text-sm font-semibold space-y-1">
          <span>{tx('Hva ble målt?', 'What was measured?')}</span>
          <select value={measure} onChange={(e) => setMeasure(e.target.value as Measure)} className={FIELD}>
            {measures.map((m) => (
              <option key={m} value={m}>
                {measureName[m]}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold space-y-1">
          <span>
            {measure === 'rank'
              ? tx('Lim inn resultatet, ett produkt per linje med den beste først. Skriv = foran når det ble likt med linjen over', 'Paste the result, one product per line with the best first. Put = first when it tied with the line above')
              : tx('Lim inn resultatet, ett produkt og ett tall per linje', 'Paste the result, one product and one number per line')}
          </span>
          <textarea
            value={lines}
            onChange={(e) => setLines(e.target.value)}
            rows={6}
            placeholder={tx(example[measure], example[measure].replace(/Produkt/g, 'Product').replace(/,/g, '.'))}
            className={FIELD}
          />
        </label>
        {unread.length > 0 && (
          <p role="status" className="text-sm text-[#B45309] dark:text-[#F59E0B]">
            {tx('Finner ikke noe tall her: ', 'No number found here: ')}
            {unread.join(', ')}
          </p>
        )}
        {zeroes && (
          <p role="status" className="text-sm text-[#B45309] dark:text-[#F59E0B]">
            {tx('Tallene må være større enn null.', 'The numbers must be above zero.')}
          </p>
        )}
        <div className="grid sm:grid-cols-2 gap-4">
          {needsLength && (
            <label className="block text-sm font-semibold space-y-1">
              <span>{measure === 'seconds' ? tx('Strekning i meter', 'Distance in metres') : tx('Glidelengde i meter', 'Glide length in metres')}</span>
              <input value={glide} onChange={(e) => setGlide(e.target.value)} inputMode="decimal" className={FIELD} />
              {measure === 'seconds' && (
                <span className={`block text-xs font-normal ${MUTED}`}>{tx('Trengs for å anslå cm.', 'Needed to estimate cm.')}</span>
              )}
            </label>
          )}
          <label className="block text-sm font-semibold space-y-1">
            <span>{tx('Lufttemperatur', 'Air temperature')}</span>
            <input value={air} onChange={(e) => setAir(e.target.value)} className={FIELD} />
          </label>
          <label className="block text-sm font-semibold space-y-1">
            <span>{tx('Navn på testen', 'Name of the test')}</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className={FIELD} />
          </label>
          <label className="block text-sm font-semibold space-y-1">
            <span>{tx('Lenke til kilden', 'Link to the source')}</span>
            <input value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" className={FIELD} />
          </label>
        </div>
        <button
          type="submit"
          disabled={!ready}
          className="h-12 px-5 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white font-bold cursor-pointer disabled:opacity-50 disabled:cursor-default"
        >
          {tx('Lagre på denne enheten', 'Save on this device')}
        </button>
      </form>
    </Card>
  );
};

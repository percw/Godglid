import React, { useEffect, useMemo, useState } from 'react';
import { Briefcase, Loader2, MapPin, Plus, Search } from 'lucide-react';
import type { Ski, TestSession } from '../types';
import { useI18n } from '../src/lib/i18n';
import {
  bestKickWax,
  recommendGlide,
  recommendKick,
  recommendKickWax,
  recommendProduct,
  sessionTemp,
  suggestNextTest,
  type Certainty,
  type Recommendation,
} from '../src/lib/recommend';
import {
  fetchLocalWeather,
  fetchPlaceForecast,
  searchPlaces,
  type DayForecast,
  type ForecastPlace,
} from '../src/lib/weatherService';
import type { RacePlanRequest } from '../src/lib/racePlan';
import { Badge } from './Badge';
import { Card } from './Card';
import { RangeSlider } from './RangeSlider';

interface TodayPanelProps {
  skis: Ski[];
  sessions: TestSession[];
  onSelectSki: (id: string) => void;
  onStartTest: (skiIds?: string[]) => void;
  onPlanRace: (request: RacePlanRequest) => void;
}

const clampTemp = (t: number) => Math.min(10, Math.max(-25, Math.round(t)));

export const TodayPanel: React.FC<TodayPanelProps> = ({ skis, sessions, onSelectSki, onStartTest, onPlanRace }) => {
  const { lang, tx } = useI18n();
  const latest = useMemo(
    () => [...sessions].filter((s) => sessionTemp(s) !== null).sort((a, b) => b.date.localeCompare(a.date))[0],
    [sessions]
  );
  const [chosenTemp, setChosenTemp] = useState<number | null>(null);
  const temp = chosenTemp ?? (latest ? clampTemp(sessionTemp(latest)!) : -5);
  const [chosenTechnique, setTechnique] = useState<Ski['technique'] | null>(null);
  const technique =
    chosenTechnique ?? (skis.some((s) => s.is_active && s.technique === 'Skate') || skis.length === 0 ? 'Skate' : 'Classic');
  const [loading, setLoading] = useState(false);
  const [weatherNote, setWeatherNote] = useState('');
  const [forecast, setForecast] = useState<DayForecast[]>([]);
  const [chosenStart, setChosenStart] = useState<{ dateKey: string; hour?: string } | null>(null);
  const [placeName, setPlaceName] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<Awaited<ReturnType<typeof searchPlaces>>>([]);

  const showForecast = (result: Awaited<ReturnType<typeof fetchPlaceForecast>>) => {
    setForecast(result?.days ?? []);
    setChosenStart(null);
    setPlaceName(result?.place.name ?? '');
    return result?.days[0];
  };

  // Shows the coming days right away for anyone who has used the weather here before
  useEffect(() => {
    fetchPlaceForecast()
      .then(showForecast)
      .catch(() => undefined);
  }, []);

  const glide = useMemo(() => recommendGlide(skis, sessions, technique, temp), [skis, sessions, technique, temp]);
  const kick = useMemo(
    () => (technique === 'Classic' ? recommendKick(skis, sessions, temp) : null),
    [skis, sessions, technique, temp]
  );
  const kickWaxRanking = useMemo(
    () => (technique === 'Classic' ? recommendKickWax(sessions, temp) : null),
    [sessions, technique, temp]
  );
  const kickWax = useMemo(
    () => (technique === 'Classic' ? bestKickWax(sessions, temp) : null),
    [sessions, technique, temp]
  );
  const structure = useMemo(() => recommendProduct(sessions, 'Structure', temp), [sessions, temp]);
  const glider = useMemo(() => recommendProduct(sessions, 'Paraffin', temp), [sessions, temp]);
  const topping = useMemo(() => recommendProduct(sessions, 'Topping', temp), [sessions, temp]);
  const week = useMemo(
    () =>
      forecast.map((day) => ({
        ...day,
        best: recommendGlide(skis, sessions, technique, clampTemp(day.airTemp))?.best.id,
      })),
    [forecast, skis, sessions, technique]
  );
  const startDay = week.find((day) => day.dateKey === chosenStart?.dateKey);
  const startHours = useMemo(
    () =>
      (startDay?.hours ?? []).map((hour) => ({
        ...hour,
        best: recommendGlide(skis, sessions, technique, clampTemp(hour.airTemp))?.best.id,
      })),
    [startDay, skis, sessions, technique]
  );
  const startHour = startHours.find((hour) => hour.label === chosenStart?.hour);
  const next = useMemo(() => suggestNextTest(skis, technique, glide), [skis, technique, glide]);

  const skiName = (id: string) => skis.find((s) => s.id === id)?.nickname || `#${id}`;
  const degrees = (t: number) => `${t < 0 ? '−' : ''}${Math.abs(t)} °C`;
  const number = (n: number) => (lang === 'no' ? n.toFixed(1).replace('.', ',') : n.toFixed(1));

  const useWeatherHere = async () => {
    setLoading(true);
    setWeatherNote('');
    try {
      const weather = await fetchLocalWeather();
      if (weather === 'denied') {
        setWeatherNote(tx('Fikk ikke posisjonen din. Dra i temperaturen selv.', 'Could not get your position. Set the temperature yourself.'));
      } else {
        setChosenTemp(clampTemp(weather.airTemp));
        showForecast(await fetchPlaceForecast({ latitude: weather.latitude, longitude: weather.longitude }));
        setSearchOpen(false);
      }
    } catch {
      setWeatherNote(tx('Fikk ikke hentet været. Dra i temperaturen selv.', 'Could not load the weather. Set the temperature yourself.'));
    } finally {
      setLoading(false);
    }
  };

  const findPlaces = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setLoading(true);
    setWeatherNote('');
    try {
      const found = await searchPlaces(query.trim(), lang);
      setPlaces(found);
      if (found.length === 0) setWeatherNote(tx('Fant ikke stedet. Prøv nærmeste by.', 'Place not found. Try the nearest town.'));
    } catch {
      setWeatherNote(tx('Fikk ikke søkt etter steder nå.', 'Could not search for places right now.'));
    } finally {
      setLoading(false);
    }
  };

  const choosePlace = async ({ name, latitude, longitude }: ForecastPlace) => {
    setLoading(true);
    setWeatherNote('');
    try {
      const firstDay = showForecast(await fetchPlaceForecast({ name, latitude, longitude }));
      if (firstDay) setChosenTemp(clampTemp(firstDay.airTemp));
      setSearchOpen(false);
      setPlaces([]);
      setQuery('');
    } catch {
      setWeatherNote(tx('Fikk ikke hentet været der.', 'Could not load the weather there.'));
    } finally {
      setLoading(false);
    }
  };

  const certaintyBadge = (certainty: Certainty) => {
    const labels = {
      sure: tx('Sikkert', 'Reliable'),
      likely: tx('Trolig', 'Likely'),
      unsure: tx('Usikkert', 'Uncertain'),
    };
    const variants = { sure: 'success', likely: 'primary', unsure: 'warning' } as const;
    return <Badge variant={variants[certainty]}>{labels[certainty]}</Badge>;
  };

  const leadText = (rec: Recommendation, name: (id: string) => string, unit: 'cm' | 'points') => {
    if (!rec.runnerUp) return '';
    const rival = name(rec.runnerUp.id);
    const lead = unit === 'cm' ? Math.round(rec.lead) : Math.round(rec.lead * 10) / 10;
    if (lead <= 0) return tx('Helt likt', 'Level');
    return unit === 'cm'
      ? tx(`Omtrent ${lead} cm foran ${rival}`, `About ${lead} cm ahead of ${rival}`)
      : tx(`${number(lead)} poeng bedre enn ${rival}`, `${number(lead)} points better than ${rival}`);
  };

  const isTie = (rec: Recommendation, unit: 'cm' | 'points') =>
    !!rec.runnerUp && Math.round(unit === 'cm' ? rec.lead : rec.lead * 10) === 0;

  const mainAnswer = (title: string, rec: Recommendation | null, unit: 'cm' | 'points', empty: string) => (
    <div className="min-w-0">
      <p className="text-sm font-semibold text-[#475569] dark:text-[#94A3B8]">{title}</p>
      {rec ? (
        <>
          <button
            type="button"
            onClick={() => onSelectSki(rec.best.id)}
            className={`mt-1 max-w-full font-display font-extrabold tracking-tight text-[#0066FF] dark:text-[#00D2FF] text-left break-words cursor-pointer ${
              isTie(rec, unit) ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-6xl'
            }`}
          >
            {isTie(rec, unit)
              ? `${skiName(rec.best.id)} ${tx('eller', 'or')} ${skiName(rec.runnerUp!.id)}`
              : skiName(rec.best.id)}
          </button>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            {certaintyBadge(rec.certainty)}
            <span>{leadText(rec, skiName, unit)}</span>
          </div>
        </>
      ) : (
        <p className="mt-2 text-sm">{empty}</p>
      )}
    </div>
  );

  const extras = [
    { label: tx('Festesmøring', 'Kick wax'), rec: kickWaxRanking, unit: 'points' as const },
    { label: tx('Struktur', 'Structure'), rec: structure, unit: 'cm' as const },
    { label: tx('Glider', 'Glide wax'), rec: glider, unit: 'cm' as const },
    { label: 'Topping', rec: topping, unit: 'cm' as const },
  ].flatMap(({ rec, ...rest }) => (rec ? [{ ...rest, rec }] : []));

  const shown = glide?.ranking.slice(0, 5) ?? [];
  const spread = shown.length > 1 ? shown[0].advantage - shown[shown.length - 1].advantage || 1 : 1;

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
          {tx('Hva går du på i dag?', 'What should you ski on today?')}
        </h1>
        <div className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] p-0.5">
          {(['Skate', 'Classic'] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={technique === t}
              onClick={() => setTechnique(t)}
              className={`h-10 px-4 rounded-md text-sm font-semibold cursor-pointer ${
                technique === t ? 'bg-[#0E1726] dark:bg-[#F1F5F9] text-white dark:text-[#0E1726]' : ''
              }`}
            >
              {t === 'Skate' ? tx('Skøyting', 'Skate') : tx('Klassisk', 'Classic')}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-col sm:flex-row sm:items-end gap-4">
        <div className="flex-1">
          <RangeSlider
            label={tx('Lufttemperatur', 'Air temperature')}
            unit="°C"
            min={-25}
            max={10}
            value={temp}
            onChange={(t) => {
              setChosenTemp(t);
              setChosenStart(null);
            }}
          />
        </div>
        <button
          type="button"
          onClick={useWeatherHere}
          disabled={loading}
          className="h-11 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : <MapPin size={16} />}
          {tx('Bruk været her', 'Use weather here')}
        </button>
        <button
          type="button"
          aria-expanded={searchOpen}
          onClick={() => setSearchOpen((open) => !open)}
          className="h-11 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Search size={16} /> {tx('Et annet sted', 'Another place')}
        </button>
      </div>
      {searchOpen && (
        <div className="mt-3 space-y-2">
          <form onSubmit={findPlaces} className="flex gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={tx('Søk etter sted', 'Search for a place')}
              placeholder={tx('Stedet du skal gå', 'Where you will ski')}
              className="flex-1 min-w-0 h-11 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]"
            />
            <button
              type="submit"
              disabled={loading}
              className="h-11 px-4 rounded-lg bg-[#0066FF] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              {tx('Søk', 'Search')}
            </button>
          </form>
          {places.map((p) => (
            <button
              key={`${p.latitude}_${p.longitude}`}
              type="button"
              onClick={() => choosePlace(p)}
              className="w-full min-h-11 px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-left text-sm cursor-pointer"
            >
              <strong>{p.name}</strong> {p.region}
            </button>
          ))}
        </div>
      )}
      {weatherNote && <p className="mt-2 text-sm text-[#D97706] dark:text-[#F59E0B]">{weatherNote}</p>}

      {week.length > 0 && (
        <div className="mt-5">
          <p className="text-sm font-semibold text-[#475569] dark:text-[#94A3B8]">
            {placeName
              ? tx(`Beste glid i ${placeName} de neste dagene`, `Best glide in ${placeName} the next days`)
              : tx('Beste glid de neste dagene', 'Best glide the next days')}
          </p>
          <div className="mt-2 flex gap-2 overflow-x-auto no-scrollbar">
            {week.map((day) => {
              const active = chosenStart ? chosenStart.dateKey === day.dateKey : temp === clampTemp(day.airTemp);
              return (
                <button
                  key={day.dateKey}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setChosenTemp(clampTemp(day.airTemp));
                    setChosenStart({ dateKey: day.dateKey });
                  }}
                  className={`min-w-[6.5rem] flex-1 p-3 rounded-xl border text-left cursor-pointer ${
                    active
                      ? 'border-[#0066FF] dark:border-[#00D2FF] bg-[#0066FF]/5 dark:bg-[#00D2FF]/10'
                      : 'border-[#E2E8F0] dark:border-[#1E293B]'
                  }`}
                >
                  <span className="block text-sm capitalize">
                    {new Date(`${day.dateKey}T12:00:00`).toLocaleDateString(lang === 'no' ? 'nb-NO' : 'en-GB', {
                      weekday: 'long',
                    })}
                  </span>
                  <span className="block mt-1 text-lg font-extrabold truncate">
                    {day.best ? skiName(day.best) : '–'}
                  </span>
                  <span className="block text-sm text-[#475569] dark:text-[#94A3B8]">
                    {degrees(Math.round(day.airTemp))}
                    {day.snowfallCm >= 0.5 ? tx(`, ${number(day.snowfallCm)} cm snø`, `, ${number(day.snowfallCm)} cm snow`) : ''}
                  </span>
                </button>
              );
            })}
          </div>
          {startDay && startHours.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-semibold text-[#475569] dark:text-[#94A3B8]">
                {tx('Når går du?', 'When do you start?')}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {startHours.map((hour) => (
                  <button
                    key={hour.label}
                    type="button"
                    aria-pressed={hour === startHour}
                    onClick={() => {
                      setChosenTemp(clampTemp(hour.airTemp));
                      setChosenStart({ dateKey: startDay.dateKey, hour: hour.label });
                    }}
                    className={`min-h-11 px-3 py-2 rounded-lg border text-left text-sm cursor-pointer ${
                      hour === startHour
                        ? 'border-[#0066FF] dark:border-[#00D2FF] bg-[#0066FF]/5 dark:bg-[#00D2FF]/10'
                        : 'border-[#E2E8F0] dark:border-[#1E293B]'
                    }`}
                  >
                    <span className="block tabular-nums">
                      {hour.label}, {degrees(Math.round(hour.airTemp))}
                    </span>
                    <strong className="block">{hour.best ? skiName(hour.best) : '–'}</strong>
                  </button>
                ))}
              </div>
              {startHour?.best && (
                <button
                  type="button"
                  onClick={() =>
                    onPlanRace({
                      venue: placeName || tx('Renn', 'Race'),
                      date: startDay.dateKey,
                      start: startHour.label,
                      airTemp: clampTemp(startHour.airTemp),
                      technique,
                    })
                  }
                  className="mt-3 h-12 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Briefcase size={17} /> {tx('Lag rennplan', 'Make a race plan')}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className={`grid gap-6 ${technique === 'Classic' ? 'sm:grid-cols-2' : ''}`}>
          {mainAnswer(
            tx(`Best glid ved ${degrees(temp)}`, `Best glide at ${degrees(temp)}`),
            glide,
            'cm',
            tx('Logg en glidtest med minst to par, så får du svaret her.', 'Log a glide test with at least two pairs to get the answer here.')
          )}
          {technique === 'Classic' &&
            mainAnswer(
              tx('Best feste', 'Best kick'),
              kick,
              'points',
              tx('Logg en festetest med minst to par.', 'Log a kick test with at least two pairs.')
            )}
        </div>

        {shown.length > 1 && (
          <ol className="space-y-2" aria-label={tx('Glidrangering', 'Glide ranking')}>
            {shown.map((c, i) => {
              const behind = Math.round(shown[0].advantage - c.advantage);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onSelectSki(c.id)}
                    className="w-full grid grid-cols-[5rem_1fr_4.5rem] items-center gap-3 text-sm cursor-pointer"
                  >
                    <span className="font-bold text-left truncate">{skiName(c.id)}</span>
                    <span className="h-3 rounded-full bg-[#F1F5F9] dark:bg-[#1E293B] overflow-hidden">
                      <span
                        className={`block h-full rounded-full ${i === 0 ? 'bg-[#0066FF] dark:bg-[#00D2FF]' : 'bg-[#94A3B8]'}`}
                        style={{ width: `${100 - (75 * (shown[0].advantage - c.advantage)) / spread}%` }}
                      />
                    </span>
                    <span className="text-right tabular-nums">
                      {behind > 0 ? `+${behind} cm` : tx('Best', 'Best')}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {(extras.length > 0 || kickWax) && (
        <dl className="mt-6 pt-5 border-t border-[#E2E8F0] dark:border-[#1E293B] grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {extras.map(({ label, rec, unit }) => (
            <div key={label}>
              <dt className="text-sm font-semibold text-[#475569] dark:text-[#94A3B8]">{label}</dt>
              <dd className="mt-1">
                <span className="block text-lg font-bold">
                  {isTie(rec, unit) ? `${rec.best.id} ${tx('eller', 'or')} ${rec.runnerUp!.id}` : rec.best.id}
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                  {certaintyBadge(rec.certainty)} {leadText(rec, (id) => id, unit)}
                </span>
              </dd>
            </div>
          ))}
          {kickWax && !kickWaxRanking && (
            <div>
              <dt className="text-sm font-semibold text-[#475569] dark:text-[#94A3B8]">
                {tx('Festesmøring som har fungert', 'Kick wax that has worked')}
              </dt>
              <dd className="mt-1">
                <span className="block text-lg font-bold">{kickWax.layers.join(' + ')}</span>
                <span className="mt-1 block text-sm">
                  {tx('Feste', 'Kick')} {kickWax.kick}/10 {tx('ved', 'at')} {degrees(kickWax.temp!)}
                </span>
              </dd>
            </div>
          )}
        </dl>
      )}

      <div className="mt-6 pt-5 border-t border-[#E2E8F0] dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm">
          {next
            ? next.reason === 'untested'
              ? tx(
                  `Neste test: ${next.skiIds.map(skiName).join(', ')}. Noen av dem er ikke testet ennå.`,
                  `Next test: ${next.skiIds.map(skiName).join(', ')}. Some of them are untested.`
                )
              : tx(
                  `Neste test: ${next.skiIds.map(skiName).join(' mot ')}. Det er for jevnt til å være sikker.`,
                  `Next test: ${next.skiIds.map(skiName).join(' vs ')}. It is too close to call.`
                )
            : glide
            ? tx('Svaret bygger på dine egne tester, med mest vekt på lignende temperatur.', 'The answer uses your own tests, weighted toward similar temperatures.')
            : tx('Start med to par du lurer på.', 'Start with two pairs you wonder about.')}
        </p>
        <button
          type="button"
          onClick={() => onStartTest(next?.skiIds)}
          className="h-12 px-5 shrink-0 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus size={17} />
          {next ? tx('Start denne testen', 'Start this test') : tx('Ny test', 'New test')}
        </button>
      </div>
    </Card>
  );
};

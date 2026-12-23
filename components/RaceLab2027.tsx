import React, { useEffect, useMemo, useState } from 'react';
import {
  Printer,
  Mountain,
  Sliders,
  Trophy,
  GitCompare,
  Sparkles,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Layers,
  Droplets,
  FlaskConical,
  CloudSnow,
  Wind,
  RefreshCw,
  Briefcase,
  Plus,
  Wrench,
} from 'lucide-react';
import { Athlete, SavedPlace, Ski, TeamProfile, TestSession } from '../types';
import {
  VENUE_PRESETS,
  RacePredictionParams,
  run2027Prediction,
} from '../src/lib/analyticsEngine';
import {
  fetchVenueHourlyForecast,
  HourlyForecastSlot,
  VenueForecastResponse,
} from '../src/lib/weatherService';
import { useI18n } from '../src/lib/i18n';
import { buildRaceStrategyPrompt } from '../src/lib/aiBridgeService';
import { Card } from './Card';
import { PlaceAdder } from './PlaceAdder';
import { RangeSlider } from './RangeSlider';
import { AiBridgeModal } from './AiBridgeModal';

interface RaceLab2027Props {
  skis: Ski[];
  sessions: TestSession[];
  athletes: Athlete[];
  selectedAthleteId: string;
  teamProfile: TeamProfile | null;
  onSelectSki: (id: string) => void;
  onCompareSkis: (ids: string[]) => void;
  onPackTopSkisToBag?: (payload: { venue: string; raceDate: string; skiIds: string[] }) => void;
  places: SavedPlace[];
  onAddPlace: (place: SavedPlace) => void;
  onRemovePlace: (place: SavedPlace) => void;
  presetConditions?: {
    location: string;
    airTemp: number | null;
    snowTemp: number | null;
    humidity: number | null;
  } | null;
}

export const RaceLab2027: React.FC<RaceLab2027Props> = ({
  skis,
  sessions,
  athletes,
  selectedAthleteId,
  teamProfile,
  onSelectSki,
  onCompareSkis,
  onPackTopSkisToBag,
  places,
  onAddPlace,
  onRemovePlace,
  presetConditions,
}) => {
  const { lang, t, tx, term } = useI18n();
  const [addingPlace, setAddingPlace] = useState(false);
  const [aiBriefOpen, setAiBriefOpen] = useState(false);
  const [params, setParams] = useState<RacePredictionParams>({
    venuePresetId: 'falun-2027',
    customVenue: '',
    airTemp: VENUE_PRESETS[0].defaultAirTemp,
    snowTemp: VENUE_PRESETS[0].defaultSnowTemp,
    humidity: VENUE_PRESETS[0].defaultHumidity,
    grainShape: VENUE_PRESETS[0].defaultGrain,
    trackState: VENUE_PRESETS[0].defaultTrack,
    techniques: ['Skate', 'Classic'],
    athleteId: selectedAthleteId,
    target: 'Ski',
    productCategory: 'All',
    minTests: 1,
    recencyHalfLifeDays: 365,
    onlyCurrentGrind: true,
  });

  // Live Open-Meteo Hourly Venue Forecast state
  const [forecast, setForecast] = useState<VenueForecastResponse | null>(null);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [forecastError, setForecastError] = useState<string | null>(null);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [selectedSlotIso, setSelectedSlotIso] = useState<string | null>(null);

  // Keep athleteId synchronized when global selector changes unless user overrides
  const effectiveParams = useMemo<RacePredictionParams>(
    () => ({
      ...params,
      athleteId: selectedAthleteId,
      lang,
    }),
    [params, selectedAthleteId, lang]
  );

  const ownPlace =
    params.venuePresetId === 'custom' ? places.find((p) => p.name === params.customVenue) : undefined;
  const activePreset = useMemo(() => {
    const preset = VENUE_PRESETS.find((v) => v.id === params.venuePresetId) || VENUE_PRESETS[0];
    if (preset.id !== 'custom') return preset;
    const name = params.customVenue || tx('Annet sted', 'Other venue');
    return ownPlace ? { ...preset, name, lat: ownPlace.latitude, lon: ownPlace.longitude } : { ...preset, name };
  }, [params.venuePresetId, params.customVenue, ownPlace, lang]);
  const hasForecast = activePreset.id !== 'custom' || !!ownPlace;

  useEffect(() => {
    if (!presetConditions) return;
    const match = VENUE_PRESETS.find((v) =>
      presetConditions.location.toLowerCase().includes(v.name.split('—')[0].trim().toLowerCase())
    );
    setParams((prev) => ({
      ...prev,
      venuePresetId: match ? match.id : 'custom',
      customVenue: match ? '' : presetConditions.location,
      airTemp:
        typeof presetConditions.airTemp === 'number' ? presetConditions.airTemp : prev.airTemp,
      snowTemp:
        typeof presetConditions.snowTemp === 'number' ? presetConditions.snowTemp : prev.snowTemp,
      humidity:
        typeof presetConditions.humidity === 'number' ? presetConditions.humidity : prev.humidity,
    }));
  }, [presetConditions]);

  // Fetch live hourly Open-Meteo forecast whenever the venue preset changes
  useEffect(() => {
    let cancelled = false;
    if (!hasForecast) {
      setForecast(null);
      setForecastError(null);
      setForecastLoading(false);
      return;
    }
    setForecastLoading(true);
    setForecastError(null);
    setSelectedDayIdx(0);
    setSelectedSlotIso(null);
    setForecast(null);

    const cacheId = ownPlace ? `here_${ownPlace.latitude}_${ownPlace.longitude}` : activePreset.id;
    fetchVenueHourlyForecast(cacheId, activePreset.lat, activePreset.lon)
      .then((res) => {
        if (cancelled) return;
        setForecast(res);
        // The user's own place has no usual conditions to start from, so start from the forecast
        const now = new Date().toLocaleString('sv-SE').replace(' ', 'T');
        const day = res.days.findIndex((d) => d.slots.some((s) => s.isoTime >= now));
        if (ownPlace && day >= 0) {
          setSelectedDayIdx(day);
          applyForecastSlot(res.days[day].slots.find((s) => s.isoTime >= now)!);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setForecastError(tx('Fikk ikke hentet varselet.', 'Could not load the forecast.'));
        }
      })
      .finally(() => {
        if (!cancelled) setForecastLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activePreset.id, activePreset.lat, activePreset.lon, hasForecast]);

  const applyForecastSlot = (slot: HourlyForecastSlot) => {
    setSelectedSlotIso(slot.isoTime);
    setParams((prev) => ({
      ...prev,
      airTemp: Math.max(-25, Math.min(8, Math.round(slot.airTemp * 2) / 2)),
      snowTemp: Math.max(-25, Math.min(2, Math.round(slot.estimatedSnowTemp * 2) / 2)),
      humidity: Math.max(25, Math.min(100, slot.humidity)),
      grainShape: slot.derivedGrain,
      trackState: slot.derivedTrack,
    }));
  };

  const selectOwnPlace = (place: SavedPlace) =>
    setParams((prev) => ({ ...prev, venuePresetId: 'custom', customVenue: place.name }));

  const handleSelectPreset = (presetId: string) => {
    const preset = VENUE_PRESETS.find((v) => v.id === presetId);
    if (!preset) return;
    setParams((prev) => ({
      ...prev,
      venuePresetId: preset.id,
      airTemp: preset.defaultAirTemp,
      snowTemp: preset.defaultSnowTemp,
      humidity: preset.defaultHumidity,
      grainShape: preset.defaultGrain,
      trackState: preset.defaultTrack,
    }));
  };

  const results = useMemo(
    () => run2027Prediction(skis, sessions, effectiveParams),
    [skis, sessions, effectiveParams]
  );

  // Also precompute Top Grinds & Top Products for the Printable Race-Day Brief
  const printBriefGrinds = useMemo(
    () => run2027Prediction(skis, sessions, { ...effectiveParams, target: 'Grind' }).slice(0, 3),
    [skis, sessions, effectiveParams]
  );
  const printBriefProducts = useMemo(
    () => run2027Prediction(skis, sessions, { ...effectiveParams, target: 'Product' }).slice(0, 3),
    [skis, sessions, effectiveParams]
  );
  const printBriefSkis = useMemo(
    () => run2027Prediction(skis, sessions, { ...effectiveParams, target: 'Ski' }).slice(0, 6),
    [skis, sessions, effectiveParams]
  );

  const topResult = results[0];
  const topSkiIds = useMemo(
    () =>
      results
        .filter((r) => r.target === 'Ski' && r.ski)
        .slice(0, 3)
        .map((r) => r.id),
    [results]
  );

  const athleteLabel =
    selectedAthleteId === 'ALL'
      ? lang === 'no'
        ? 'Alle utøvere'
        : 'All Athletes'
      : athletes.find((a) => a.id === selectedAthleteId)?.name || tx('Valgt utøver', 'Selected Athlete');

  const venueTitle =
    activePreset.id === 'custom' ? activePreset.name : `${activePreset.name} (${activePreset.country[lang]})`;
  const venueChip = (active: boolean) =>
    `h-9 px-3.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
      active
        ? 'bg-[#0E1726] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17] border-[#0E1726] dark:border-[#00D2FF]'
        : 'bg-white dark:bg-[#111827] text-[#475569] dark:text-[#94A3B8] border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0066FF]/50'
    }`;
  const activeForecastDay = forecast?.days[selectedDayIdx] || forecast?.days[0] || null;

  return (
    <div className="space-y-6">
      {/* Screen Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.14em] text-[#0066FF] dark:text-[#00D2FF] font-semibold">
            {t('racelab.kicker')}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
            {t('racelab.title')}
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] mt-0.5">
            {t('racelab.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onPackTopSkisToBag && printBriefSkis.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onPackTopSkisToBag({
                  venue: activePreset.name.split('—')[0].trim(),
                  raceDate:
                    activeForecastDay?.dateKey || new Date().toISOString().split('T')[0],
                  skiIds: printBriefSkis.slice(0, 6).map((s) => s.id),
                })
              }
              className="h-10 px-3.5 rounded-lg border border-[#059669]/40 bg-[#059669]/10 hover:bg-[#059669]/15 text-[#059669] dark:text-[#10B981] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Briefcase size={15} /> {t('racelab.addToBag')} ({Math.min(6, printBriefSkis.length)})
            </button>
          )}
          {params.target === 'Ski' && topSkiIds.length >= 2 && (
            <button
              type="button"
              onClick={() => onCompareSkis(topSkiIds)}
              className="h-10 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:border-[#0066FF]/50 dark:hover:border-[#00D2FF]/50 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <GitCompare size={15} /> {t('racelab.compareTop')} {topSkiIds.length}
            </button>
          )}
          <button
            type="button"
            onClick={() => setAiBriefOpen(true)}
            className="h-10 px-3.5 rounded-lg border border-[#0066FF]/40 bg-[#0066FF]/10 hover:bg-[#0066FF]/15 text-[#0066FF] dark:text-[#00D2FF] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles size={15} /> {lang === 'no' ? 'AI Rennbrief' : 'AI Wax Brief'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-10 px-4 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer size={15} /> {t('racelab.printBrief')}
          </button>
        </div>
      </div>

      {aiBriefOpen && (
        <AiBridgeModal
          mode="strategy"
          promptText={buildRaceStrategyPrompt({
            venue: activePreset.name,
            airTemp: params.airTemp,
            snowTemp: params.snowTemp,
            humidity: params.humidity,
            grainShape: params.grainShape,
            trackState: params.trackState,
            topSkis: printBriefSkis.slice(0, 5).map((s) => ({
              label: s.label,
              grind: s.ski?.grind || 'Base',
              construction: s.ski?.construction || 'Universal',
              score: Math.round(s.finalScore),
              tests: s.sampleCount,
            })),
            topProducts: printBriefProducts.slice(0, 5).map((p) => ({
              label: p.label,
              score: Math.round(p.finalScore),
              tests: p.sampleCount,
            })),
            lang,
          })}
          onClose={() => setAiBriefOpen(false)}
        />
      )}

      {/* Venue Preset Strip */}
      <div className="no-print space-y-2">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            aria-expanded={addingPlace}
            onClick={() => setAddingPlace((open) => !open)}
            className="h-9 px-3.5 rounded-lg text-xs font-semibold border border-[#0066FF]/40 bg-[#0066FF]/10 text-[#0066FF] dark:text-[#00D2FF] whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} /> {tx('Legg til sted', 'Add a place')}
          </button>
          {places.map((place) => (
            <button
              key={place.id}
              type="button"
              aria-pressed={place === ownPlace}
              onClick={() => selectOwnPlace(place)}
              className={venueChip(place === ownPlace)}
            >
              {place.name}
            </button>
          ))}
          {VENUE_PRESETS.filter((v) => v.id !== 'custom' || (params.venuePresetId === 'custom' && !ownPlace)).map((v) => {
            const active = v.id === params.venuePresetId;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => handleSelectPreset(v.id)}
                className={venueChip(active)}
              >
                {v.id === 'falun-2027' && <Trophy size={13} />}
                {(active ? activePreset : v).name.split('—')[0].trim()}
              </button>
            );
          })}
        </div>
        {addingPlace && (
          <Card>
            <PlaceAdder
              places={places}
              onAdd={(place) => {
                onAddPlace(place);
                selectOwnPlace(place);
                setAddingPlace(false);
              }}
              onRemove={onRemovePlace}
            />
          </Card>
        )}

        {/* Selected Venue Context Strip */}
        <div className="px-4 py-3 rounded-xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-bold text-[#0E1726] dark:text-[#F1F5F9] inline-flex items-center gap-1.5">
              <Mountain size={14} className="text-[#0066FF] dark:text-[#00D2FF]" />
              {venueTitle}
            </span>
            {activePreset.id !== 'custom' && (
              <>
                <span className="text-[#94A3B8]">·</span>
                <span className="font-mono text-[#475569] dark:text-[#94A3B8]">
                  {activePreset.elevationM}m
                </span>
              </>
            )}
            {activePreset.eventTag && (
              <>
                <span className="text-[#94A3B8]">·</span>
                <span className="font-semibold text-[#0066FF] dark:text-[#00D2FF]">
                  {activePreset.eventTag[lang]}
                </span>
              </>
            )}
          </div>
          <p className="text-[#475569] dark:text-[#94A3B8]">{activePreset.climateSummary[lang]}</p>
        </div>

        {/* Live Hourly Open-Meteo Venue Forecast Strip */}
        {hasForecast && (
          <div className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CloudSnow size={16} className="text-[#0066FF] dark:text-[#00D2FF] shrink-0" />
                <div>
                  <div className="text-xs font-bold flex items-center gap-2">
                    <span>
                      {t('racelab.weatherTitle')} · {activePreset.name.split('—')[0].trim()}
                    </span>
                    {forecast?.fromCache && (
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#F7F9FC] dark:bg-[#161F30] text-[#64748B]">
                        {tx('lagret', 'saved')}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                    {t('racelab.weatherSubtitle')}
                  </p>
                </div>
              </div>

              {forecast && forecast.days.length > 0 && (
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {forecast.days.map((d, idx) => (
                    <button
                      key={d.dateKey}
                      type="button"
                      onClick={() => setSelectedDayIdx(idx)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                        selectedDayIdx === idx
                          ? 'bg-[#0066FF] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17] border-transparent'
                          : 'bg-[#F7F9FC] dark:bg-[#161F30] text-[#475569] dark:text-[#94A3B8] border-[#E2E8F0] dark:border-[#1E293B]'
                      }`}
                    >
                      {d.label} ({d.minTemp.toFixed(0)}°/{d.maxTemp.toFixed(0)}°)
                    </button>
                  ))}
                </div>
              )}
            </div>

            {forecastLoading ? (
              <div className="flex items-center gap-2 text-xs font-mono text-[#64748B] py-2">
                <RefreshCw size={13} className="animate-spin" />
                {lang === 'no'
                  ? `Henter 5-dagers timevarsel for ${activePreset.name}...`
                  : `Fetching 5-day hourly forecast for ${activePreset.name}...`}
              </div>
            ) : forecastError ? (
              <div className="text-xs font-mono text-amber-600 dark:text-amber-400">
                {forecastError} {tx('Still inn føret selv under.', 'Set the conditions yourself below.')}
              </div>
            ) : activeForecastDay ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                {activeForecastDay.slots.map((slot) => {
                  const isSelected = selectedSlotIso === slot.isoTime;
                  return (
                    <button
                      key={slot.isoTime}
                      type="button"
                      onClick={() => applyForecastSlot(slot)}
                      className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#0066FF]/10 dark:bg-[#00D2FF]/15 border-[#0066FF] dark:border-[#00D2FF]'
                          : 'bg-[#F7F9FC] dark:bg-[#161F30] border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0066FF]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-[11px] font-bold">
                        <span>{slot.hourLabel}</span>
                        <span className="text-[#0066FF] dark:text-[#00D2FF]">
                          {slot.airTemp > 0 ? `+${slot.airTemp}` : slot.airTemp}°C
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-[#475569] dark:text-[#94A3B8] mt-1">
                        {tx('Snø ', 'Snow ')}{slot.estimatedSnowTemp}° · {slot.humidity}{tx('% fukt', '% RH')}
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-[#64748B] mt-1">
                        <span className="truncate">{term(slot.derivedTrack)}</span>
                        <span className="inline-flex items-center gap-0.5 font-mono">
                          <Wind size={9} /> {slot.windKmh}
                        </span>
                      </div>
                      {slot.snowfallCm > 0 && (
                        <div className="text-[10px] font-mono font-bold text-[#059669] dark:text-[#10B981] mt-0.5">
                          +{slot.snowfallCm} {tx('cm snø', 'cm snow')}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Main Split Grid */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Conditions & Model Controls */}
        <div className="lg:col-span-4 space-y-4">
          <Card title={tx('Føret på renndagen', 'Race day conditions')} subtitle={tx('Still inn det du venter', 'Set what you expect')}>
            <div className="space-y-5">
              {/* Target Mode Switch */}
              <div>
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1.5">
                  {tx('Hva vil du finne?', 'What do you want to find?')}
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]">
                  {(['Ski', 'Grind', 'Product'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setParams((p) => ({ ...p, target: t }))}
                      className={`py-2 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                        params.target === t
                          ? 'bg-white dark:bg-[#0B0F17] text-[#0066FF] dark:text-[#00D2FF] border border-[#E2E8F0] dark:border-[#1E293B]'
                          : 'text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    >
                      {t === 'Ski' ? tx('Skipar', 'Ski Pair') : t === 'Grind' ? tx('Slip', 'Grind') : tx('Smøring', 'Wax')}
                    </button>
                  ))}
                </div>
              </div>

              {params.target === 'Product' && (
                <div>
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1.5">
                    {tx('Produkttype', 'Product type')}
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {(['All', 'Paraffin', 'Topping', 'Structure'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setParams((p) => ({ ...p, productCategory: cat }))}
                        className={`py-1.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                          params.productCategory === cat
                            ? 'bg-[#0066FF]/10 dark:bg-[#00D2FF]/15 border-[#0066FF] dark:border-[#00D2FF] text-[#0066FF] dark:text-[#00D2FF]'
                            : 'border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8]'
                        }`}
                      >
                        {term(cat)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {params.venuePresetId === 'custom' && !ownPlace && (
                <div>
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1.5">
                    {tx('Eget sted (valgfritt)', 'Your venue (optional)')}
                  </label>
                  <input
                    type="text"
                    value={params.customVenue}
                    onChange={(e) => setParams((p) => ({ ...p, customVenue: e.target.value }))}
                    placeholder={tx('f.eks. klubbens stadion', 'e.g. your club stadium')}
                    className="w-full h-9 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs"
                  />
                </div>
              )}

              <RangeSlider
                label={tx('Lufttemperatur', 'Air Temperature')}
                min={-25}
                max={8}
                step={0.5}
                unit="°C"
                value={params.airTemp}
                onChange={(val) => setParams((p) => ({ ...p, airTemp: val }))}
              />

              <RangeSlider
                label={tx('Snøtemperatur', 'Snow Temperature')}
                min={-25}
                max={2}
                step={0.5}
                unit="°C"
                value={params.snowTemp}
                onChange={(val) => setParams((p) => ({ ...p, snowTemp: val }))}
              />

              <RangeSlider
                label={tx('Luftfuktighet', 'Relative Humidity')}
                min={25}
                max={100}
                step={1}
                unit="%"
                value={params.humidity}
                onChange={(val) => setParams((p) => ({ ...p, humidity: val }))}
              />

              {/* Snow Grain */}
              <div>
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1.5">
                  {tx('Snøtype', 'Snow type')}
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {(['New', 'Fine', 'Coarse', 'Faceted'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setParams((p) => ({ ...p, grainShape: g }))}
                      className={`py-2 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                        params.grainShape === g
                          ? 'bg-[#0066FF] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17] border-[#0066FF] dark:border-[#00D2FF]'
                          : 'bg-[#F7F9FC] dark:bg-[#161F30] border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    >
                      {term(g)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Track State */}
              <div>
                <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1.5">
                  {tx('Spor', 'Track')}
                </label>
                <div className="grid grid-cols-5 gap-1">
                  {(['Hard', 'Glazed', 'Soft', 'Wet', 'Powder'] as const).map((tr) => (
                    <button
                      key={tr}
                      type="button"
                      onClick={() => setParams((p) => ({ ...p, trackState: tr }))}
                      className={`py-2 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                        params.trackState === tr
                          ? 'bg-[#0066FF] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17] border-[#0066FF] dark:border-[#00D2FF]'
                          : 'bg-[#F7F9FC] dark:bg-[#161F30] border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    >
                      {term(tr)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Technique & Statistical Guardrails */}
              <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] space-y-4">
                {params.target !== 'Product' && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                        {tx('Teknikk', 'Technique')}
                      </span>
                      <div className="flex gap-1.5">
                        {(['Skate', 'Classic'] as const).map((tech) => {
                          const on = params.techniques.includes(tech);
                          return (
                            <button
                              key={tech}
                              type="button"
                              onClick={() =>
                                setParams((p) => {
                                  const next = on
                                    ? p.techniques.filter((x) => x !== tech)
                                    : [...p.techniques, tech];
                                  return {
                                    ...p,
                                    techniques: next.length ? next : [tech],
                                  };
                                })
                              }
                              className={`px-3 py-1 rounded-md text-xs font-semibold border cursor-pointer ${
                                on
                                  ? 'bg-[#0E1726] dark:bg-[#F1F5F9] text-white dark:text-[#0B0F17] border-transparent'
                                  : 'border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8]'
                              }`}
                            >
                              {term(tech)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#475569] dark:text-[#94A3B8] inline-flex items-center gap-1.5">
                        <Wrench size={12} /> {lang === 'no' ? 'Slip-periode' : 'Grind Era'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setParams((p) => ({ ...p, onlyCurrentGrind: !p.onlyCurrentGrind }))
                        }
                        className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-bold border transition-colors cursor-pointer ${
                          params.onlyCurrentGrind
                            ? 'bg-[#059669]/10 border-[#059669]/40 text-[#059669] dark:text-[#10B981]'
                            : 'bg-[#F7F9FC] dark:bg-[#161F30] border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8]'
                        }`}
                      >
                        {params.onlyCurrentGrind
                          ? t('racelab.currentGrindOnly')
                          : t('racelab.includePreGrind')}
                      </button>
                    </div>
                  </>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                      {tx('Minst antall tester', 'Minimum tests')}
                    </label>
                    <select
                      value={params.minTests}
                      onChange={(e) =>
                        setParams((p) => ({ ...p, minTests: Number(e.target.value) }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-mono"
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {tx(`Minst ${n}`, `At least ${n}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                      {tx('Vekt på nye tester', 'Weight on recent tests')}
                    </label>
                    <select
                      value={params.recencyHalfLifeDays}
                      onChange={(e) =>
                        setParams((p) => ({ ...p, recencyHalfLifeDays: Number(e.target.value) }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-mono"
                    >
                      <option value={90}>{tx('Halvert etter 90 dager', 'Halved after 90 days')}</option>
                      <option value={180}>{tx('Halvert etter 180 dager', 'Halved after 180 days')}</option>
                      <option value={365}>{tx('Halvert etter ett år', 'Halved after one year')}</option>
                      <option value={730}>{tx('Halvert etter to år', 'Halved after two years')}</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* Right: Ranked Race Recommendations */}
        <div className="lg:col-span-8 space-y-5">
          {!topResult ? (
            <Card>
              <div className="py-12 text-center space-y-3">
                <Sliders size={28} className="mx-auto text-[#94A3B8]" />
                <h3 className="font-display text-lg font-bold">
                  {tx('Ingen tester på likt føre', 'No tests in similar conditions')}
                </h3>
                <p className="text-sm text-[#475569] dark:text-[#94A3B8] max-w-md mx-auto">
                  {tx(
                    'Velg færre tester som krav, eller logg en test på føre som ligner.',
                    'Require fewer tests, or log a test in similar conditions.'
                  )}
                </p>
              </div>
            </Card>
          ) : (
            <>
              {/* #1 Hero Race Call */}
              <div className="bg-white dark:bg-[#111827] border-2 border-[#0066FF] dark:border-[#00D2FF] rounded-2xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-mono uppercase tracking-[0.14em] text-[#0066FF] dark:text-[#00D2FF] font-bold">
                      {tx('Førstevalg', 'First choice')} · {activePreset.name.split('—')[0].trim()} · {tx('luft', 'air')}{' '}
                      {params.airTemp} °C · {tx('snø', 'snow')} {params.snowTemp} °C
                    </p>
                    <h2 className="font-display text-3xl font-extrabold tracking-tight">
                      {topResult.title}
                    </h2>
                    <p className="text-sm font-mono text-[#475569] dark:text-[#94A3B8]">
                      {topResult.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      <div className="text-[11px] font-mono uppercase text-[#475569] dark:text-[#94A3B8]">
                        {tx('Treff', 'Match')}
                      </div>
                      <div className="font-mono text-4xl font-extrabold tabular-nums text-[#0066FF] dark:text-[#00D2FF]">
                        {topResult.compositeScore}
                        <span className="text-base font-normal text-[#94A3B8]">/100</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Telemetry Metrics Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#E2E8F0] dark:border-[#1E293B]">
                  <div>
                    <div className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8]">
                      {tx('Z-verdi', 'Z-score')}
                    </div>
                    <div className="font-mono text-lg font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                      {topResult.bayesianZ > 0 ? '+' : ''}
                      {topResult.bayesianZ.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8]">
                      {tx('Elo', 'Elo')}
                    </div>
                    <div className="font-mono text-lg font-bold tabular-nums">{topResult.elo}</div>
                  </div>
                  <div>
                    <div className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8]">
                      {tx('Likt føre', 'Similar conditions')}
                    </div>
                    <div className="font-mono text-lg font-bold tabular-nums">
                      {topResult.avgConditionMatchPct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8]">
                      {tx('Sikkerhet (', 'Confidence (')}{topResult.sampleCount} {tx('tester)', 'tests)')}
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="flex-1 h-2 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] overflow-hidden">
                        <div
                          className="h-full bg-[#059669] dark:bg-[#10B981]"
                          style={{ width: `${topResult.confidencePct}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs font-bold tabular-nums">
                        {topResult.confidencePct}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Evidence & Physics Breakdown */}
                {topResult.factors.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {topResult.factors.map((f) => (
                      <div
                        key={f.label}
                        className="px-3.5 py-2.5 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] flex items-start gap-2.5"
                      >
                        {f.impact === 'positive' ? (
                          <CheckCircle2
                            size={15}
                            className="text-[#059669] dark:text-[#10B981] shrink-0 mt-0.5"
                          />
                        ) : f.impact === 'negative' ? (
                          <AlertCircle size={15} className="text-red-500 shrink-0 mt-0.5" />
                        ) : (
                          <Sparkles size={15} className="text-[#D97706] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold">{f.label}</div>
                          <div className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                            {f.detail}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {topResult.ski && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0] dark:border-[#1E293B] text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
                    <span>
                      {tx('Spenn: FA ', 'Camber: FA ')}{topResult.ski.fa ?? '—'} · HR{' '}
                      {topResult.ski.hr ? `${topResult.ski.hr.toFixed(1)}mm` : '—'} · P1{' '}
                      {topResult.ski.p1 ?? '—'} · P2 {topResult.ski.p2 ?? '—'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectSki(topResult.ski!.id)}
                      className="text-[#0066FF] dark:text-[#00D2FF] font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      {tx('Se skiprofilen ', 'See ski profile ')}<ChevronRight size={14} />
                    </button>
                  </div>
                )}
              </div>

              {/* Ranked Shortlist Table */}
              <Card
                title={
                  params.target === 'Ski'
                    ? tx('Skiene rangert', 'Skis ranked')
                    : params.target === 'Grind'
                    ? tx('Slip rangert', 'Grinds ranked')
                    : tx('Smøring rangert', 'Wax ranked')
                }
                subtitle={tx('Anslått avstand til nummer 1, regnet ut fra testene dine', 'Estimated gap to number 1, based on your tests')}
                noPadding
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[640px]">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F7F9FC] dark:bg-[#161F30] text-[11px] font-mono uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                        <th className="py-3 px-4">{tx('Plass', 'Rank')}</th>
                        <th className="py-3 px-4">{tx('Valg', 'Choice')}</th>
                        <th className="py-3 px-4">{tx('Treff', 'Match')}</th>
                        <th className="py-3 px-4">{tx('Bak', 'Behind')}</th>
                        <th className="py-3 px-4">{tx('Z', 'Z')}</th>
                        <th className="py-3 px-4">{tx('Likt føre', 'Similar')}</th>
                        <th className="py-3 px-4">{tx('Tester', 'Tests')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] text-sm">
                      {results.slice(0, 12).map((item, idx) => (
                        <tr
                          key={item.id}
                          onClick={() => item.ski && onSelectSki(item.ski.id)}
                          className={`transition-colors ${
                            item.ski
                              ? 'hover:bg-[#F7F9FC] dark:hover:bg-[#161F30]/70 cursor-pointer'
                              : ''
                          }`}
                        >
                          <td className="py-3 px-4 font-mono font-bold tabular-nums">
                            {idx === 0 ? (
                              <span className="text-[#0066FF] dark:text-[#00D2FF]">#1</span>
                            ) : (
                              `#${idx + 1}`
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-[#0E1726] dark:text-[#F1F5F9]">
                              {item.title}
                            </div>
                            <div className="text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
                              {item.subtitle}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono font-bold tabular-nums">
                            {item.compositeScore}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums">
                            {idx === 0 ? (
                              <span className="text-[#059669] dark:text-[#10B981] font-bold">
                                {tx('Best', 'Best')}
                              </span>
                            ) : (
                              <span className="text-[#475569] dark:text-[#94A3B8]">
                                +{item.projectedLagCm} cm
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums">
                            {item.bayesianZ > 0 ? '+' : ''}
                            {item.bayesianZ.toFixed(2)}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#475569] dark:text-[#94A3B8]">
                            {item.avgConditionMatchPct}%
                          </td>
                          <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#475569] dark:text-[#94A3B8]">
                            {item.sampleCount}T · {item.confidencePct}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}
        </div>
      </div>

      {/* PRINT-ONLY RACE-DAY WAX CABIN BRIEF */}
      <div className="hidden print-only space-y-6 text-[#0E1726]">
        <div className="flex items-start justify-between border-b-2 border-[#0E1726] pb-3">
          <div>
            <div className="font-mono text-xs uppercase tracking-widest font-bold">
              {tx('GodGlid · Plan for renndagen', 'GodGlid · Race day plan')}
            </div>
            <h1 className="font-display text-2xl font-extrabold mt-1">
              {venueTitle}
            </h1>
            <div className="text-xs font-mono mt-1">
              {tx('Lag: ', 'Team: ')}{teamProfile?.name || tx('Smørelaget', 'Service Team')} {tx('· Utøver: ', '· Athlete: ')}{athleteLabel} {tx('· Skrevet ut:', '· Printed:')}{' '}
              {new Date().toLocaleDateString()}
            </div>
          </div>
          <div className="text-right font-mono text-xs space-y-0.5">
            <div>
              {tx('Luft: ', 'Air: ')}<strong>{params.airTemp}°C</strong> {tx('/ Snø: ', '/ Snow: ')}<strong>{params.snowTemp}°C</strong>
            </div>
            <div>
              {tx('Fuktighet: ', 'Humidity: ')}<strong>{params.humidity}%</strong> {tx('· Høyde:', '· Altitude:')}{' '}
              <strong>{activePreset.elevationM}m</strong>
            </div>
            <div>
              {tx('Snø: ', 'Snow: ')}<strong>{term(params.grainShape)}</strong> {tx('· Spor:', '· Track:')}{' '}
              <strong>{term(params.trackState)}</strong>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider flex items-center gap-1.5">
            <Layers size={14} /> {tx('De seks beste parene', 'Six best pairs')}
          </h2>
          <table className="w-full text-left border-collapse text-xs font-mono border border-[#CBD5E1]">
            <thead>
              <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1]">
                <th className="py-2 px-2">#</th>
                <th className="py-2 px-2">{tx('Skipar', 'Ski Pair')}</th>
                <th className="py-2 px-2">{tx('Slip / type', 'Grind / type')}</th>
                <th className="py-2 px-2">FA / HR / P1-P2</th>
                <th className="py-2 px-2">{tx('Treff', 'Match')}</th>
                <th className="py-2 px-2">{tx('Z', 'Z')}</th>
                <th className="py-2 px-2">Elo</th>
                <th className="py-2 px-2">{tx('Bak', 'Behind')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CBD5E1]">
              {printBriefSkis.map((item, idx) => (
                <tr key={item.id}>
                  <td className="py-2 px-2 font-bold">{idx + 1}</td>
                  <td className="py-2 px-2 font-bold">{item.title}</td>
                  <td className="py-2 px-2">
                    {item.ski?.grind || tx('ukjent slip', 'unknown grind')} · {term(item.ski?.construction || '–')}
                  </td>
                  <td className="py-2 px-2">
                    {item.ski?.fa ?? '—'} / {item.ski?.hr ? `${item.ski.hr.toFixed(1)}` : '—'} /{' '}
                    {item.ski?.p1 ?? '—'}-{item.ski?.p2 ?? '—'}
                  </td>
                  <td className="py-2 px-2 font-bold">{item.compositeScore}</td>
                  <td className="py-2 px-2">{item.bayesianZ.toFixed(2)}</td>
                  <td className="py-2 px-2">{item.elo}</td>
                  <td className="py-2 px-2">{idx === 0 ? tx('Best', 'Best') : `+${item.projectedLagCm}cm`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="border border-[#CBD5E1] rounded-lg p-3 space-y-2">
            <h3 className="font-display text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
              <Droplets size={13} /> {tx('Beste slip', 'Best grinds')}
            </h3>
            {printBriefGrinds.length === 0 ? (
              <p className="text-xs font-mono">{tx('Ingen slip med tester på likt føre.', 'No grinds tested in similar conditions.')}</p>
            ) : (
              printBriefGrinds.map((g, i) => (
                <div key={g.id} className="flex justify-between text-xs font-mono">
                  <span>
                    {i + 1}. <strong>{g.title}</strong> ({g.subtitle})
                  </span>
                  <span>{tx('Treff ', 'Match ')}{g.compositeScore}</span>
                </div>
              ))
            )}
          </div>

          <div className="border border-[#CBD5E1] rounded-lg p-3 space-y-2">
            <h3 className="font-display text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
              <FlaskConical size={13} /> {tx('Beste smøring og topping', 'Best wax and topping')}
            </h3>
            {printBriefProducts.length === 0 ? (
              <p className="text-xs font-mono">{tx('Ingen produkttester ennå.', 'No product tests yet.')}</p>
            ) : (
              printBriefProducts.map((p, i) => (
                <div key={p.id} className="flex justify-between text-xs font-mono">
                  <span>
                    {i + 1}. <strong>{p.title}</strong>
                  </span>
                  <span>{tx('Treff ', 'Match ')}{p.compositeScore}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="border border-[#CBD5E1] rounded-lg p-3 space-y-4">
          <div className="text-xs font-mono uppercase font-bold">
            {tx('Endelig valg på rennmorgenen', 'Final choice on race morning')}
          </div>
          <div className="grid grid-cols-3 gap-4 pt-4 text-xs font-mono">
            <div className="border-t border-[#94A3B8] pt-1">{tx('Valgt par #', 'Selected pair #')}</div>
            <div className="border-t border-[#94A3B8] pt-1">{tx('Håndstruktur', 'Hand structure')}</div>
            <div className="border-t border-[#94A3B8] pt-1">{tx('Signatur', 'Signature')}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  MapPin,
  Plus,
  Minus,
  Trash2,
  Star,
  Check,
  Loader2,
  Swords,
  FlaskConical,
  Wind,
  Save,
  Sparkles,
  Hand,
  EyeOff,
  QrCode,
  Share2,
  User,
  X,
} from 'lucide-react';
import { Athlete, SavedPlace, Ski, Tester, TestResult, TestSession } from '../types';
import { useI18n } from '../src/lib/i18n';
import { productPresets } from '../src/lib/productPresets';
import { readScannedTable, unknownPairs, type ScannedTable } from '../src/lib/scannedTables';
import { buildSheetOcrPrompt, ParsedAiSheetResult } from '../src/lib/aiBridgeService';
import { knockoutResults, setEntrants, type KnockoutState } from '../src/lib/knockout';
import { EMPTY_SOLO, type SoloResult, type SoloTest } from '../src/lib/soloTest';
import { loadBlindDraft, loadTestDraft, saveTestDraft } from '../src/lib/testDraft';
import { fetchPlaceName, fetchWeatherAt, getPosition } from '../src/lib/weatherService';
import { placeId, placeNear, toSavedPlace, type Coordinates } from '../src/lib/places';
import { Card } from './Card';
import { BlindTestRunner } from './BlindTestRunner';
import { SoloTestPanel } from './SoloTestPanel';
import { DuelMode } from './DuelMode';
import { WatchPanel } from './WatchPanel';
import { loadWatchLink } from '../src/lib/watch';
import { ScrollRuler } from './ScrollRuler';
import { AiBridgeModal } from './AiBridgeModal';
import { describeSki } from '../src/lib/describeSki';
import { freePairId } from '../src/lib/people';

interface SessionInputProps {
  skis: Ski[];
  athletes: Athlete[];
  testers: Tester[];
  /** Owner of the pairs added here. */
  myAthleteId: string;
  myName: string;
  waxInventory: string[];
  sessions: TestSession[];
  onSaveSession: (session: TestSession) => Promise<void> | void;
  /** Saves every table from a photo as its own test. */
  onSaveScanned: (payload: { skis: Ski[]; sessions: TestSession[] }) => Promise<void> | void;
  onAddSkis?: (newSkis: Ski[]) => Promise<void> | void;
  onOpenQrScan?: (onScanned: (skiId: string) => void) => void;
  onShareSessionToCommunity?: (sessionId: string) => void;
  /** Places from earlier tests, suggested while typing. */
  knownPlaces?: string[];
  /** Places with a position. */
  places: SavedPlace[];
  onAddPlace: (place: SavedPlace) => void;
  /** Pairs to test, chosen on the front page. */
  presetSkiIds?: string[];
}

type InputMode = 'glide' | 'blind' | 'kick' | 'product' | 'solo' | 'ocr';

const NO_DUELS: KnockoutState = { slots: [], winners: {}, gaps: {} };

export const SessionInput: React.FC<SessionInputProps> = ({
  skis,
  athletes,
  testers,
  myAthleteId,
  myName,
  waxInventory,
  sessions,
  onSaveSession,
  onSaveScanned,
  onAddSkis,
  onOpenQrScan,
  onShareSessionToCommunity,
  presetSkiIds,
  knownPlaces = [],
  places,
  onAddPlace,
}) => {
  const { lang, t, tx, term } = useI18n();
  const [draft] = useState(loadTestDraft);
  const draftInProgress = !!draft && (draft.results.length > 0 || draft.knockout.slots.some(Boolean) || !!draft.solo?.ids?.length || !!draft.scanned?.length);
  const presetSkis = (presetSkiIds || [])
    .map((id) => skis.find((s) => s.id === id))
    .filter((s): s is Ski => !!s);
  const presetResults = (): TestResult[] =>
    presetSkis.map((ski, i) => ({
      id: `res_${Date.now()}_${ski.id}`,
      ski_id: ski.id,
      rank: i + 1,
      diff_cm: 0,
      grind: ski.grind,
      structure: ski.structure || 'None',
    }));
  const [showDraftNotice, setShowDraftNotice] = useState(draftInProgress);
  const [mode, setMode] = useState<InputMode>(() =>
    draftInProgress ? (draft.mode === 'bracket' ? 'glide' : (draft.mode as InputMode)) : loadBlindDraft() && !presetSkis.length ? 'blind' : 'glide'
  );
  // On a phone the less used fields are folded away, so the test itself is close
  const [showMoreConditions, setShowMoreConditions] = useState(false);
  const moreConditionsClass = showMoreConditions ? '' : 'hidden sm:block';
  const [showConditions, setShowConditions] = useState(false);
  const endsWithDuels = mode === 'glide' || mode === 'product';
  /** Set when the result is entered by hand instead of in duels. */
  const [byHand, setByHand] = useState(false);
  const [gloveMode, setGloveMode] = useState(false);
  const [aiBridgeOpen, setAiBridgeOpen] = useState(false);
  const [lastSavedSessionId, setLastSavedSessionId] = useState<string | null>(null);

  // Environment Metadata
  const [date, setDate] = useState(() =>
    draftInProgress ? draft.date : new Date().toLocaleDateString('sv-SE')
  );
  // The place and snow from an earlier test today are kept, but not from another day
  const conditions = draftInProgress || draft?.date === new Date().toLocaleDateString('sv-SE') ? draft : null;
  const [location, setLocation] = useState(conditions?.location ?? '');
  const [airTemp, setAirTemp] = useState<string>(conditions?.airTemp ?? '');
  const [snowTemp, setSnowTemp] = useState<string>(conditions?.snowTemp ?? '');
  const [humidity, setHumidity] = useState<string>(conditions?.humidity ?? '');
  const [snowType, setSnowType] = useState(conditions?.snowType ?? 'Unknown');
  const [grainShape, setGrainShape] = useState<TestSession['grain_shape']>(
    conditions?.grainShape ?? null
  );
  const [trackState, setTrackState] = useState<TestSession['track_state']>(
    conditions?.trackState ?? null
  );
  const [testerName, setTesterName] = useState(myName);
  const [notes, setNotes] = useState(draft?.notes ?? '');
  const [productCategory, setProductCategory] =
    useState<NonNullable<TestSession['product_category']>>(draft?.productCategory ?? 'Topping');

  // Weather GPS State
  const [gpsLoading, setGpsLoading] = useState(false);
  /** What the position filled in. */
  const [here, setHere] = useState<
    | (Coordinates & {
        name: string;
        airTemp: string;
        humidity: string;
        /** Not one of the saved places, and precise enough to become one. */
        isNew: boolean;
        /** Filled in without a tap, so the test may be from somewhere else. */
        unasked: boolean;
      })
    | null
  >(null);
  const latest = useRef({ location, airTemp, humidity });
  latest.current = { location, airTemp, humidity };
  const isKnownPlace = (name: string) => places.some((p) => p.id === placeId(name));
  const [statusMessage, setStatusMessage] = useState<{
    type: 'info' | 'error' | 'success';
    text: string;
  } | null>(null);

  // Active Heat Results
  const [results, setResults] = useState<TestResult[]>(() =>
    draftInProgress ? draft.results : presetResults()
  );
  const [quickSkiSearch, setQuickSkiSearch] = useState('');
  const [newProductInput, setNewProductInput] = useState('');

  const [knockout, setKnockout] = useState<KnockoutState>(draft?.knockout ?? NO_DUELS);
  const [dueling, setDueling] = useState(draftInProgress && !!draft.dueling && draft.knockout.slots.length > 1);
  const [ocrTables, setOcrTables] = useState<ScannedTable[]>(draft?.scanned ?? []);
  const [solo, setSolo] = useState<SoloTest>(draft?.solo?.ids ? draft.solo : EMPTY_SOLO);

  const draftValues = {
    mode,
    date,
    location,
    airTemp,
    snowTemp,
    humidity,
    snowType,
    grainShape,
    trackState,
    notes,
    productCategory,
    results,
    knockout,
    dueling,
    solo,
    scanned: ocrTables,
  };
  const draftJson = JSON.stringify(draftValues);
  useEffect(() => saveTestDraft(JSON.parse(draftJson)), [draftJson]);

  const clearTest = (nextResults: TestResult[] = []) => {
    setResults(nextResults);
    setNotes('');
    setKnockout(NO_DUELS);
    setDueling(false);
    setByHand(false);
    setSolo(EMPTY_SOLO);
    setShowDraftNotice(false);
  };

  // Server AI OCR State
  const [ocrType, setOcrType] = useState<'Glide' | 'Product'>('Glide');
  const [ocrLoading, setOcrLoading] = useState(false);

  const [saving, setSaving] = useState(false);

  const ownerNames = useMemo(() => new Map(athletes.map((a) => [a.id, a.name])), [athletes]);
  /** Empty for the user's own pairs. */
  const friendName = (ski: Ski) => (ski.owner_id === myAthleteId ? '' : ownerNames.get(ski.owner_id) ?? '');

  const availableSkis = useMemo(() => {
    const words = quickSkiSearch.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const used = new Set(results.map((r) => r.ski_id));
    return skis
      .filter((s) => s.is_active && !used.has(s.id))
      .filter((s) => {
        const text = [s.id, s.nickname, s.grind, s.brand, s.model, ownerNames.get(s.owner_id)].join(' ').toLowerCase();
        return words.every((word) => text.includes(word));
      })
      .sort((a, b) => Number(b.owner_id === myAthleteId) - Number(a.owner_id === myAthleteId));
  }, [skis, results, quickSkiSearch, ownerNames, myAthleteId]);

  /** Fills in the place and weather where the user stands. Without a tap it only fills empty fields. */
  const locateTest = async (tapped: boolean) => {
    setGpsLoading(true);
    if (tapped) setStatusMessage(null);
    try {
      const position = await getPosition();
      if (!position) {
        if (tapped) {
          setStatusMessage({
            type: 'error',
            text: tx('Appen fikk ikke tilgang til posisjonen din.', 'The app could not get your position.'),
          });
        }
        return;
      }
      const near = placeNear(position, places);
      const [name, weather] = await Promise.all([
        near ? near.name : fetchPlaceName(position, lang).catch(() => ''),
        fetchWeatherAt(position).catch(() => null),
      ]);
      // The user may have typed while this was loading
      const typed = latest.current;
      // A name the user wrote for this spot is better than the one on the map
      const keepsName = typed.location.trim() !== '' && (!tapped || (!near && !isKnownPlace(typed.location)));
      if (!keepsName && name) setLocation(name);
      const fillsAir = !!weather && (tapped || typed.airTemp === '');
      const fillsHumidity = weather?.humidity != null && (tapped || typed.humidity === '');
      if (fillsAir) setAirTemp(weather.airTemp.toFixed(1));
      if (fillsHumidity) setHumidity(String(weather.humidity));
      setHere(
        keepsName && !tapped
          ? null
          : {
              latitude: position.latitude,
              longitude: position.longitude,
              name,
              airTemp: fillsAir ? weather.airTemp.toFixed(1) : '',
              humidity: fillsHumidity ? String(weather.humidity) : '',
              // A rough position, as on a computer without GPS, would put the place in the wrong spot
              isNew: !near && position.accuracy <= 1000,
              unasked: !tapped,
            }
      );
      if (!tapped) return;
      setStatusMessage(
        weather
          ? {
              type: 'success',
              text: name || keepsName
                ? tx('Hentet sted, lufttemperatur og fuktighet. Mål snøtemperaturen selv.', 'Loaded the place, air temperature and humidity. Measure the snow temperature yourself.')
                : tx('Hentet lufttemperatur og fuktighet. Skriv inn stedet selv.', 'Loaded air temperature and humidity. Type the place yourself.'),
            }
          : {
              type: 'error',
              text: tx('Fikk ikke kontakt med værtjenesten Open-Meteo.', 'Could not reach the Open-Meteo weather service.'),
            }
      );
    } finally {
      setGpsLoading(false);
    }
  };

  // Once the browser may use the position, a new test finds its own place and weather
  useEffect(() => {
    if (draftInProgress) return;
    navigator.permissions
      ?.query({ name: 'geolocation' })
      .then((permission) => permission.state === 'granted' && locateTest(false))
      .catch(() => undefined);
  }, []);

  const isTypedOver = !!here?.unasked && location.trim() !== '' && location !== here.name;
  const savesPlace = !!here?.isNew && location.trim() !== '' && !isKnownPlace(location) && !isTypedOver;
  const saveNewPlace = () => {
    if (here && savesPlace) onAddPlace(toSavedPlace({ ...here, name: location }));
    setHere(null);
  };

  const addSkiToHeat = (ski: Ski) => {
    setResults((prev) => [
      ...prev,
      {
        id: `res_${Date.now()}_${ski.id}`,
        ski_id: ski.id,
        rank: prev.length + 1,
        diff_cm:
          mode === 'kick' || prev.length === 0 ? 0 : prev[prev.length - 1]?.diff_cm || 0,
        grind: ski.grind,
        structure: ski.structure || 'None',
      },
    ]);
  };

  // Unknown pairs are registered in the ski park when the test is saved
  const typedSkiId = quickSkiSearch.trim().replace(/^#/, '');
  const canAddTypedSki =
    /^[\p{L}\p{N}_-]{1,40}$/u.test(typedSkiId) &&
    !skis.some((s) => s.owner_id === myAthleteId && s.id.toLowerCase() === typedSkiId.toLowerCase()) &&
    !results.some((r) => r.ski_id?.toLowerCase() === typedSkiId.toLowerCase());
  // A friend may have a pair with the same number
  const newPairId = freePairId(
    typedSkiId,
    athletes.find((a) => a.id === myAthleteId) ?? { id: myAthleteId, avatar_initials: myName.slice(0, 2).toUpperCase() },
    new Set(skis.map((s) => s.id))
  );

  // Pairs the ski park does not know yet; a mixed-up technique would hide them from the right ranking
  const hasNewPairs = results.some((r) => r.ski_id && !skis.some((s) => s.id === r.ski_id));
  const knownTechnique = skis.find((s) => results.some((r) => r.ski_id === s.id))?.technique;
  const [chosenTechnique, setChosenTechnique] = useState<Ski['technique'] | null>(null);
  const newPairTechnique: Ski['technique'] =
    mode === 'kick' ? 'Classic' : chosenTechnique ?? knownTechnique ?? 'Skate';

  const addNewSkiToHeat = (id: string) => {
    addSkiToHeat({
      id,
      owner_id: myAthleteId,
      brand: 'Unknown',
      model: '',
      technique: newPairTechnique,
      construction: 'Universal',
      grind: '',
      structure: '',
      is_active: true,
      created_at: new Date().toISOString(),
    });
    setQuickSkiSearch('');
  };

  const addProductToHeat = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed || results.some((r) => r.product_name === trimmed)) return;
    setResults((prev) => [
      ...prev,
      {
        id: `res_${Date.now()}_${prev.length}`,
        bib: String(prev.length + 1),
        product_name: trimmed,
        rank: prev.length + 1,
        diff_cm: prev.length === 0 ? 0 : prev[prev.length - 1]?.diff_cm || 0,
      },
    ]);
    setNewProductInput('');
  };

  const updateResult = (id: string, patch: Partial<TestResult>) => {
    setResults((prev) => {
      const updated = prev.map((r) => (r.id === id ? { ...r, ...patch } : r));
      if (patch.diff_cm !== undefined) {
        // Re-sort by diff_cm ascending and re-assign ranks cleanly
        const sorted = [...updated].sort((a, b) => (a.diff_cm || 0) - (b.diff_cm || 0));
        return sorted.map((r, idx) => ({ ...r, rank: idx + 1 }));
      }
      if ('kick_score' in patch || 'glide_score' in patch) {
        const score = (r: TestResult) => (r.kick_score ?? 0) * 100 + (r.glide_score ?? 0);
        return [...updated]
          .sort((a, b) => score(b) - score(a))
          .map((r, idx) => ({ ...r, rank: idx + 1 }));
      }
      return updated;
    });
  };

  const stepDiff = (id: string, delta: number) => {
    const target = results.find((r) => r.id === id);
    if (!target) return;
    const next = Math.max(0, (target.diff_cm || 0) + delta);
    updateResult(id, { diff_cm: next });
    if (navigator.vibrate) navigator.vibrate(12);
  };

  const moveRank = (idx: number, dir: -1 | 1) => {
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= results.length) return;
    const copy = [...results];
    const tmp = copy[idx];
    copy[idx] = copy[swapIdx];
    copy[swapIdx] = tmp;
    // The pairs swap places; the measured gaps stay with the places
    setResults(copy.map((r, i) => ({ ...r, rank: i + 1, diff_cm: results[i].diff_cm })));
  };

  const removeResult = (id: string) => {
    setResults((prev) =>
      prev.filter((r) => r.id !== id).map((r, i) => ({ ...r, rank: i + 1 }))
    );
  };

  // Duels work for pairs and for products, by the id or name each result has
  const entrantId = (r: TestResult) => r.ski_id || r.product_name || '';
  const entrants = Array.from(new Set(results.map(entrantId).filter(Boolean)));
  const canDuel = (mode === 'glide' || mode === 'product') && entrants.length > 1;
  // Before anything is measured, a phone only needs to show which pairs are in
  const compact = endsWithDuels && !byHand && results.every((r) => !r.diff_cm);
  const duelsRun = Object.keys(knockout.winners).length;

  // A test may be under way on the watch although nothing is typed here, such as the day after
  const [watchPending] = useState(() => !!loadWatchLink()?.testId);

  // The list is sorted by result afterwards, so the order of the duels is kept while the entrants are the same
  const staying = knockout.slots.filter((id) => entrants.includes(id));
  const duelOrder = [...staying, ...entrants.filter((id) => !staying.includes(id))];

  const startDuels = () => {
    const sameEntrants = knockout.slots.length === entrants.length && staying.length === entrants.length;
    if (!sameEntrants) setKnockout(setEntrants(knockout, duelOrder));
    setStatusMessage(null);
    setDueling(true);
  };

  const changeDuels = (next: KnockoutState, testMode = mode) => {
    setKnockout(next);
    const standings = knockoutResults(next);
    if (!standings) return;
    setResults((prev) =>
      standings.map(({ ski_id, rank, diff_cm }) => ({
        ...prev.find((r) => entrantId(r) === ski_id)!,
        rank,
        diff_cm,
        is_race_pair: testMode === 'glide' ? rank === 1 : undefined,
      }))
    );
  };

  const takeWatchDuels = (next: KnockoutState, testMode: 'glide' | 'product') => {
    const missing = next.slots.some((id) => !entrants.includes(id));
    if (missing || entrants.length !== next.slots.length) {
      setMode(testMode);
      setResults(
        next.slots.map((id, i) => {
          const base = { id: `watch_${Date.now()}_${i}`, rank: i + 1, diff_cm: 0 };
          if (testMode === 'product') return { ...base, product_name: id, bib: String(i + 1) };
          const ski = skis.find((s) => s.id === id);
          return { ...base, ski_id: id, grind: ski?.grind, structure: ski?.structure || 'None' };
        })
      );
    }
    changeDuels(next, testMode);
  };

  const closeDuels = useCallback(() => setDueling(false), []);

  const describeEntrant = (id: string) => {
    if (mode === 'product') return { title: id, detail: '' };
    const ski = skis.find((s) => s.id === id);
    const detail = ski ? [friendName(ski), describeSki(ski, term)].filter(Boolean).join(' · ') : '';
    return { title: ski?.nickname || `#${id}`, detail };
  };

  const applySoloResult = ({ standings }: SoloResult) => {
    const { ids, lengths, category, before } = solo;
    setResults(
      standings.map(({ id, rank, diff_cm }) => {
        const base = { id: `solo_${Date.now()}_${rank}`, rank, diff_cm };
        if (category) return { ...base, product_name: id, bib: String(ids.indexOf(id) + 1) };
        const ski = skis.find((s) => s.id === id);
        return {
          ...base,
          ski_id: id,
          grind: ski?.grind,
          structure: ski?.structure || 'None',
          is_race_pair: rank === 1,
        };
      })
    );
    const averages = standings
      .map((s) => `${category ? s.id : `#${s.id}`} ${s.averageM.toFixed(2).replace('.', lang === 'no' ? ',' : '.')} m`)
      .join(', ');
    const runs = lengths.length / ids.length;
    setNotes((prev) =>
      [
        tx(
          `Testet alene, ${runs} drag per par${before ? ', nulltest trukket fra' : ''}. Snitt: ${averages}`,
          `Tested alone, ${runs} runs per pair${before ? ', zero test taken away' : ''}. Averages: ${averages}`
        ),
        prev,
      ]
        .filter(Boolean)
        .join('\n')
    );
    setSolo(EMPTY_SOLO);
    setShowDraftNotice(false);
    if (category) setProductCategory(category);
    setMode(category ? 'product' : 'glide');
    setStatusMessage({
      type: 'success',
      text: tx('Resultatet er regnet ut. Se over og lagre.', 'The result is calculated. Check it and save.'),
    });
  };

  // Server-Side Gemini AI Sheet OCR Handler
  const handleScanFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setOcrLoading(true);
    setStatusMessage(null);
    setOcrTables([]);

    try {
      const images: { data: string; mimeType: string }[] = [];
      for (const file of (Array.from(files) as File[]).slice(0, 4)) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const raw = String(reader.result || '');
            const comma = raw.indexOf(',');
            resolve(comma >= 0 ? raw.slice(comma + 1) : raw);
          };
          reader.onerror = () => reject(new Error('Failed reading image file'));
          reader.readAsDataURL(file);
        });
        images.push({
          data: base64,
          mimeType: file.type || 'image/jpeg',
        });
      }

      const resp = await fetch('/api/ai/scan-sheet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ images, scanType: ocrType }),
      });

      // Static hosting has no scan endpoint and answers with an HTML page or 404/405
      if (!(resp.headers.get('content-type') || '').includes('application/json')) {
        setAiBridgeOpen(true);
        setStatusMessage({
          type: 'info',
          text:
            lang === 'no'
              ? 'Direkte skanning er ikke satt opp her. Bruk din egen ChatGPT, Claude eller Gemini i vinduet som åpnet seg.'
              : 'Direct scanning is not set up here. Use your own ChatGPT, Claude or Gemini in the window that opened.',
        });
        return;
      }

      const payload = await resp.json();
      if (!resp.ok) {
        throw new Error(payload?.error || 'AI scanner returned an error.');
      }

      if (payload.header) {
        if (payload.header.location) setLocation(payload.header.location);
        if (payload.header.date) setDate(payload.header.date);
        if (typeof payload.header.air_temp === 'number')
          setAirTemp(String(payload.header.air_temp));
        if (typeof payload.header.snow_temp === 'number')
          setSnowTemp(String(payload.header.snow_temp));
        if (typeof payload.header.humidity === 'number')
          setHumidity(String(payload.header.humidity));
      }

      const tables: ScannedTable[] = Array.isArray(payload.tables) ? payload.tables : [];
      setOcrTables(tables);
      setStatusMessage({
        type: 'success',
        text: tx(`Fant ${tables.length} tabell(er) i bildet.`, `Found ${tables.length} table(s) in the photo.`),
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || tx('Klarte ikke å lese bildet. Prøv et skarpere bilde.', 'Could not read the photo. Try a sharper one.'),
      });
    } finally {
      setOcrLoading(false);
      e.target.value = '';
    }
  };

  const importOcrTable = (table: ScannedTable) => {
    const { isProduct, category, results: parsedResults } = readScannedTable(table, skis);
    setResults(parsedResults);
    setOcrTables((prev) => prev.filter((t) => t !== table));
    if (isProduct) setProductCategory(category);
    setMode(isProduct ? 'product' : 'glide');
    setStatusMessage({
      type: 'success',
      text: tx(
        `Hentet ${parsedResults.length} rader fra «${table.category}». Se over og lagre.`,
        `Loaded ${parsedResults.length} rows from "${table.category}". Check them and save.`
      ),
    });
  };

  // Friends at the same place can save at the same moment, so the time alone is not enough
  const newTestId = (kind = '') =>
    `${date}-${location.trim().replace(/[^a-zA-Z0-9]/g, '_')}-${kind}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

  const handleSave = async () => {
    if (results.length === 0) {
      setStatusMessage({ type: 'error', text: tx('Legg til minst ett par eller produkt før du lagrer.', 'Add at least one ski or product result before saving.') });
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    try {
      // Auto-register any unknown ski IDs imported via OCR so park stays synced
      if (mode !== 'product' && onAddSkis) {
        const existingIds = new Set(skis.map((s) => s.id));
        const missingSkis: Ski[] = [];
        for (const r of results) {
          if (r.ski_id && !existingIds.has(r.ski_id)) {
            existingIds.add(r.ski_id);
            missingSkis.push({
              id: r.ski_id,
              owner_id: myAthleteId,
              brand: 'Unknown',
              model: '',
              technique: newPairTechnique,
              construction: 'Universal',
              grind: r.grind || '',
              structure: 'None',
              is_active: true,
              created_at: new Date().toISOString(),
            });
          }
        }
        if (missingSkis.length > 0) {
          await onAddSkis(missingSkis);
        }
      }

      const session: TestSession = {
        id: newTestId(),
        date,
        location: location.trim() || tx('Ukjent sted', 'Unknown venue'),
        session_type: mode === 'product' ? 'Product' : 'Fleet',
        product_category: mode === 'product' ? productCategory : undefined,
        test_mode: mode === 'product' || mode === 'kick' ? 'Chemistry' : 'Hardware',
        protocol: mode === 'kick' ? 'Kick' : 'Glide',
        tester_name: testerName,
        air_temp: airTemp !== '' ? parseFloat(airTemp) : null,
        snow_temp: snowTemp !== '' ? parseFloat(snowTemp) : null,
        humidity: humidity !== '' ? parseFloat(humidity) : null,
        snow_type: snowType,
        grain_shape: grainShape,
        track_state: trackState,
        notes: notes.trim(),
        results: results.map((r, i) => ({ ...r, rank: i + 1 })),
      };

      saveNewPlace();
      await onSaveSession(session);
      setLastSavedSessionId(session.id);
      clearTest();
      // Saving can leave this page before the state above is stored
      saveTestDraft({
        ...draftValues,
        mode: ocrTables.length > 0 ? 'ocr' : mode,
        results: [],
        notes: '',
        knockout: NO_DUELS,
        dueling: false,
        solo: undefined,
      });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || tx('Testen ble ikke lagret. Prøv igjen.', 'The test was not saved. Try again.') });
    } finally {
      setSaving(false);
    }
  };

  const newPairs = unknownPairs(ocrTables, skis);

  const saveAllTables = async () => {
    setSaving(true);
    setStatusMessage(null);
    try {
      const technique = chosenTechnique ?? 'Skate';
      saveNewPlace();
      await onSaveScanned({
        skis: newPairs.map((id) => ({
          id,
          owner_id: myAthleteId,
          brand: 'Unknown',
          model: '',
          technique,
          construction: 'Universal',
          grind: '',
          structure: 'None',
          is_active: true,
          created_at: new Date().toISOString(),
        })),
        sessions: ocrTables.map((table, i) => {
          const { isProduct, category, results: rows } = readScannedTable(table, skis, i);
          return {
            id: newTestId(),
            date,
            location: location.trim() || tx('Ukjent sted', 'Unknown venue'),
            session_type: isProduct ? 'Product' : 'Fleet',
            product_category: isProduct ? category : undefined,
            test_mode: isProduct ? 'Chemistry' : 'Hardware',
            protocol: 'Glide',
            tester_name: testerName,
            air_temp: airTemp !== '' ? parseFloat(airTemp) : null,
            snow_temp: snowTemp !== '' ? parseFloat(snowTemp) : null,
            humidity: humidity !== '' ? parseFloat(humidity) : null,
            snow_type: snowType,
            grain_shape: grainShape,
            track_state: trackState,
            notes: [table.category, notes.trim()].filter(Boolean).join('\n'),
            results: rows,
          };
        }),
      });
      setOcrTables([]);
      clearTest();
      saveTestDraft({ ...draftValues, results: [], notes: '', knockout: NO_DUELS, solo: undefined, scanned: [] });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || tx('Testene ble ikke lagret. Prøv igjen.', 'The tests were not saved. Try again.') });
    } finally {
      setSaving(false);
    }
  };

  const handleCommitBlindResults = async (payload: {
    sessionType: 'Fleet' | 'Product';
    results: TestResult[];
    summaryNote: string;
  }) => {
    const session: TestSession = {
      id: newTestId('blind-'),
      date,
      location: location.trim() || tx('Ukjent sted', 'Unknown venue'),
      session_type: payload.sessionType,
      product_category: payload.sessionType === 'Product' ? productCategory : undefined,
      test_mode: payload.sessionType === 'Product' ? 'Chemistry' : 'Hardware',
      protocol: 'Glide',
      is_blind_test: true,
      tester_name: testerName,
      air_temp: airTemp !== '' ? parseFloat(airTemp) : null,
      snow_temp: snowTemp !== '' ? parseFloat(snowTemp) : null,
      humidity: humidity !== '' ? parseFloat(humidity) : null,
      snow_type: snowType,
      grain_shape: grainShape,
      track_state: trackState,
      notes: [payload.summaryNote, notes.trim()].filter(Boolean).join(' | '),
      results: payload.results,
    };
    saveNewPlace();
    await onSaveSession(session);
    setLastSavedSessionId(session.id);
  };

  const handleImportFromAiBridge = (parsed: ParsedAiSheetResult) => {
    if (parsed.header?.location) setLocation(parsed.header.location);
    if (parsed.header?.date) setDate(parsed.header.date);
    if (typeof parsed.header?.air_temp === 'number') setAirTemp(String(parsed.header.air_temp));
    if (typeof parsed.header?.snow_temp === 'number') setSnowTemp(String(parsed.header.snow_temp));
    if (typeof parsed.header?.humidity === 'number') setHumidity(String(parsed.header.humidity));
    setOcrTables(parsed.tables);
    setStatusMessage({
      type: 'success',
      text:
        lang === 'no'
          ? `Importerte ${parsed.tables.length} tabell(er) fra AI-bro. Trykk «Bruk i testen» under.`
          : `Imported ${parsed.tables.length} table(s) from AI Bridge. Tap "Use in the test" below.`,
    });
  };

  const modes: { id: InputMode; label: string; icon: React.ElementType }[] = [
    { id: 'glide', label: t('logger.glideTab'), icon: Wind },
    { id: 'blind', label: t('logger.blindTab'), icon: EyeOff },
    { id: 'kick', label: t('logger.kickTab'), icon: Check },
    { id: 'product', label: t('logger.productTab'), icon: FlaskConical },
    { id: 'solo', label: t('logger.soloTab'), icon: User },
    { id: 'ocr', label: t('logger.ocrTab'), icon: Camera },
  ];

  const temperatureRuler = (label: string, value: string, set: (value: string) => void, start = -5) => (
    <ScrollRuler
      min={-35}
      max={15}
      step={0.5}
      start={start}
      value={value === '' || Number.isNaN(parseFloat(value)) ? null : parseFloat(value)}
      label={label}
      unit="°C"
      onChange={(v) => set(String(v))}
    />
  );
  const degrees = (value: string) =>
    value === '' ? tx('ikke satt', 'not set') : `${value.replace('-', '−').replace('.', lang === 'no' ? ',' : '.')} °C`;
  // The snow is seldom far from the air temperature
  const snowStart = airTemp === '' ? -5 : Math.round(parseFloat(airTemp) * 2) / 2;
  const airLabel = tx('Lufttemperatur', 'Air temperature');
  const snowLabel = tx('Snøtemperatur', 'Snow temperature');

  const placeChips = knownPlaces.slice(0, 4).filter((place) => place !== location);

  const noteButton = 'h-11 px-3.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] text-sm font-semibold cursor-pointer';
  const placeNote = isTypedOver && here ? (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span>{tx(`Er du på ${location.trim()} nå?`, `Are you at ${location.trim()} now?`)}</span>
      <button type="button" onClick={() => setHere({ ...here, unasked: false })} className={noteButton}>
        {tx('Ja', 'Yes')}
      </button>
      <button
        type="button"
        onClick={() => {
          // The weather is from where the user is, not from where the test was
          // The ruler rounds to half degrees
          if (Math.abs(parseFloat(airTemp) - parseFloat(here.airTemp)) <= 0.25) setAirTemp('');
          if (humidity === here.humidity) setHumidity('');
          setHere(null);
        }}
        className={noteButton}
      >
        {tx('Nei, fjern været', 'No, remove the weather')}
      </button>
    </div>
  ) : savesPlace && here ? (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span>
        {tx(`${location.trim()} blir lagret med posisjonen din, så appen kjenner det igjen.`, `${location.trim()} will be saved with your position, so the app knows it next time.`)}{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">
          {tx('Kartdata © OpenStreetMap', 'Map data © OpenStreetMap')}
        </a>
      </span>
      <button type="button" onClick={() => setHere({ ...here, isNew: false })} className={noteButton}>
        {tx('Ikke lagre stedet', 'Do not save the place')}
      </button>
    </div>
  ) : null;

  const techniqueChooser = (current: Ski['technique']) => (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">{tx('De nye parene er', 'The new pairs are')}</span>
      {(['Skate', 'Classic'] as const).map((technique) => (
        <button
          key={technique}
          type="button"
          aria-pressed={current === technique}
          onClick={() => setChosenTechnique(technique)}
          className={`h-10 px-3 rounded-lg border text-sm font-semibold cursor-pointer ${
            current === technique
              ? 'bg-[#0E1726] dark:bg-[#F1F5F9] text-white dark:text-[#0E1726] border-transparent'
              : 'border-[#E2E8F0] dark:border-[#1E293B]'
          }`}
        >
          {technique === 'Skate' ? tx('Skøyteski', 'Skate skis') : tx('Klassiske ski', 'Classic skis')}
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t('logger.title')}
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] mt-0.5">
            {t('logger.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenQrScan && (mode === 'glide' || mode === 'kick') && (
            <button
              type="button"
              onClick={() =>
                onOpenQrScan((scannedId) => {
                  const found = skis.find((s) => s.id === scannedId);
                  if (found) {
                    addSkiToHeat(found);
                    setStatusMessage({ type: 'success', text: tx(`#${found.id} er med i testen.`, `#${found.id} is in the test.`) });
                  } else {
                    setStatusMessage({ type: 'error', text: tx(`Fant ikke #${scannedId} blant skiene.`, `#${scannedId} is not among your skis.`) });
                  }
                })
              }
              className="h-10 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:border-[#0066FF]/50 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <QrCode size={15} /> {t('sync.scanQr')}
            </button>
          )}
          <button
            type="button"
            onClick={() => setGloveMode((g) => !g)}
            className={`h-10 px-3.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              gloveMode
                ? 'bg-[#0E1726] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17] border-transparent'
                : 'bg-white dark:bg-[#111827] border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8]'
            }`}
          >
            <Hand size={15} /> {gloveMode ? `${t('logger.gloveMode')} ON` : t('logger.gloveMode')}
          </button>

          <button
            type="button"
            onClick={() => locateTest(true)}
            disabled={gpsLoading}
            className="h-10 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:border-[#0066FF]/50 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {gpsLoading ? <Loader2 size={14} className="animate-spin" /> : <MapPin size={14} />}
            {tx('Hent sted og vær', 'Get place and weather')}
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {modes.map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`h-10 px-4 rounded-lg text-xs font-bold border inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#0066FF] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17] border-transparent'
                  : 'bg-white dark:bg-[#111827] border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8] hover:text-[#0E1726] dark:hover:text-[#F1F5F9]'
              }`}
            >
              <Icon size={15} />
              {m.label}
            </button>
          );
        })}
      </div>

      {statusMessage && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-semibold border ${
            statusMessage.type === 'error'
              ? 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400'
              : statusMessage.type === 'success'
              ? 'bg-[#059669]/10 border-[#059669]/30 text-[#059669] dark:text-[#10B981]'
              : 'bg-[#0066FF]/10 border-[#0066FF]/30 text-[#0066FF] dark:text-[#00D2FF]'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {showDraftNotice && (
        <div className="px-4 py-3 rounded-xl border border-[#0066FF]/30 bg-[#0066FF]/10 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span>{tx('Du fortsetter på testen du begynte på.', 'You are continuing the test you started.')}</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                clearTest(presetResults());
                setOcrTables([]);
                setMode('glide');
              }}
              className="h-10 px-3.5 rounded-lg border border-[#0066FF]/40 font-semibold cursor-pointer"
            >
              {presetSkis.length > 0
                ? tx(
                    `Forkast, og test ${presetSkis.map((s) => s.nickname || `#${s.id}`).join(' og ')}`,
                    `Discard, and test ${presetSkis.map((s) => s.nickname || `#${s.id}`).join(' and ')}`
                  )
                : tx('Forkast og start på nytt', 'Discard and start over')}
            </button>
            <button
              type="button"
              onClick={() => setShowDraftNotice(false)}
              className="h-10 px-3.5 rounded-lg bg-[#0066FF] text-white font-semibold cursor-pointer"
            >
              {tx('Fortsett', 'Continue')}
            </button>
          </div>
        </div>
      )}

      {/* The duels end by asking for the conditions, so on a phone the pairs come first */}
      {endsWithDuels && !showConditions && (
        <button
          type="button"
          onClick={() => setShowConditions(true)}
          className="sm:hidden w-full min-h-12 px-4 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] flex items-center justify-between gap-3 text-sm font-semibold cursor-pointer"
        >
          <span>{tx('Sted og føre', 'Place and conditions')}</span>
          <span className="truncate">
            {[location, airTemp && degrees(airTemp)].filter(Boolean).join(', ') || tx('Kan vente', 'Can wait')}
          </span>
        </button>
      )}

      {/* Environment & Conditions Bar */}
      <Card
        title={tx('Sted og føre', 'Venue & Snow Conditions')}
        className={endsWithDuels && !showConditions ? 'hidden sm:block' : ''}
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
          <div className="col-span-2">
            <label className="block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
              {tx('Sted / arena', 'Venue / Stadium')}
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              list="known-places"
              className="w-full h-10 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]"
            />
          </div>
          {placeNote && <div className="col-span-2 sm:order-last sm:col-span-full">{placeNote}</div>}
          {location === '' && placeChips.length > 0 && (
            <div className="sm:hidden col-span-2 flex gap-2 overflow-x-auto no-scrollbar">
              {placeChips.map((place) => (
                <button
                  key={place}
                  type="button"
                  onClick={() => setLocation(place)}
                  className="h-10 px-3 shrink-0 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-sm font-semibold cursor-pointer"
                >
                  {place}
                </button>
              ))}
            </div>
          )}
          <div className="col-span-2 sm:col-span-2">
            <label className="block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
              {tx('Dato', 'Date')}
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] font-mono"
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="hidden sm:block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
              {tx('Luft (°C)', 'Air (°C)')}
            </label>
            <input
              type="number"
              step="0.5"
              value={airTemp}
              onChange={(e) => setAirTemp(e.target.value)}
              className="hidden sm:block w-full h-10 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] font-mono"
            />
            <div className="sm:hidden space-y-1.5">
              <p className="flex justify-between text-sm font-semibold">
                <span>{airLabel}</span>
                <span className="tabular-nums">{degrees(airTemp)}</span>
              </p>
              {temperatureRuler(airLabel, airTemp, setAirTemp)}
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="hidden sm:block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
              {tx('Snø (°C)', 'Snow (°C)')}
            </label>
            <input
              type="number"
              step="0.5"
              value={snowTemp}
              onChange={(e) => setSnowTemp(e.target.value)}
              className="hidden sm:block w-full h-10 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] font-mono"
            />
            <div className="sm:hidden space-y-1.5">
              <p className="flex justify-between text-sm font-semibold">
                <span>{snowLabel}</span>
                <span className="tabular-nums">{degrees(snowTemp)}</span>
              </p>
              {temperatureRuler(snowLabel, snowTemp, setSnowTemp, snowStart)}
            </div>
          </div>
          <button
            type="button"
            aria-expanded={showMoreConditions}
            onClick={() => setShowMoreConditions((v) => !v)}
            className="sm:hidden col-span-2 h-11 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-sm font-semibold cursor-pointer"
          >
            {showMoreConditions
              ? tx('Vis færre felt', 'Show fewer fields')
              : tx('Fuktighet, snø, spor og tester', 'Humidity, snow, track and tester')}
          </button>
          <div className={moreConditionsClass}>
            <label className="block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
              {tx('Fukt (%)', 'Humid (%)')}
            </label>
            <input
              type="number"
              value={humidity}
              onChange={(e) => setHumidity(e.target.value)}
              className="w-full h-10 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] font-mono"
            />
          </div>
          <div className={moreConditionsClass}>
            <label className="block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
              {tx('Snøkorn', 'Grain')}
            </label>
            <select
              value={grainShape ?? ''}
              onChange={(e) => setGrainShape((e.target.value || null) as TestSession['grain_shape'])}
              className="w-full h-10 px-2 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]"
            >
              <option value="">{tx('Ikke valgt', 'Not set')}</option>
              <option value="New">{tx('Nysnø', 'New')}</option>
              <option value="Fine">{tx('Finkornet', 'Fine')}</option>
              <option value="Coarse">{tx('Grovkornet', 'Coarse')}</option>
              <option value="Faceted">{tx('Kantkornet', 'Faceted')}</option>
            </select>
          </div>
          <div className={`${moreConditionsClass} col-span-2 sm:col-span-2`}>
            <label className="block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
              {tx('Spor', 'Track State')}
            </label>
            <select
              value={trackState ?? ''}
              onChange={(e) => setTrackState((e.target.value || null) as TestSession['track_state'])}
              className="w-full h-10 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]"
            >
              <option value="">{tx('Ikke valgt', 'Not set')}</option>
              <option value="Hard">{tx('Hardt', 'Hard')}</option>
              <option value="Glazed">{tx('Blankt', 'Glazed')}</option>
              <option value="Soft">{tx('Løst', 'Soft')}</option>
              <option value="Wet">{tx('Vått', 'Wet')}</option>
              <option value="Powder">{tx('Puddersnø', 'Powder')}</option>
            </select>
          </div>
          <div className={`${moreConditionsClass} col-span-2 sm:col-span-2`}>
            <label className="block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
              {tx('Snøtype', 'Snow Type')}
            </label>
            <select
              value={snowType}
              onChange={(e) => setSnowType(e.target.value)}
              className="w-full h-10 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]"
            >
              <option value="Unknown">{tx('Ikke valgt', 'Not set')}</option>
              <option value="Transformed">{tx('Omdannet', 'Transformed')}</option>
              <option value="Old">{tx('Gammel / kunstsnø', 'Old / Artificial')}</option>
              <option value="Fresh">{tx('Fersk natursnø', 'Fresh Natural')}</option>
              <option value="Wet">{tx('Våt vårsnø', 'Wet / Spring')}</option>
              <option value="Dry">{tx('Tørr og kald', 'Dry Cold')}</option>
            </select>
          </div>
          <div className={`${moreConditionsClass} col-span-2 sm:col-span-4`}>
            <label className="block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
              {tx('Tester', 'Tester / Service Tech')}
            </label>
            <input
              type="text"
              value={testerName}
              onChange={(e) => setTesterName(e.target.value)}
              list="tester-pool"
              className="w-full h-10 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]"
            />
            <datalist id="known-places">
              {knownPlaces.map((place) => (
                <option key={place} value={place} />
              ))}
            </datalist>
            <datalist id="kick-wax-pool">
              {waxInventory.map((w) => (
                <option key={w} value={w} />
              ))}
            </datalist>
            <datalist id="tester-pool">
              {testers.map((t) => (
                <option key={t.id} value={t.name} />
              ))}
            </datalist>
          </div>
        </div>
      </Card>

      {/* BLIND A/B TESTING PANEL */}
      {mode === 'blind' && (
        <BlindTestRunner
          skis={skis}
          waxInventory={waxInventory}
          gloveMode={gloveMode}
          onOpenQrScan={onOpenQrScan}
          onCommitBlindResults={handleCommitBlindResults}
        />
      )}

      {/* AI SHEET OCR PANEL */}
      {mode === 'ocr' && (
        <Card
          title={
            lang === 'no'
              ? 'AI Testark-skanner (Google Gemini · ChatGPT · Claude)'
              : 'AI Sheet Scanner (Google Gemini · ChatGPT · Claude)'
          }
          subtitle={
            lang === 'no'
              ? 'Bruk innebygd Gemini-skanning eller 1-klikk AI-bro med din egen ChatGPT-, Claude- eller Gemini-konto.'
              : 'Use built-in Gemini OCR or launch the 1-Click AI Bridge with your own ChatGPT, Claude, or Gemini account.'
          }
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F7F9FC] dark:bg-[#161F30] p-1">
                {(['Glide', 'Product'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setOcrType(t)}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                      ocrType === t
                        ? 'bg-white dark:bg-[#0B0F17] text-[#0066FF] dark:text-[#00D2FF]'
                        : 'text-[#475569] dark:text-[#94A3B8]'
                    }`}
                  >
                    {t === 'Glide' ? tx('Skitest', 'Ski test') : tx('Produkttest', 'Product test')}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAiBridgeOpen(true)}
                  className="h-11 px-4 rounded-xl border border-[#0066FF]/40 bg-[#0066FF]/10 hover:bg-[#0066FF]/15 text-[#0066FF] dark:text-[#00D2FF] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles size={15} />
                  {lang === 'no'
                    ? 'Bruk egen ChatGPT / Claude / Gemini'
                    : 'Use Own ChatGPT / Claude / Gemini'}
                </button>

                <label className="h-11 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer">
                  {ocrLoading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" /> {tx('Leser arket ...', 'Reading the sheet ...')}
                    </>
                  ) : (
                    <>
                      <Camera size={16} /> {tx('Ta bilde av testark', 'Photograph test sheet')}
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={ocrLoading}
                    onChange={handleScanFiles}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {ocrTables.length > 0 && (
              <div className="space-y-4">
                {newPairs.length > 0 && techniqueChooser(chosenTechnique ?? 'Skate')}
                {ocrTables.length > 1 && (
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={saveAllTables}
                      disabled={saving}
                      className="h-12 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Save size={16} /> {tx(`Lagre alle ${ocrTables.length} testene`, `Save all ${ocrTables.length} tests`)}
                    </button>
                    <span className="text-sm">
                      {tx('Sted og føre over gjelder for alle.', 'The venue and conditions above apply to all.')}
                    </span>
                  </div>
                )}
                {ocrTables.map((tbl, i) => (
                  <div
                    key={`${tbl.category}_${i}`}
                    className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="font-display font-bold text-sm flex items-center gap-2">
                        <Sparkles size={15} className="text-[#0066FF] dark:text-[#00D2FF]" />
                        {tbl.category} ({tbl.rows.length} {tx('rader', 'rows')})
                      </div>
                      <button
                        type="button"
                        onClick={() => importOcrTable(tbl)}
                        className="h-8 px-3.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold cursor-pointer"
                      >
                        {tx('Bruk i testen', 'Use in the test')}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 font-mono text-xs">
                      {tbl.rows.map((r, j) => (
                        <div
                          key={j}
                          className="px-3 py-2 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] flex justify-between"
                        >
                          <span>
                            #{r.rank} · <strong>{r.ski_id || r.product_name || r.bib}</strong>
                          </span>
                          <span className="text-[#475569] dark:text-[#94A3B8]">
                            +{r.diff_cm}cm
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      )}

      {mode === 'solo' && (
        <SoloTestPanel
          skis={skis}
          test={solo}
          presets={solo.category ? productPresets(solo.category, waxInventory, sessions, lang) : []}
          onChange={setSolo}
          onUseResult={applySoloResult}
        />
      )}

      {/* GLIDE / KICK / PRODUCT LIVE HEAT ENTRY */}
      {(mode === 'glide' || mode === 'kick' || mode === 'product') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Picker Column */}
          <div className="lg:col-span-4 space-y-4">
            {mode === 'product' ? (
              <Card title={tx('Legg til smøring eller struktur', 'Add wax or structure')} subtitle={tx('Velg fra smøreskrinet eller skriv inn selv', 'Select from team wax box or type custom')}>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                      {tx('Kategori', 'Category')}
                    </label>
                    <div className="grid grid-cols-4 gap-1">
                      {(['Paraffin', 'Topping', 'Structure', 'Other'] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setProductCategory(cat)}
                          className={`py-1.5 rounded-md text-[11px] font-bold border cursor-pointer ${
                            productCategory === cat
                              ? 'bg-[#0066FF] text-white border-transparent'
                              : 'border-[#E2E8F0] dark:border-[#1E293B]'
                          }`}
                        >
                          {{ Paraffin: tx('Paraffin', 'Paraffin'), Topping: tx('Topping', 'Topping'), Structure: tx('Struktur', 'Structure'), Other: tx('Annet', 'Other') }[cat]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newProductInput}
                      onChange={(e) => setNewProductInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addProductToHeat(newProductInput);
                        }
                      }}
                      placeholder={tx('Navn på smøring eller struktur ...', 'Name of wax or structure ...')}
                      className="flex-1 h-10 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => addProductToHeat(newProductInput)}
                      className="h-10 px-3 rounded-lg bg-[#0066FF] text-white text-xs font-bold cursor-pointer"
                    >
                      <Plus size={15} />
                    </button>
                  </div>

                  <div className="max-h-72 overflow-y-auto space-y-1.5 pt-1">
                    {productPresets(productCategory, waxInventory, sessions, lang).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => addProductToHeat(w)}
                        className={`w-full text-left px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] hover:border-[#0066FF]/50 border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between text-xs font-semibold cursor-pointer ${
                          gloveMode ? 'h-12' : 'h-9'
                        }`}
                      >
                        <span className="truncate">{w}</span>
                        <Plus size={14} className="text-[#0066FF] dark:text-[#00D2FF] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              </Card>
            ) : (
              <Card title={tx('Velg ski til testen', 'Choose skis for the test')} subtitle={tx('Trykk på et par, eller skriv et nytt skinummer', 'Tap a pair, or type a new ski number')}>
                <div className="space-y-3">
                  <input
                    type="text"
                    value={quickSkiSearch}
                    onChange={(e) => setQuickSkiSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && canAddTypedSki) {
                        e.preventDefault();
                        addNewSkiToHeat(newPairId);
                      }
                    }}
                    placeholder={tx('Nummer, merke, slip eller navn ...', 'Number, brand, grind or name ...')}
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs"
                  />
                  {canAddTypedSki && (/\d/.test(typedSkiId) || availableSkis.length === 0) && (
                    <button
                      type="button"
                      onClick={() => addNewSkiToHeat(newPairId)}
                      className={`w-full px-3 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${
                        gloveMode ? 'h-13' : 'h-11'
                      }`}
                    >
                      <Plus size={15} /> {tx('Nytt par', 'New pair')} #{newPairId}
                    </button>
                  )}
                  <div className="grid grid-cols-2 gap-2 max-h-80 overflow-y-auto">
                    {availableSkis.map((ski) => (
                      <button
                        key={ski.id}
                        type="button"
                        onClick={() => addSkiToHeat(ski)}
                        className={`px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] hover:border-[#0066FF] dark:hover:border-[#00D2FF] border border-[#E2E8F0] dark:border-[#1E293B] text-left transition-colors cursor-pointer ${
                          gloveMode ? 'min-h-[54px] py-2.5' : 'py-2'
                        }`}
                      >
                        <div className="font-mono text-sm font-extrabold">
                          {ski.nickname ? ski.nickname : `#${ski.id}`}
                        </div>
                        <div className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8] truncate">
                          {describeSki(ski, term)}
                        </div>
                        {friendName(ski) && <div className="text-xs font-semibold truncate">{friendName(ski)}</div>}
                      </button>
                    ))}
                  </div>
                </div>
              </Card>
            )}
          </div>

          {/* Live Ranked Heat Column */}
          <div className="lg:col-span-8 space-y-4">
            <Card
              title={`${
                mode === 'product'
                  ? tx('Produkttest', 'Product test')
                  : mode === 'kick'
                  ? tx('Festetest', 'Kick test')
                  : tx('Glidtest', 'Glide test')
              } (${results.length})`}
              subtitle={
                mode === 'kick'
                  ? tx('Gi feste og glid karakter fra 1 til 10', 'Score kick and glide from 1 to 10')
                  : compact
                  ? tx('Velg parene og start duellene', 'Choose the pairs and start the duels')
                  : tx('Still avstanden bak vinneren, eller flytt med pilene', 'Set the gap behind the winner, or move with the arrows')
              }
            >
              {mode === 'glide' && hasNewPairs && techniqueChooser(newPairTechnique)}
              {results.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#475569] dark:text-[#94A3B8]">
                  {tx('Legg til ski eller produkter for å starte testen.', 'Add skis or products to start the test.')}
                </div>
              ) : (
                <>
                {compact && (
                  <div className="sm:hidden space-y-3">
                    <ul className="flex flex-wrap gap-2">
                      {results.map((r) => {
                        const { title } = describeEntrant(entrantId(r));
                        return (
                          <li key={r.id}>
                            <button
                              type="button"
                              onClick={() => removeResult(r.id)}
                              aria-label={tx(`Ta ut ${title}`, `Remove ${title}`)}
                              className="h-11 pl-4 pr-3 rounded-xl bg-[#0E1726] dark:bg-[#F1F5F9] text-white dark:text-[#0E1726] font-bold inline-flex items-center gap-2 cursor-pointer"
                            >
                              {title} <X size={16} />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    {results.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setByHand(true)}
                        className="h-11 text-sm font-bold text-[#0066FF] dark:text-[#00D2FF] cursor-pointer"
                      >
                        {tx('Før resultatet uten dueller', 'Enter the result without duels')}
                      </button>
                    )}
                  </div>
                )}
                <div className={`space-y-2.5 ${compact ? 'hidden sm:block' : ''}`}>
                  {results.map((r, idx) => (
                    <div
                      key={r.id}
                      className={`p-3 rounded-xl border transition-colors flex flex-wrap items-center justify-between gap-3 ${
                        idx === 0
                          ? 'bg-[#059669]/5 dark:bg-[#10B981]/10 border-[#059669]/40'
                          : 'bg-[#F7F9FC] dark:bg-[#161F30] border-[#E2E8F0] dark:border-[#1E293B]'
                      }`}
                    >
                      {/* Rank & Identity */}
                      <div className="flex items-center gap-3 min-w-[160px]">
                        <div className="flex flex-col">
                          <button
                            type="button"
                            onClick={() => moveRank(idx, -1)}
                            disabled={idx === 0}
                            className="text-[10px] text-[#94A3B8] hover:text-[#0066FF] disabled:opacity-20 cursor-pointer"
                            aria-label={tx('Flytt opp', 'Move up')}
                          >
                            ▲
                          </button>
                          <span className="font-mono text-sm font-extrabold text-center tabular-nums">
                            #{idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => moveRank(idx, 1)}
                            disabled={idx === results.length - 1}
                            className="text-[10px] text-[#94A3B8] hover:text-[#0066FF] disabled:opacity-20 cursor-pointer"
                            aria-label={tx('Flytt ned', 'Move down')}
                          >
                            ▼
                          </button>
                        </div>

                        <div>
                          <div className="font-display text-base font-extrabold">
                            {mode === 'product' ? r.product_name : `#${r.ski_id}`}
                          </div>
                          <div className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8]">
                            {mode === 'product'
                              ? `${tx('Nr.', 'Bib')} ${r.bib || idx + 1}`
                              : r.grind || ''}
                          </div>
                        </div>
                      </div>

                      {/* Kick / Glide Sliders if Kick mode */}
                      {mode === 'kick' && (
                        <div className="flex items-center gap-3 text-xs font-mono">
                          <label className="flex items-center gap-1.5">
                            <span>{tx('Feste', 'Kick')}</span>
                            <select
                              value={r.kick_score ?? ''}
                              onChange={(e) =>
                                updateResult(r.id, {
                                  kick_score: e.target.value ? Number(e.target.value) : undefined,
                                })
                              }
                              className="h-11 px-2 rounded-lg bg-white dark:bg-[#0B0F17] border border-[#E2E8F0] dark:border-[#1E293B] font-bold"
                            >
                              <option value="">–</option>
                              {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="flex items-center gap-1.5">
                            <span>{tx('Glid', 'Glide')}</span>
                            <select
                              value={r.glide_score ?? ''}
                              onChange={(e) =>
                                updateResult(r.id, {
                                  glide_score: e.target.value ? Number(e.target.value) : undefined,
                                })
                              }
                              className="h-11 px-2 rounded-lg bg-white dark:bg-[#0B0F17] border border-[#E2E8F0] dark:border-[#1E293B] font-bold"
                            >
                              <option value="">–</option>
                              {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                      )}

                      {mode === 'kick' && (
                        <div className="grid grid-cols-3 gap-2 w-full sm:w-auto sm:flex-1 text-xs">
                          {(
                            [
                              ['kick_base', tx('Base', 'Base')],
                              ['kick_middle', tx('Mellomlag', 'Middle')],
                              ['kick_top', tx('Toppvoks', 'Top wax')],
                            ] as const
                          ).map(([field, label]) => (
                            <label key={field} className="space-y-1 min-w-0">
                              <span className="block font-semibold">{label}</span>
                              <input
                                type="text"
                                list="kick-wax-pool"
                                maxLength={80}
                                value={r[field] ?? ''}
                                onChange={(e) =>
                                  updateResult(r.id, { [field]: e.target.value || undefined })
                                }
                                className="w-full h-11 px-2 rounded-lg bg-white dark:bg-[#0B0F17] border border-[#E2E8F0] dark:border-[#1E293B]"
                              />
                            </label>
                          ))}
                        </div>
                      )}

                      {/* ±5 cm Steppers + Direct Input + Race Pair Star */}
                      <div className="flex items-center gap-1.5 ml-auto">
                        {mode !== 'kick' && (
                          <>
                        <button
                          type="button"
                          onClick={() => stepDiff(r.id, -5)}
                          className={`rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] flex items-center justify-center font-mono font-bold hover:border-[#0066FF] cursor-pointer ${
                            gloveMode ? 'h-12 w-12 text-base' : 'h-9 w-9 text-xs'
                          }`}
                          aria-label={tx('Trekk fra 5 cm', 'Subtract 5 cm')}
                        >
                          <Minus size={14} />
                        </button>
                        <div className="relative">
                          <input
                            type="number"
                            min={0}
                            value={r.diff_cm}
                            onChange={(e) =>
                              updateResult(r.id, { diff_cm: Math.max(0, Number(e.target.value)) })
                            }
                            className={`w-20 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-center font-mono font-bold tabular-nums ${
                              gloveMode ? 'h-12 text-base' : 'h-9 text-xs'
                            }`}
                          />
                          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[#94A3B8] pointer-events-none">
                            cm
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => stepDiff(r.id, 5)}
                          className={`rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] flex items-center justify-center font-mono font-bold hover:border-[#0066FF] cursor-pointer ${
                            gloveMode ? 'h-12 w-12 text-base' : 'h-9 w-9 text-xs'
                          }`}
                          aria-label={tx('Legg til 5 cm', 'Add 5 cm')}
                        >
                          <Plus size={14} />
                        </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            updateResult(r.id, { is_race_pair: !r.is_race_pair })
                          }
                          title={tx('Merk som renn-ski', 'Mark as Selected Race Pair')}
                          className={`rounded-lg border flex items-center justify-center cursor-pointer ${
                            gloveMode ? 'h-12 w-12' : 'h-9 w-9'
                          } ${
                            r.is_race_pair
                              ? 'bg-[#F59E0B]/15 border-[#F59E0B] text-[#D97706] dark:text-[#F59E0B]'
                              : 'border-[#E2E8F0] dark:border-[#1E293B] text-[#94A3B8]'
                          }`}
                        >
                          <Star size={15} fill={r.is_race_pair ? 'currentColor' : 'none'} />
                        </button>

                        <button
                          type="button"
                          onClick={() => removeResult(r.id)}
                          className={`rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-[#94A3B8] hover:text-red-500 flex items-center justify-center cursor-pointer ${
                            gloveMode ? 'h-12 w-12' : 'h-9 w-9'
                          }`}
                          aria-label={tx('Fjern', 'Remove entry')}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                </>
              )}

              {/* Notes + Save Bar */}
              <div className={`${compact ? 'hidden sm:block' : ''} mt-5 pt-4 border-t border-[#E2E8F0] dark:border-[#1E293B] space-y-3`}>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={tx('Notater, for eksempel håndstruktur eller føre som endret seg', 'Notes, for example hand structure or changing snow')}
                  className="w-full p-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  {lastSavedSessionId && onShareSessionToCommunity ? (
                    <button
                      type="button"
                      onClick={() => onShareSessionToCommunity(lastSavedSessionId)}
                      className="h-10 px-4 rounded-xl border border-[#059669]/40 bg-[#059669]/10 hover:bg-[#059669]/15 text-[#059669] dark:text-[#10B981] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 size={14} />
                      {lang === 'no'
                        ? 'Del siste økt anonymt til fellesskapet'
                        : 'Share Last Session Anonymously'}
                    </button>
                  ) : (
                    <div />
                  )}

                  {mode === 'kick' && results.some((r) => r.kick_score === undefined) && (
                    <p className="text-sm text-[#D97706] dark:text-[#F59E0B]">
                      {tx('Gi alle parene en karakter for feste, ellers teller de ikke.', 'Give every pair a kick score, or it will not count.')}
                    </p>
                  )}
                  {mode !== 'kick' && results.length > 1 && results.every((r) => !r.diff_cm) && (
                    <p className="text-sm text-[#D97706] dark:text-[#F59E0B]">
                      {tx('Alle står likt. Sett cm hvis noen var raskere.', 'All are level. Set cm if one was faster.')}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving || results.length === 0}
                    className={`px-6 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white font-bold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 ${
                      gloveMode ? 'h-13 text-sm' : 'h-11 text-xs sm:text-sm'
                    }`}
                  >
                    {saving ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Save size={16} />
                    )}
                    {tx('Lagre test', 'Save test')}
                  </button>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {(canDuel || (watchPending && entrants.length === 0 && (mode === 'glide' || mode === 'product'))) && (
        <WatchPanel
          skis={skis}
          entrants={duelOrder}
          mode={mode === 'product' ? 'product' : 'glide'}
          describe={describeEntrant}
          onDuels={takeWatchDuels}
          onShowResult={() => setDueling(true)}
        />
      )}

      {canDuel && (
        <div className={compact ? 'sticky z-20 bottom-[calc(5rem+env(safe-area-inset-bottom))] lg:bottom-6' : ''}>
          <button
            type="button"
            onClick={startDuels}
            className={`w-full h-14 px-5 rounded-2xl text-lg font-bold inline-flex items-center justify-center gap-2.5 cursor-pointer ${
              compact
                ? 'bg-[#0066FF] hover:bg-[#0052CC] text-white shadow-lg'
                : 'border border-[#0066FF] text-[#0066FF] dark:border-[#00D2FF] dark:text-[#00D2FF]'
            }`}
          >
            <Swords size={20} />
            {duelsRun === 0
              ? tx(`Start duellene med ${entrants.length}`, `Start the duels with ${entrants.length}`)
              : tx('Åpne duellene igjen', 'Open the duels again')}
          </button>
        </div>
      )}

      {dueling && (
        <DuelMode
          state={knockout}
          describe={describeEntrant}
          onChange={changeDuels}
          onClose={closeDuels}
          onSave={handleSave}
          saving={saving}
          error={statusMessage?.type === 'error' ? statusMessage.text : undefined}
          conditions={
            <div className="space-y-4 pb-1">
              {(
                [
                  [airLabel, airTemp, setAirTemp],
                  [snowLabel, snowTemp, setSnowTemp],
                ] as const
              ).map(([label, value, set]) => (
                <div key={label} className="space-y-1.5">
                  <p className="flex justify-between font-bold">
                    <span>{label}</span>
                    <span className="tabular-nums">{degrees(value)}</span>
                  </p>
                  {temperatureRuler(label, value, set, set === setSnowTemp ? snowStart : -5)}
                </div>
              ))}
              {(airTemp === '' || location === '') && (
                <button
                  type="button"
                  onClick={() => locateTest(true)}
                  disabled={gpsLoading}
                  className="w-full h-12 rounded-xl border border-[#CBD5E1] dark:border-[#334155] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {gpsLoading ? <Loader2 size={18} className="animate-spin" /> : <MapPin size={18} />}
                  {tx('Hent sted og vær her', 'Get place and weather here')}
                </button>
              )}
              <label className="block space-y-1.5">
                <span className="block font-bold">{tx('Sted', 'Place')}</span>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full h-12 px-3 rounded-xl bg-white dark:bg-[#111827] border border-[#CBD5E1] dark:border-[#334155] text-base"
                />
              </label>
              {placeNote}
              {location === '' && placeChips.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {placeChips.map((place) => (
                    <button
                      key={place}
                      type="button"
                      onClick={() => setLocation(place)}
                      className="h-11 px-4 rounded-xl border border-[#CBD5E1] dark:border-[#334155] font-semibold cursor-pointer"
                    >
                      {place}
                    </button>
                  ))}
                </div>
              )}
            </div>
          }
        />
      )}

      {aiBridgeOpen && (
        <AiBridgeModal
          mode="ocr"
          promptText={buildSheetOcrPrompt(ocrType)}
          onClose={() => setAiBridgeOpen(false)}
          onImportParsedSheet={handleImportFromAiBridge}
        />
      )}
    </div>
  );
};

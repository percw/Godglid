import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Plus,
  Trash2,
  CheckCircle2,
  Printer,
  QrCode,
  ChevronRight,
  Search,
  Calendar,
  MapPin,
  Share2,
  Sparkles,
} from 'lucide-react';
import { Athlete, PrepStage, RaceBag, RaceBagItem, Ski } from '../types';
import { useI18n } from '../src/lib/i18n';
import { Card } from './Card';
import { racePlanText } from '../src/lib/racePlan';
import { describeSki } from '../src/lib/describeSki';

const PREP_STAGES: PrepStage[] = ['packed', 'cleaned', 'base', 'race_wax', 'brushed', 'ready'];

interface RaceBagPlannerProps {
  bags: RaceBag[];
  skis: Ski[];
  athletes: Athlete[];
  selectedAthleteId: string;
  onSaveBags: (nextBags: RaceBag[], summary: string) => Promise<void> | void;
  onSelectSki: (skiId: string) => void;
  onOpenQrScan?: (onScanned: (skiId: string) => void) => void;
}

export const RaceBagPlanner: React.FC<RaceBagPlannerProps> = ({
  bags,
  skis,
  athletes,
  selectedAthleteId,
  onSaveBags,
  onSelectSki,
  onOpenQrScan,
}) => {
  const { lang, t, tx, term } = useI18n();
  const [activeBagId, setActiveBagId] = useState<string | null>(() => bags[0]?.id || null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newVenue, setNewVenue] = useState('');
  const [newDate, setNewDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [skiSearch, setSkiSearch] = useState('');
  const [shareNote, setShareNote] = useState('');

  const sharePlan = async (bag: RaceBag) => {
    const text = racePlanText(bag, skis, lang);
    setShareNote('');
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setShareNote(tx('Planen er kopiert. Lim den inn i en melding.', 'The plan is copied. Paste it into a message.'));
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setShareNote(tx('Klarte ikke å dele planen.', 'Could not share the plan.'));
    }
  };

  const activeBag = useMemo(
    () => bags.find((b) => b.id === activeBagId) || bags[0] || null,
    [bags, activeBagId]
  );

  const skiMap = useMemo(() => new Map<string, Ski>(skis.map((s) => [s.id, s])), [skis]);

  const availableSkisToPack = useMemo(() => {
    const packedIds = new Set((activeBag?.items || []).map((i) => i.ski_id));
    const q = skiSearch.trim().toLowerCase();
    return skis
      .filter((s) => s.is_active && !packedIds.has(s.id))
      .filter((s) => {
        if (selectedAthleteId !== 'ALL' && s.owner_id !== selectedAthleteId) return false;
        if (!q) return true;
        return (
          s.id.toLowerCase().includes(q) ||
          (s.nickname || '').toLowerCase().includes(q) ||
          (s.grind || '').toLowerCase().includes(q) ||
          s.brand.toLowerCase().includes(q)
        );
      });
  }, [skis, activeBag, skiSearch, selectedAthleteId]);

  const handleCreateBag = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newName.trim();
    if (!cleaned) return;
    const created: RaceBag = {
      id: `bag_${Date.now()}`,
      name: cleaned,
      venue: newVenue.trim() || tx('Ukjent sted', 'Unknown venue'),
      race_date: newDate,
      athlete_id: selectedAthleteId !== 'ALL' ? selectedAthleteId : undefined,
      items: [],
      updated_at: new Date().toISOString(),
    };
    const next = [created, ...bags];
    await onSaveBags(next, tx(`Laget skibagen ${created.name}`, `Created ski bag ${created.name}`));
    setActiveBagId(created.id);
    setNewName('');
    setShowCreateForm(false);
  };

  const handleDeleteBag = async (id: string) => {
    const target = bags.find((b) => b.id === id);
    const next = bags.filter((b) => b.id !== id);
    await onSaveBags(next, tx(`Slettet skibagen ${target?.name || id}`, `Deleted ski bag ${target?.name || id}`));
    if (activeBagId === id) setActiveBagId(next[0]?.id || null);
  };

  const updateActiveBag = async (updater: (bag: RaceBag) => RaceBag, summary: string) => {
    if (!activeBag) return;
    const updated = { ...updater(activeBag), updated_at: new Date().toISOString() };
    const next = bags.map((b) => (b.id === activeBag.id ? updated : b));
    await onSaveBags(next, summary);
  };

  const handlePackSki = async (skiId: string) => {
    if (!activeBag) return;
    if (activeBag.items.some((i) => i.ski_id === skiId)) return;
    await updateActiveBag(
      (bag) => ({
        ...bag,
        items: [...bag.items, { ski_id: skiId, prep_stage: 'packed' }],
      }),
      tx(`Pakket ski #${skiId} i ${activeBag.name}`, `Packed ski #${skiId} into "${activeBag.name}"`)
    );
  };

  const handleRemoveSki = async (skiId: string) => {
    if (!activeBag) return;
    await updateActiveBag(
      (bag) => ({
        ...bag,
        items: bag.items.filter((i) => i.ski_id !== skiId),
      }),
      tx(`Tok ski #${skiId} ut av ${activeBag.name}`, `Removed ski #${skiId} from "${activeBag.name}"`)
    );
  };

  const handleAdvanceStage = async (skiId: string, explicitStage?: PrepStage) => {
    if (!activeBag) return;
    await updateActiveBag(
      (bag) => ({
        ...bag,
        items: bag.items.map((item) => {
          if (item.ski_id !== skiId) return item;
          const idx = PREP_STAGES.indexOf(item.prep_stage);
          const nextStage = explicitStage ?? PREP_STAGES[(idx + 1) % PREP_STAGES.length];
          return { ...item, prep_stage: nextStage };
        }),
      }),
      tx(`Oppdaterte klargjøringen av #${skiId}`, `Updated the preparation of #${skiId}`)
    );
  };

  const handleUpdateItemNote = async (
    skiId: string,
    patch: Partial<Pick<RaceBagItem, 'wax_note' | 'structure_note'>>
  ) => {
    if (!activeBag) return;
    await updateActiveBag(
      (bag) => ({
        ...bag,
        items: bag.items.map((item) => (item.ski_id === skiId ? { ...item, ...patch } : item)),
      }),
      tx(`Endret notatet for #${skiId}`, `Edited the note for #${skiId}`)
    );
  };

  const readyCount = activeBag ? activeBag.items.filter((i) => i.prep_stage === 'ready').length : 0;
  const readinessPct =
    activeBag && activeBag.items.length > 0
      ? Math.round((readyCount / activeBag.items.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.14em] text-[#059669] dark:text-[#10B981] font-semibold">
            {lang === 'no' ? 'Pakk til renn' : 'Pack for a race'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
            {t('bags.title')}
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] mt-0.5">{t('bags.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeBag && (
            <button
              type="button"
              onClick={() => window.print()}
              className="h-10 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:border-[#0066FF]/50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer size={15} /> {t('bags.printChecklist')}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="h-10 px-4 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={15} /> {t('bags.newBag')}
          </button>
        </div>
      </div>

      {/* Create Bag Form */}
      {showCreateForm && (
        <Card
          title={lang === 'no' ? 'Opprett ny renn-skibag' : 'Create New Race Ski Bag'}
          className="no-print"
        >
          <form onSubmit={handleCreateBag} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                {lang === 'no' ? 'Navn på skibag *' : 'Bag / Race Name *'}
              </label>
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={lang === 'no' ? 'f.eks. Falun VM — 10km Friteknikk' : 'e.g. Falun 2027 — 10km Skate'}
                className="w-full h-10 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                {lang === 'no' ? 'Arena / Sted' : 'Venue'}
              </label>
              <input
                value={newVenue}
                onChange={(e) => setNewVenue(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                {lang === 'no' ? 'Renndato' : 'Race Date'}
              </label>
              <div className="flex gap-2">
                <input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="flex-1 h-10 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-mono"
                />
                <button
                  type="submit"
                  className="h-10 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold cursor-pointer"
                >
                  {lang === 'no' ? 'Opprett' : 'Create'}
                </button>
              </div>
            </div>
          </form>
        </Card>
      )}

      {/* Bag Selector Strip */}
      {bags.length > 0 && (
        <div className="no-print flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {bags.map((bag) => {
            const active = bag.id === activeBag?.id;
            const rdy = bag.items.filter((i) => i.prep_stage === 'ready').length;
            return (
              <button
                key={bag.id}
                type="button"
                onClick={() => setActiveBagId(bag.id)}
                className={`h-10 px-3.5 rounded-lg border text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0E1726] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17] border-transparent'
                    : 'bg-white dark:bg-[#111827] border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                <Briefcase size={14} />
                <span>{bag.name}</span>
                <span className="font-mono text-[10px] opacity-80">
                  ({rdy}/{bag.items.length})
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Bag Workspace */}
      {!activeBag ? (
        <Card>
          <div className="py-10 text-center space-y-3">
            <Briefcase size={32} className="mx-auto text-[#94A3B8]" />
            <h3 className="font-display font-bold text-lg">
              {lang === 'no' ? 'Ingen skibager opprettet ennå' : 'No Race Ski Bags Yet'}
            </h3>
            <p className="text-sm text-[#475569] dark:text-[#94A3B8] max-w-md mx-auto">
              {lang === 'no'
                ? 'Opprett en skibag her eller klikk "Pakk i skibag" direkte fra 2027 Rennlab for å følge voks- og strukturprosessen.'
                : 'Create a ski bag here or click "Pack Top Picks" directly from 2027 Race Lab to track every pair through wax prep.'}
            </p>
            <button
              type="button"
              onClick={() => setShowCreateForm(true)}
              className="h-10 px-4 rounded-lg bg-[#0066FF] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} /> {t('bags.newBag')}
            </button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Packed Pairs & Prep Pipeline */}
          <div className="lg:col-span-8 space-y-4">
            <div className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-extrabold">{activeBag.name}</h2>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#475569] dark:text-[#94A3B8] mt-0.5">
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={12} /> {activeBag.venue}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar size={12} /> {activeBag.race_date}
                    </span>
                    <span>
                      {readyCount}/{activeBag.items.length} {t('bags.stage.ready')}
                    </span>
                  </div>
                </div>

                <div className="no-print flex items-center gap-2">
                  {activeBag.items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => sharePlan(activeBag)}
                      className="h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0066FF]/50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 size={14} /> {tx('Del planen', 'Share plan')}
                    </button>
                  )}
                  {onOpenQrScan && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenQrScan((scannedId) => {
                          if (skiMap.has(scannedId)) {
                            handlePackSki(scannedId);
                          }
                        })
                      }
                      className="h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0066FF]/50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <QrCode size={14} /> {t('sync.scanQr')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteBag(activeBag.id)}
                    className="h-9 w-9 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] hover:border-red-500/40 text-[#94A3B8] hover:text-red-500 flex items-center justify-center cursor-pointer"
                    title={tx('Slett bagen', 'Delete bag')}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {activeBag.notes && <p className="text-sm">{activeBag.notes}</p>}
              {shareNote && <p role="status" className="no-print text-sm">{shareNote}</p>}

              {/* Readiness Progress Bar */}
              <div className="space-y-1">
                <div className="h-2 rounded-full bg-[#F7F9FC] dark:bg-[#161F30] overflow-hidden border border-[#E2E8F0] dark:border-[#1E293B]">
                  <div
                    className="h-full bg-[#059669] dark:bg-[#10B981] transition-all duration-300"
                    style={{ width: `${readinessPct}%` }}
                  />
                </div>
              </div>
            </div>

            {activeBag.items.length === 0 ? (
              <Card>
                <p className="text-sm text-[#475569] dark:text-[#94A3B8] py-4 text-center">
                  {lang === 'no'
                    ? 'Ingen ski i bagen ennå. Velg par fra panelet til høyre eller skann QR-lapper.'
                    : 'No skis packed yet. Add pairs from the right panel or scan QR ski stickers.'}
                </p>
              </Card>
            ) : (
              <div className="space-y-3">
                {activeBag.items.map((item) => {
                  const ski = skiMap.get(item.ski_id);
                  const stageIdx = PREP_STAGES.indexOf(item.prep_stage);
                  const isReady = item.prep_stage === 'ready';
                  const ownerName = athletes.find((a) => a.id === ski?.owner_id)?.name;

                  return (
                    <div
                      key={item.ski_id}
                      className={`p-4 rounded-xl border transition-colors ${
                        isReady
                          ? 'bg-[#059669]/5 border-[#059669]/40'
                          : 'bg-white dark:bg-[#111827] border-[#E2E8F0] dark:border-[#1E293B]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => onSelectSki(item.ski_id)}
                              className="font-mono text-sm font-extrabold text-[#0066FF] dark:text-[#00D2FF] hover:underline cursor-pointer"
                            >
                              #{item.ski_id}
                            </button>
                            <span className="font-bold text-sm truncate">
                              {ski?.nickname || ski?.brand || 'Ski'}
                            </span>
                            {ski && (
                              <span className="font-mono text-[11px] text-[#475569] dark:text-[#94A3B8]">
                                {ski.grind || tx('ukjent slip', 'unknown grind')} · {term(ski.technique)} · {term(ski.construction)}
                              </span>
                            )}
                            {ownerName && (
                              <span className="text-[11px] text-[#64748B]">· {ownerName}</span>
                            )}
                          </div>
                        </div>

                        <div className="no-print flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleAdvanceStage(item.ski_id)}
                            className={`h-9 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                              isReady
                                ? 'bg-[#059669] text-white'
                                : 'bg-[#0E1726] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17]'
                            }`}
                          >
                            {isReady ? (
                              <>
                                <CheckCircle2 size={14} /> {t('bags.stage.ready')}
                              </>
                            ) : (
                              <>
                                <Sparkles size={13} />{' '}
                                {t(`bags.stage.${PREP_STAGES[stageIdx + 1]}`)}
                                <ChevronRight size={13} />
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveSki(item.ski_id)}
                            className="h-9 w-9 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-[#94A3B8] hover:text-red-500 flex items-center justify-center cursor-pointer"
                            aria-label={tx('Ta skiene ut av bagen', 'Remove ski from bag')}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {/* 6-Stage Clickable Pipeline */}
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 mt-3">
                        {PREP_STAGES.map((st, idx) => {
                          const completed = idx <= stageIdx;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => handleAdvanceStage(item.ski_id, st)}
                              className={`py-1.5 px-1.5 rounded text-[10px] font-mono font-bold text-center border transition-colors cursor-pointer ${
                                completed
                                  ? st === 'ready'
                                    ? 'bg-[#059669] text-white border-transparent'
                                    : 'bg-[#0066FF]/15 dark:bg-[#00D2FF]/20 text-[#0066FF] dark:text-[#00D2FF] border-[#0066FF]/30'
                                  : 'bg-[#F7F9FC] dark:bg-[#161F30] text-[#94A3B8] border-[#E2E8F0] dark:border-[#1E293B]'
                              }`}
                            >
                              {t(`bags.stage.${st}`)}
                            </button>
                          );
                        })}
                      </div>

                      {/* Wax & Hand Structure Notes */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
                        <input
                          type="text"
                          defaultValue={item.wax_note || ''}
                          onBlur={(e) => {
                            if (e.target.value !== (item.wax_note || '')) {
                              handleUpdateItemNote(item.ski_id, { wax_note: e.target.value });
                            }
                          }}
                          placeholder={
                            lang === 'no'
                              ? 'Voks / Topping (f.eks. HS6 + TS6B + Mara)...'
                              : 'Wax / Topping (e.g. HS6 + TS6B + Liquid)...'
                          }
                          className="h-8 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-mono"
                        />
                        <input
                          type="text"
                          defaultValue={item.structure_note || ''}
                          onBlur={(e) => {
                            if (e.target.value !== (item.structure_note || '')) {
                              handleUpdateItemNote(item.ski_id, {
                                structure_note: e.target.value,
                              });
                            }
                          }}
                          placeholder={
                            lang === 'no'
                              ? 'Håndstruktur (f.eks. 1.0mm rett bak)...'
                              : 'Hand structure (e.g. 1.0mm linear rear)...'
                          }
                          className="h-8 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-mono"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Add Skis to Active Bag */}
          <div className="no-print lg:col-span-4">
            <Card
              title={lang === 'no' ? 'Legg til skipar i bagen' : 'Pack Skis Into Bag'}
              subtitle={`${availableSkisToPack.length} ${lang === 'no' ? 'tilgjengelige par' : 'available pairs'}`}
            >
              <div className="space-y-3">
                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                  />
                  <input
                    type="text"
                    value={skiSearch}
                    onChange={(e) => setSkiSearch(e.target.value)}
                    placeholder={lang === 'no' ? 'Søk ski #, slip, merke...' : 'Search ski #, grind, brand...'}
                    className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs"
                  />
                </div>

                <div className="space-y-1.5 max-h-[460px] overflow-y-auto pr-1">
                  {availableSkisToPack.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handlePackSki(s.id)}
                      className="w-full p-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F7F9FC] dark:bg-[#161F30] hover:border-[#0066FF] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-bold truncate">
                          #{s.id} {s.nickname ? `· ${s.nickname}` : ''}
                        </div>
                        <div className="text-[11px] text-[#475569] dark:text-[#94A3B8] truncate">
                          {describeSki(s, term)} · {term(s.technique)}
                        </div>
                      </div>
                      <Plus size={15} className="text-[#0066FF] dark:text-[#00D2FF] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};

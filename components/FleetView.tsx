import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  GitCompare,
  Check,
  X,
  LayoutGrid,
  List,
  QrCode,
  Camera,
  FileSpreadsheet,
} from 'lucide-react';
import { Athlete, Ski, TestSession } from '../types';
import { computeFleetAuthority } from '../src/lib/analyticsEngine';
import { useI18n } from '../src/lib/i18n';
import { Card } from './Card';
import { describeSki } from '../src/lib/describeSki';

interface FleetViewProps {
  skis: Ski[];
  sessions: TestSession[];
  athletes: Athlete[];
  selectedAthleteId: string;
  onSelectSki: (id: string) => void;
  onCompareSkis: (ids: string[]) => void;
  onUpsertSki: (ski: Ski, isUpdate: boolean) => Promise<void> | void;
  onDeleteSki: (id: string) => Promise<void> | void;
  onOpenQrStickers?: (targetSkis: Ski[]) => void;
  onOpenQrScanner?: () => void;
  onOpenCsvImport?: () => void;
}

const BRANDS = ['Rossignol', 'Fischer', 'Madshus', 'Salomon', 'Atomic', 'Kästle', 'Peltonen'];

export const FleetView: React.FC<FleetViewProps> = ({
  skis,
  sessions,
  athletes,
  selectedAthleteId,
  onSelectSki,
  onCompareSkis,
  onUpsertSki,
  onDeleteSki,
  onOpenQrStickers,
  onOpenQrScanner,
  onOpenCsvImport,
}) => {
  const { t, tx, term } = useI18n();
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [search, setSearch] = useState('');
  const [techniqueFilter, setTechniqueFilter] = useState<'ALL' | 'Skate' | 'Classic'>('ALL');
  const [constructionFilter, setConstructionFilter] = useState<string>('ALL');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  // Add / Edit Modal State
  const [editingSki, setEditingSki] = useState<Ski | null>(null);
  const [isNewModal, setIsNewModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const authorityMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeFleetAuthority>[number]>();
    computeFleetAuthority(skis, sessions).forEach((m) => map.set(m.id, m));
    return map;
  }, [skis, sessions]);

  const filteredSkis = useMemo(() => {
    const q = search.trim().toLowerCase();
    return skis
      .filter((s) => {
        if (techniqueFilter !== 'ALL' && s.technique !== techniqueFilter) return false;
        if (constructionFilter !== 'ALL' && s.construction !== constructionFilter) return false;
        if (!q) return true;
        return (
          s.id.toLowerCase().includes(q) ||
          (s.nickname || '').toLowerCase().includes(q) ||
          s.brand.toLowerCase().includes(q) ||
          (s.model || '').toLowerCase().includes(q) ||
          (s.grind || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const zA = authorityMap.get(a.id)?.bayesianZ ?? 99;
        const zB = authorityMap.get(b.id)?.bayesianZ ?? 99;
        return zA - zB || a.id.localeCompare(b.id);
      });
  }, [skis, search, techniqueFilter, constructionFilter, authorityMap]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const openAddModal = () => {
    const defaultOwner =
      selectedAthleteId !== 'ALL'
        ? selectedAthleteId
        : athletes[0]?.id || 'unassigned';
    setIsNewModal(true);
    setEditingSki({
      id: '',
      nickname: '',
      owner_id: defaultOwner,
      brand: 'Rossignol',
      model: '',
      technique: 'Skate',
      construction: 'Universal',
      grind: '',
      structure: 'None',
      is_active: true,
      created_at: new Date().toISOString(),
    });
  };

  const handleSaveSki = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSki || !editingSki.id.trim()) return;
    await onUpsertSki(
      {
        ...editingSki,
        id: editingSki.id.trim(),
      },
      !isNewModal
    );
    setEditingSki(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            {tx('Skipark', 'Ski park')}
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] mt-0.5">
            {skis.length} {tx('par. Velg to eller tre for å sammenligne dem.', 'pairs. Select two or three to compare them.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {compareIds.length >= 2 && (
            <button
              type="button"
              onClick={() => onCompareSkis(compareIds)}
              className="h-10 px-3.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <GitCompare size={15} /> {tx('Sammenlign (', 'Compare (')}{compareIds.length})
            </button>
          )}
          {onOpenQrScanner && (
            <button
              type="button"
              onClick={onOpenQrScanner}
              className="h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:border-[#0066FF]/50 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Camera size={14} /> {t('sync.scanQr')}
            </button>
          )}
          {onOpenQrStickers && filteredSkis.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onOpenQrStickers(
                  compareIds.length > 0
                    ? skis.filter((s) => compareIds.includes(s.id))
                    : filteredSkis
                )
              }
              className="h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:border-[#0066FF]/50 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <QrCode size={14} /> {t('qr.stickers')} (
              {compareIds.length > 0 ? compareIds.length : filteredSkis.length})
            </button>
          )}
          {onOpenCsvImport && (
            <button
              type="button"
              onClick={onOpenCsvImport}
              className="h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:border-[#059669]/50 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet size={14} /> {t('csv.importBtn')}
            </button>
          )}
          <button
            type="button"
            onClick={openAddModal}
            className="h-10 px-4 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus size={15} /> {tx('Legg til par', 'Add pair')}
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative w-full sm:w-auto sm:flex-1 sm:max-w-xs">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tx('Søk nummer, kallenavn, slip ...', 'Search #ID, nickname, grind...')}
              className="w-full h-9 pl-8 pr-3 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-xs focus:outline-none focus:border-[#0066FF] dark:focus:border-[#00D2FF]"
            />
          </div>

          <div className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-0.5">
            {(['ALL', 'Skate', 'Classic'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTechniqueFilter(t)}
                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  techniqueFilter === t
                    ? 'bg-[#0E1726] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17]'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                {t === 'ALL' ? tx('Alle', 'All') : term(t)}
              </button>
            ))}
          </div>

          <select
            value={constructionFilter}
            onChange={(e) => setConstructionFilter(e.target.value)}
            className="h-9 px-3 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-medium"
          >
            <option value="ALL">{tx('Alle typer', 'All types')}</option>
            <option value="Cold">{tx('Kald', 'Cold')}</option>
            <option value="Universal">{tx('Universal', 'Universal')}</option>
            <option value="Warm">{tx('Varm', 'Warm')}</option>
            <option value="Wet">{tx('Våt', 'Wet')}</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-mono text-[#475569] dark:text-[#94A3B8] hover:text-[#0E1726] dark:hover:text-[#F1F5F9] cursor-pointer"
            >
              {tx('Nullstill (', 'Clear (')}{compareIds.length})
            </button>
          )}
          <div className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#0066FF] dark:text-[#00D2FF]'
                  : 'text-[#94A3B8]'
              }`}
              aria-label={tx('Vis som liste', 'List view')}
            >
              <List size={15} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#0066FF] dark:text-[#00D2FF]'
                  : 'text-[#94A3B8]'
              }`}
              aria-label={tx('Vis som kort', 'Card view')}
            >
              <LayoutGrid size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Park Content */}
      {filteredSkis.length === 0 ? (
        <Card>
          <div className="py-12 text-center space-y-2">
            <p className="font-semibold">{tx('Ingen ski passer filteret.', 'No skis match your filter.')}</p>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              {tx('Legg til et par eller søk bredere.', 'Add a pair or broaden your search filter.')}
            </p>
          </div>
        </Card>
      ) : viewMode === 'table' ? (
        <Card noPadding>
          {/* Phone: one readable row per pair instead of a table that has to be scrolled sideways */}
          <ul className="sm:hidden divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
            {filteredSkis.map((ski) => {
              const auth = authorityMap.get(ski.id);
              const selected = compareIds.includes(ski.id);
              const ownerName = athletes.find((a) => a.id === ski.owner_id)?.name;
              return (
                <li
                  key={ski.id}
                  className={`flex items-center gap-1 px-2 py-2 ${
                    selected ? 'bg-[#0066FF]/5 dark:bg-[#00D2FF]/10' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleCompare(ski.id)}
                    className="shrink-0 w-10 h-10 flex items-center justify-center cursor-pointer"
                    aria-pressed={selected}
                    aria-label={tx(`Velg ski ${ski.id} for sammenligning`, `Select ski ${ski.id} to compare`)}
                  >
                    <span
                      className={`w-5 h-5 rounded border flex items-center justify-center ${
                        selected
                          ? 'bg-[#0066FF] dark:bg-[#00D2FF] border-transparent text-white dark:text-[#0B0F17]'
                          : 'border-[#CBD5E1] dark:border-[#334155]'
                      }`}
                    >
                      {selected && <Check size={12} strokeWidth={3} />}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectSki(ski.id)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <span className="block font-bold truncate">
                      {ski.nickname ? `${ski.nickname} (#${ski.id})` : `#${ski.id}`}
                    </span>
                    <span className="block text-xs text-[#475569] dark:text-[#94A3B8]">
                      {term(ski.technique)} · {describeSki(ski, term)}
                      {ownerName ? ` · ${ownerName}` : ''}
                    </span>
                    <span className="block text-xs text-[#475569] dark:text-[#94A3B8]">
                      {auth
                        ? tx(
                            `${auth.wins} av ${auth.totalTests} seire · Elo ${auth.elo}`,
                            `${auth.wins} of ${auth.totalTests} wins · Elo ${auth.elo}`
                          )
                        : tx('Ikke testet', 'Untested')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsNewModal(false);
                      setEditingSki({ ...ski });
                    }}
                    className="shrink-0 w-10 h-10 flex items-center justify-center text-[#475569] dark:text-[#94A3B8] cursor-pointer"
                    aria-label={tx(`Endre ski ${ski.id}`, `Edit ski ${ski.id}`)}
                  >
                    <Edit2 size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(ski.id)}
                    className="shrink-0 w-10 h-10 flex items-center justify-center text-[#475569] dark:text-[#94A3B8] cursor-pointer"
                    aria-label={tx(`Slett ski ${ski.id}`, `Delete ski ${ski.id}`)}
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F7F9FC] dark:bg-[#161F30] text-[11px] font-mono uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                  <th className="py-3 px-4 w-10">{tx('Velg', 'Pick')}</th>
                  <th className="py-3 px-4">{tx('Par', 'Pair & Spec')}</th>
                  <th className="py-3 px-4">{tx('Slip', 'Grind')}</th>
                  <th className="py-3 px-4">{tx('Spenn (FA / HR / P1-P2)', 'Camber (FA / HR / P1-P2)')}</th>
                  <th className="py-3 px-4">{tx('Z / Elo', 'Z / Elo')}</th>
                  <th className="py-3 px-4">{tx('Tester', 'Tests')}</th>
                  <th className="py-3 px-4 text-right">{tx('Handlinger', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] text-sm">
                {filteredSkis.map((ski) => {
                  const auth = authorityMap.get(ski.id);
                  const selected = compareIds.includes(ski.id);
                  const ownerName = athletes.find((a) => a.id === ski.owner_id)?.name;
                  return (
                    <tr
                      key={ski.id}
                      onClick={() => onSelectSki(ski.id)}
                      className={`hover:bg-[#F7F9FC] dark:hover:bg-[#161F30]/70 transition-colors cursor-pointer ${
                        selected ? 'bg-[#0066FF]/5 dark:bg-[#00D2FF]/10' : ''
                      }`}
                    >
                      <td
                        className="py-3 px-4"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCompare(ski.id);
                        }}
                      >
                        <button
                          type="button"
                          className={`w-5 h-5 rounded border flex items-center justify-center transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#0066FF] dark:bg-[#00D2FF] border-transparent text-white dark:text-[#0B0F17]'
                              : 'border-[#CBD5E1] dark:border-[#334155]'
                          }`}
                          aria-label={tx(`Velg ski ${ski.id} for sammenligning`, `Select ski ${ski.id} to compare`)}
                        >
                          {selected && <Check size={12} strokeWidth={3} />}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#0E1726] dark:text-[#F1F5F9]">
                          {ski.nickname ? `${ski.nickname} (#${ski.id})` : `#${ski.id}`}
                        </div>
                        <div className="text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
                          {term(ski.technique)} · {describeSki(ski, term)}
                          {ownerName ? ` · ${ownerName}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-bold">
                        {ski.grind || '–'}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#475569] dark:text-[#94A3B8] tabular-nums">
                        {ski.fa ?? '—'} / {ski.hr ? `${ski.hr.toFixed(1)}mm` : '—'} /{' '}
                        {ski.p1 ?? '—'}-{ski.p2 ?? '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums">
                        {auth ? (
                          <span>
                            <strong
                              className={
                                auth.bayesianZ <= -0.35
                                  ? 'text-[#059669] dark:text-[#10B981]'
                                  : ''
                              }
                            >
                              {auth.bayesianZ > 0 ? '+' : ''}
                              {auth.bayesianZ.toFixed(2)}
                            </strong>{' '}
                            · {auth.elo}
                          </span>
                        ) : (
                          <span className="text-[#94A3B8]">{tx('Ikke testet', 'Untested')}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#475569] dark:text-[#94A3B8]">
                        {auth ? `${auth.wins}W/${auth.totalTests}T` : '0'}
                      </td>
                      <td
                        className="py-3 px-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setIsNewModal(false);
                              setEditingSki({ ...ski });
                            }}
                            className="p-1.5 rounded-md text-[#475569] dark:text-[#94A3B8] hover:text-[#0066FF] dark:hover:text-[#00D2FF] cursor-pointer"
                            aria-label={tx(`Endre ski ${ski.id}`, `Edit ski ${ski.id}`)}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(ski.id)}
                            className="p-1.5 rounded-md text-[#475569] dark:text-[#94A3B8] hover:text-red-500 cursor-pointer"
                            aria-label={tx(`Slett ski ${ski.id}`, `Delete ski ${ski.id}`)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSkis.map((ski) => {
            const auth = authorityMap.get(ski.id);
            const selected = compareIds.includes(ski.id);
            return (
              <Card
                key={ski.id}
                onClick={() => onSelectSki(ski.id)}
                className={
                  selected ? 'border-[#0066FF] dark:border-[#00D2FF]' : ''
                }
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display text-lg font-extrabold">
                      {ski.nickname ? `${ski.nickname} (#${ski.id})` : `#${ski.id}`}
                    </div>
                    <div className="text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
                      {describeSki(ski, term)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleCompare(ski.id);
                    }}
                    className={`h-7 px-2.5 rounded-md text-[11px] font-bold border cursor-pointer ${
                      selected
                        ? 'bg-[#0066FF] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17] border-transparent'
                        : 'border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8]'
                    }`}
                  >
                    {selected ? tx('Valgt', 'Selected') : tx('Sammenlign', 'Compare')}
                  </button>
                </div>

                <div className="mt-4 pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                  <div>
                    <div className="text-[10px] text-[#94A3B8]">{tx('Z', 'Z')}</div>
                    <div className="font-bold">{auth ? auth.bayesianZ.toFixed(2) : '—'}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#94A3B8]">Elo</div>
                    <div className="font-bold">{auth?.elo ?? 1500}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#94A3B8]">FA / HR</div>
                    <div className="font-bold">
                      {ski.fa ?? '—'}/{ski.hr ? ski.hr.toFixed(1) : '—'}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Ski Modal */}
      {editingSki && (
        <div
          className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setEditingSki(null)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold">
                {isNewModal ? tx('Legg til skipar', 'Add pair') : tx(`Endre ski #${editingSki.id}`, `Edit Ski #${editingSki.id}`)}
              </h3>
              <button
                type="button"
                onClick={() => setEditingSki(null)}
                className="text-[#94A3B8] hover:text-[#0E1726] dark:hover:text-[#F1F5F9] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveSki} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                    {tx('Nummer på skiene *', 'Number on the skis *')}
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!isNewModal}
                    value={editingSki.id}
                    onChange={(e) => setEditingSki({ ...editingSki, id: e.target.value })}
                    placeholder={tx('f.eks. 12', 'e.g. 12')}
                    className="w-full h-9 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] font-mono disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                    {tx('Kallenavn (valgfritt)', 'Nickname (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={editingSki.nickname || ''}
                    onChange={(e) => setEditingSki({ ...editingSki, nickname: e.target.value })}
                    placeholder={tx('f.eks. Rennskia', 'e.g. Falun Rocket')}
                    className="w-full h-9 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                    {tx('Merke', 'Brand')}
                  </label>
                  <select
                    value={editingSki.brand}
                    onChange={(e) => setEditingSki({ ...editingSki, brand: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]"
                  >
                    {BRANDS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                    {tx('Teknikk', 'Technique')}
                  </label>
                  <select
                    value={editingSki.technique}
                    onChange={(e) =>
                      setEditingSki({
                        ...editingSki,
                        technique: e.target.value as 'Skate' | 'Classic',
                      })
                    }
                    className="w-full h-9 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]"
                  >
                    <option value="Skate">{tx('Skøyting', 'Skate')}</option>
                    <option value="Classic">{tx('Klassisk', 'Classic')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                    {tx('Type', 'Type')}
                  </label>
                  <select
                    value={editingSki.construction}
                    onChange={(e) =>
                      setEditingSki({
                        ...editingSki,
                        construction: e.target.value as Ski['construction'],
                      })
                    }
                    className="w-full h-9 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]"
                  >
                    <option value="Cold">{tx('Kald', 'Cold')}</option>
                    <option value="Universal">{tx('Universal', 'Universal')}</option>
                    <option value="Warm">{tx('Varm', 'Warm')}</option>
                    <option value="Wet">{tx('Våt', 'Wet')}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                    {tx('Modell', 'Model')}
                  </label>
                  <input
                    type="text"
                    value={editingSki.model}
                    onChange={(e) => setEditingSki({ ...editingSki, model: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                    {tx('Steinslip', 'Stone Grind')}
                  </label>
                  <input
                    type="text"
                    value={editingSki.grind}
                    onChange={(e) => setEditingSki({ ...editingSki, grind: e.target.value })}
                    placeholder={tx('f.eks. fin lineær', 'e.g. fine linear')}
                    className="w-full h-9 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                    {tx('Utøver', 'Athlete')}
                  </label>
                  <select
                    value={editingSki.owner_id}
                    onChange={(e) => setEditingSki({ ...editingSki, owner_id: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]"
                  >
                    {athletes.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Camber DNA Inputs */}
              <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#1E293B]">
                <p className="font-mono uppercase tracking-wider text-[10px] font-bold text-[#0066FF] dark:text-[#00D2FF] mb-2">
                  {tx('Spenn og trykksoner (valgfritt)', 'Camber and pressure zones (optional)')}
                </p>
                <div className="grid grid-cols-4 gap-2.5">
                  <div>
                    <label className="block font-mono text-[11px] text-[#475569] dark:text-[#94A3B8] mb-1">
                      {tx('FA (stivhet)', 'FA (stiffness)')}
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={editingSki.fa ?? ''}
                      onChange={(e) =>
                        setEditingSki({
                          ...editingSki,
                          fa: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] text-[#475569] dark:text-[#94A3B8] mb-1">
                      {tx('HR (mm)', 'HR (mm)')}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={editingSki.hr ?? ''}
                      onChange={(e) =>
                        setEditingSki({
                          ...editingSki,
                          hr: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] text-[#475569] dark:text-[#94A3B8] mb-1">
                      {tx('P1 (foran)', 'P1 (Front)')}
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={editingSki.p1 ?? ''}
                      onChange={(e) =>
                        setEditingSki({
                          ...editingSki,
                          p1: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] text-[#475569] dark:text-[#94A3B8] mb-1">
                      {tx('P2 (bak)', 'P2 (Rear)')}
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={editingSki.p2 ?? ''}
                      onChange={(e) =>
                        setEditingSki({
                          ...editingSki,
                          p2: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B]">
                <button
                  type="button"
                  onClick={() => setEditingSki(null)}
                  className="h-9 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] font-semibold cursor-pointer"
                >
                  {tx('Avbryt', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="h-9 px-5 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white font-bold cursor-pointer"
                >
                  {isNewModal ? tx('Legg til', 'Add Pair') : tx('Lagre', 'Save Changes')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inline Delete Confirmation */}
      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmDeleteId(null)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-base font-bold">{tx('Slette ski #', 'Delete Ski #')}{confirmDeleteId}?</h3>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              {tx('Paret fjernes fra skiparken. Gamle tester med paret blir stående.', 'The pair is removed from your ski park. Old tests with it are kept.')}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="h-9 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-semibold cursor-pointer"
              >
                {tx('Avbryt', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = confirmDeleteId;
                  setConfirmDeleteId(null);
                  await onDeleteSki(id);
                }}
                className="h-9 px-3.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                {tx('Slett', 'Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

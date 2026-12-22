import React, { useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Athlete, Ski } from '../types';
import { useI18n } from '../src/lib/i18n';
import { freePairId } from '../src/lib/people';

interface SkiFormProps {
  /** The pair to edit. Without it the form adds new pairs. */
  ski?: Ski;
  allSkis: Ski[];
  athletes: Athlete[];
  ownerId: string;
  onSave: (ski: Ski, isUpdate: boolean) => Promise<void> | void;
  onClose: () => void;
}

const BRANDS = ['Fischer', 'Madshus', 'Rossignol', 'Salomon', 'Atomic', 'Kästle', 'Peltonen', 'Yoko'];

function mostUsed(values: string[], limit: number): string[] {
  const counts = new Map<string, number>();
  for (const value of values) {
    const name = value?.trim();
    if (name && name !== 'Unknown') counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return Array.from(counts).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([name]) => name);
}

/** The next number after the highest this person has. */
function nextNumber(skis: Ski[], ownerId: string): string {
  const numbers = skis.filter((s) => s.owner_id === ownerId).map((s) => parseInt(s.id, 10)).filter(Number.isFinite);
  return String(Math.max(0, ...numbers) + 1);
}

/** Adding a pair takes a few taps. The number is suggested, and the last brand and type are remembered. */
export const SkiForm: React.FC<SkiFormProps> = ({ ski: existing, allSkis, athletes, ownerId, onSave, onClose }) => {
  const { tx } = useI18n();
  const isNew = !existing;
  const blank = (previous?: Ski, skis = allSkis): Ski => {
    const like = previous ?? skis.filter((s) => s.owner_id === ownerId).at(-1);
    return {
      id: nextNumber(skis, previous?.owner_id ?? ownerId),
      nickname: '',
      owner_id: previous?.owner_id ?? ownerId,
      brand: like?.brand ?? 'Unknown',
      model: '',
      technique: like?.technique ?? 'Skate',
      construction: 'Universal',
      grind: '',
      structure: 'None',
      is_active: true,
      created_at: new Date().toISOString(),
    };
  };
  const [ski, setSki] = useState<Ski>(() => existing ?? blank());
  const [showMore, setShowMore] = useState(!!existing);
  const [added, setAdded] = useState<Ski[]>([]);
  const change = (patch: Partial<Ski>) => setSki((s) => ({ ...s, ...patch }));

  const brands = useMemo(() => {
    const known = mostUsed([...allSkis.map((s) => s.brand)], 12);
    return [...BRANDS, ...known.filter((b) => !BRANDS.includes(b))];
  }, [allSkis]);
  const [typingBrand, setTypingBrand] = useState(false);
  const grinds = useMemo(() => {
    const mine = allSkis.filter((s) => s.owner_id === ownerId).map((s) => s.grind);
    return Array.from(new Set([...mostUsed(mine, 4), ...mostUsed(allSkis.map((s) => s.grind), 8)])).slice(0, 8);
  }, [allSkis, ownerId]);

  const id = ski.id.trim().replace(/^#/, '');
  const everyone = [...allSkis, ...added];
  const same = isNew ? everyone.find((s) => s.id.toLowerCase() === id.toLowerCase()) : undefined;
  const isMine = same?.owner_id === ski.owner_id;
  const owner = athletes.find((a) => a.id === ski.owner_id);
  const storedId = same && !isMine ? freePairId(id, owner, new Set(everyone.map((s) => s.id))) : id;
  const canSave = id !== '' && !isMine;

  const save = async (another: boolean) => {
    if (!canSave) return;
    const saved = { ...ski, id: storedId };
    await onSave(saved, !isNew);
    if (!another) return onClose();
    setAdded((list) => [...list, saved]);
    setSki(blank(saved, [...everyone, saved]));
    setTypingBrand(false);
  };

  const field =
    'w-full h-12 px-3 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#CBD5E1] dark:border-[#334155] text-base';
  const label = 'block text-sm font-bold mb-1.5';
  const chip = (text: string, active: boolean, onClick: () => void, grow = false) => (
    <button
      key={text}
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`h-12 px-4 rounded-xl border text-sm font-semibold cursor-pointer ${grow ? 'flex-1' : ''} ${
        active
          ? 'bg-[#0066FF] text-white border-transparent'
          : 'bg-white dark:bg-[#111827] border-[#CBD5E1] dark:border-[#334155]'
      }`}
    >
      {text}
    </button>
  );
  const number = (text: string, key: 'fa' | 'hr' | 'p1' | 'p2', step: string) => (
    <label className="block">
      <span className={label}>{text}</span>
      <input
        type="number"
        inputMode="decimal"
        step={step}
        value={ski[key] ?? ''}
        onChange={(e) => change({ [key]: e.target.value ? Number(e.target.value) : undefined })}
        className={field}
      />
    </label>
  );

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/60 flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={isNew ? tx('Legg til skipar', 'Add pair') : tx('Endre skipar', 'Edit pair')}
        onSubmit={(e) => {
          e.preventDefault();
          void save(false);
        }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[94dvh] flex flex-col bg-white dark:bg-[#111827] rounded-t-2xl sm:rounded-2xl overflow-hidden"
      >
        <div className="px-5 py-3 flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#1E293B]">
          <h3 className="text-lg font-extrabold">
            {isNew ? tx('Legg til skipar', 'Add pair') : tx(`Endre par #${ski.id}`, `Edit pair #${ski.id}`)}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={tx('Lukk', 'Close')}
            className="w-11 h-11 -mr-2 inline-flex items-center justify-center cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5">
          {added.length > 0 && (
            <p role="status" className="flex items-center gap-2 text-sm font-semibold text-[#047857] dark:text-[#10B981]">
              <Check size={18} className="shrink-0" />
              {tx('Lagt til:', 'Added:')} {added.map((s) => `#${s.id}`).join(', ')}
            </p>
          )}

          {isNew && (
            <label className="block">
              <span className={label}>{tx('Nummer på skiene', 'Number on the skis')}</span>
              <input
                type="text"
                required
                maxLength={40}
                value={ski.id}
                onFocus={(e) => e.target.select()}
                onChange={(e) => change({ id: e.target.value })}
                className={`${field} text-xl font-bold`}
              />
              {same && (
                <span className="block mt-1.5 text-sm">
                  {isMine
                    ? tx(`Du har allerede et par ${id}. Velg et annet nummer.`, `You already have a pair ${id}. Choose another number.`)
                    : tx(
                        `${athletes.find((a) => a.id === same.owner_id)?.name ?? 'Noen andre'} har også et par ${id}. Ditt lagres som ${storedId}.`,
                        `${athletes.find((a) => a.id === same.owner_id)?.name ?? 'Someone else'} also has a pair ${id}. Yours is saved as ${storedId}.`
                      )}
                </span>
              )}
            </label>
          )}

          <div>
            <span className={label}>{tx('Merke', 'Brand')}</span>
            <div className="flex flex-wrap gap-2">
              {brands.map((b) => chip(b, !typingBrand && ski.brand === b, () => {
                setTypingBrand(false);
                change({ brand: b });
              }))}
              {chip(tx('Annet', 'Other'), typingBrand, () => {
                setTypingBrand(true);
                change({ brand: '' });
              })}
            </div>
            {typingBrand && (
              <input
                type="text"
                autoFocus
                maxLength={60}
                value={ski.brand}
                onChange={(e) => change({ brand: e.target.value })}
                aria-label={tx('Navn på merket', 'Name of the brand')}
                className={`${field} mt-2`}
              />
            )}
          </div>

          <div>
            <span className={label}>{tx('Teknikk', 'Technique')}</span>
            <div className="flex gap-2">
              {chip(tx('Skøyting', 'Skate'), ski.technique === 'Skate', () => change({ technique: 'Skate' }), true)}
              {chip(tx('Klassisk', 'Classic'), ski.technique === 'Classic', () => change({ technique: 'Classic' }), true)}
            </div>
          </div>

          <div>
            <label>
              <span className={label}>{tx('Slip', 'Grind')}</span>
              <input
                type="text"
                maxLength={80}
                value={ski.grind}
                onChange={(e) => change({ grind: e.target.value })}
                className={field}
              />
            </label>
            {grinds.length > 0 && (
              <div className="mt-2 flex gap-2 overflow-x-auto no-scrollbar">
                {grinds.map((g) => (
                  <span key={g} className="shrink-0">
                    {chip(g, ski.grind === g, () => change({ grind: ski.grind === g ? '' : g }))}
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            aria-expanded={showMore}
            onClick={() => setShowMore((v) => !v)}
            className="h-11 text-sm font-bold text-[#0066FF] dark:text-[#00D2FF] cursor-pointer"
          >
            {showMore ? tx('Vis færre felt', 'Show fewer fields') : tx('Kallenavn, modell, type og spenn', 'Nickname, model, type and camber')}
          </button>
          {showMore && (
            <div className="space-y-4">
              <label className="block">
                <span className={label}>{tx('Kallenavn', 'Nickname')}</span>
                <input type="text" maxLength={60} value={ski.nickname || ''} onChange={(e) => change({ nickname: e.target.value })} className={field} />
              </label>
              <label className="block">
                <span className={label}>{tx('Modell', 'Model')}</span>
                <input type="text" maxLength={80} value={ski.model} onChange={(e) => change({ model: e.target.value })} className={field} />
              </label>
              <div>
                <span className={label}>{tx('Type', 'Type')}</span>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['Cold', tx('Kald', 'Cold')],
                      ['Universal', tx('Universal', 'Universal')],
                      ['Warm', tx('Varm', 'Warm')],
                      ['Wet', tx('Våt', 'Wet')],
                    ] as const
                  ).map(([value, text]) => chip(text, ski.construction === value, () => change({ construction: value })))}
                </div>
              </div>
              {athletes.length > 1 && (
                <label className="block">
                  <span className={label}>{tx('Eier', 'Owner')}</span>
                  <select value={ski.owner_id} onChange={(e) => change({ owner_id: e.target.value })} className={field}>
                    {!owner && <option value={ski.owner_id}>{tx('Ikke valgt', 'Not set')}</option>}
                    {athletes.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="grid grid-cols-2 gap-3">
                {number(tx('FA (stivhet)', 'FA (stiffness)'), 'fa', '1')}
                {number('HR (mm)', 'hr', '0.1')}
                {number(tx('P1 (foran)', 'P1 (front)'), 'p1', '1')}
                {number(tx('P2 (bak)', 'P2 (rear)'), 'p2', '1')}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 pb-safe border-t border-[#E2E8F0] dark:border-[#1E293B] flex flex-wrap gap-2">
          {isNew && (
            <button
              type="button"
              disabled={!canSave}
              onClick={() => void save(true)}
              className="flex-1 h-13 mb-3 px-3 rounded-xl border border-[#0066FF] text-[#0066FF] dark:text-[#00D2FF] dark:border-[#00D2FF] font-bold cursor-pointer disabled:opacity-40"
            >
              {tx('Lagre og ta neste', 'Save and add next')}
            </button>
          )}
          <button
            type="submit"
            disabled={!canSave}
            className="flex-1 h-13 mb-3 px-3 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white font-bold cursor-pointer disabled:opacity-40"
          >
            {tx('Lagre', 'Save')}
          </button>
        </div>
      </form>
    </div>
  );
};

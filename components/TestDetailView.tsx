import React, { useState } from 'react';
import { X, Printer, Edit2, Image as ImageIcon, Save, Star, Share2 } from 'lucide-react';
import { Ski, TestSession } from '../types';
import { renderResultImage, shareImage } from '../src/lib/shareImage';
import { useI18n } from '../src/lib/i18n';

interface TestDetailViewProps {
  session: TestSession;
  skis: Ski[];
  onClose: () => void;
  onSelectSki: (id: string) => void;
  onUpdateSession: (updated: TestSession) => Promise<void> | void;
  onShareSessionToCommunity?: (sessionId: string) => void;
}

export const TestDetailView: React.FC<TestDetailViewProps> = ({
  session,
  skis,
  onClose,
  onSelectSki,
  onUpdateSession,
  onShareSessionToCommunity,
}) => {
  const { lang, tx, term } = useI18n();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<TestSession>(session);
  const [saving, setSaving] = useState(false);
  const [shareError, setShareError] = useState('');

  const handleShareImage = async () => {
    setShareError('');
    try {
      await shareImage(await renderResultImage(draft, skis, lang), `godglid-${draft.date}.png`);
    } catch {
      setShareError(tx('Klarte ikke å lage bildet. Prøv igjen.', 'Could not create the image. Try again.'));
    }
  };

  const sortedResults = [...draft.results].sort((a, b) => a.rank - b.rank);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onUpdateSession(draft);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 px-4 sm:px-6 py-4 bg-white dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-[#1E293B] space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-extrabold tracking-tight">
                {draft.location}
              </h2>
              <p className="text-sm text-[#475569] dark:text-[#94A3B8] mt-0.5">
                {draft.session_type === 'Product'
                  ? `${tx('Produkttest', 'Product test')} (${term(draft.product_category || 'Wax')})`
                  : draft.protocol === 'Kick'
                  ? tx('Festetest', 'Kick test')
                  : tx('Glidtest', 'Glide test')}{' '}
                · {new Date(`${draft.date}T12:00:00`).toLocaleDateString(lang === 'no' ? 'nb-NO' : 'en-GB')}
                {draft.tester_name ? ` · ${draft.tester_name}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="no-print h-11 w-11 shrink-0 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-center text-[#475569] dark:text-[#94A3B8] cursor-pointer"
              aria-label={tx('Lukk testen', 'Close test')}
            >
              <X size={18} />
            </button>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            {editing ? (
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="h-11 px-4 rounded-lg bg-[#059669] text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save size={15} /> {tx('Lagre', 'Save')}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleShareImage}
                  className="h-11 px-4 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ImageIcon size={15} /> {tx('Del som bilde', 'Share as image')}
                </button>
                <button type="button" onClick={() => setEditing(true)} className="h-11 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Edit2 size={15} /> {tx('Endre', 'Edit')}
                </button>
              </>
            )}
            <button type="button" onClick={() => window.print()} className="h-11 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <Printer size={15} /> {tx('Skriv ut', 'Print')}
            </button>
            {onShareSessionToCommunity && (
              <button type="button" onClick={() => onShareSessionToCommunity(draft.id)} className="h-11 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Share2 size={15} /> {tx('Del åpent', 'Share openly')}
              </button>
            )}
          </div>
          {shareError && <p className="text-sm text-red-600 dark:text-red-400">{shareError}</p>}
        </div>

        <div className="p-6 space-y-5">
          {/* Weather Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 font-mono text-xs">
            <div className="p-3 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]">
              <div className="text-[10px] text-[#94A3B8]">{tx('Luft', 'Air')}</div>
              <div className="font-bold text-sm mt-0.5 tabular-nums">
                {draft.air_temp !== null ? `${draft.air_temp}°C` : '—'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]">
              <div className="text-[10px] text-[#94A3B8]">{tx('Snø', 'Snow')}</div>
              <div className="font-bold text-sm mt-0.5 tabular-nums">
                {draft.snow_temp !== null ? `${draft.snow_temp}°C` : '—'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]">
              <div className="text-[10px] text-[#94A3B8]">{tx('Fuktighet', 'Humidity')}</div>
              <div className="font-bold text-sm mt-0.5 tabular-nums">
                {draft.humidity !== null ? `${draft.humidity}%` : '—'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]">
              <div className="text-[10px] text-[#94A3B8]">{tx('Snøtype', 'Snow type')}</div>
              <div className="font-bold text-sm mt-0.5">{term(draft.grain_shape || draft.snow_type)}</div>
            </div>
            <div className="p-3 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]">
              <div className="text-[10px] text-[#94A3B8]">{tx('Spor', 'Track')}</div>
              <div className="font-bold text-sm mt-0.5">{term(draft.track_state || 'Hard')}</div>
            </div>
          </div>

          {/* Results Table */}
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#1E293B]">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="bg-[#F7F9FC] dark:bg-[#161F30] border-b border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8]">
                  <th className="py-2.5 px-3">{tx('Plass', 'Rank')}</th>
                  <th className="py-2.5 px-3">
                    {draft.session_type === 'Product' ? tx('Produkt', 'Product') : tx('Skipar', 'Ski Pair')}
                  </th>
                  <th className="py-2.5 px-3">{tx('Slip og smøring', 'Grind and wax')}</th>
                  <th className="py-2.5 px-3">
                    {draft.protocol === 'Kick' ? tx('Feste / glid', 'Kick / Glide') : tx('Bak (cm)', 'Behind (cm)')}
                  </th>
                  <th className="py-2.5 px-3 text-right">{tx('Valg', 'Pick')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                {sortedResults.map((r) => {
                  const ski = r.ski_id ? skis.find((k) => k.id === r.ski_id) : undefined;
                  return (
                    <tr
                      key={r.id}
                      onClick={() => {
                        if (!editing && ski) {
                          onClose();
                          onSelectSki(ski.id);
                        }
                      }}
                      className={
                        !editing && ski
                          ? 'hover:bg-[#F7F9FC] dark:hover:bg-[#161F30]/70 cursor-pointer'
                          : ''
                      }
                    >
                      <td className="py-2.5 px-3 font-extrabold tabular-nums">#{r.rank}</td>
                      <td className="py-2.5 px-3 font-sans font-bold text-[#0E1726] dark:text-[#F1F5F9]">
                        {draft.session_type === 'Product'
                          ? r.product_name || tx(`Nr. ${r.bib}`, `Bib ${r.bib}`)
                          : ski?.nickname
                          ? `${ski.nickname} (#${ski.id})`
                          : `#${r.ski_id}`}
                      </td>
                      <td className="py-2.5 px-3 text-[#475569] dark:text-[#94A3B8]">
                        {r.grind || ski?.grind || tx('ukjent slip', 'unknown grind')}
                        {ski ? ` · ${term(ski.construction)}` : ''}
                        {[r.kick_base, r.kick_middle, r.kick_top].some(Boolean) && (
                          <div className="mt-0.5">
                            {[r.kick_base, r.kick_middle, r.kick_top].filter(Boolean).join(' + ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">
                        {draft.protocol === 'Kick' ? (
                          `${r.kick_score ?? '–'} / ${r.glide_score ?? '–'}`
                        ) : editing ? (
                          <input
                            type="number"
                            value={r.diff_cm}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                results: prev.results.map((x) =>
                                  x.id === r.id ? { ...x, diff_cm: Number(e.target.value) } : x
                                ),
                              }))
                            }
                            className="w-20 h-7 px-2 rounded bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]"
                          />
                        ) : r.diff_cm === 0 ? (
                          <span className="text-[#059669] dark:text-[#10B981] font-bold">{tx('Best', 'Best')}</span>
                        ) : (
                          `+${r.diff_cm} cm`
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {r.is_race_pair && (
                          <span className="inline-flex items-center gap-1 text-[#D97706] dark:text-[#F59E0B] font-bold">
                            <Star size={12} fill="currentColor" /> {tx('Renn', 'Race')}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase tracking-wider font-bold text-[#475569] dark:text-[#94A3B8]">
              {tx('Notater', 'Notes')}
            </label>
            {editing ? (
              <textarea
                rows={3}
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                className="w-full p-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs"
              />
            ) : (
              <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
                {draft.notes || tx('Ingen notater.', 'No notes.')}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

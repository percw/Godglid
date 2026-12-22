import React, { useMemo, useState } from 'react';
import {
  Search,
  Download,
  Upload,
  Trash2,
  ChevronRight,
  FileJson,
  FileSpreadsheet,
  Share2,
  Trophy,
} from 'lucide-react';
import { summarizeSeason } from '../src/lib/season';
import { SeasonModal } from './SeasonModal';
import { Athlete, Ski, TeamBackupPayload, TeamProfile, Tester, TestSession } from '../types';
import { Card } from './Card';
import { useI18n } from '../src/lib/i18n';

interface HistoryViewProps {
  sessions: TestSession[];
  skis: Ski[];
  athletes: Athlete[];
  myAthleteId: string;
  testers: Tester[];
  teamProfile: TeamProfile | null;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string) => Promise<void> | void;
  onBatchImport: (payload: { skis: Ski[]; sessions: TestSession[] }) => Promise<void> | void;
  onOpenCsvImport?: () => void;
  onShareSessionToCommunity?: (sessionId: string) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  sessions,
  skis,
  athletes,
  myAthleteId,
  testers,
  teamProfile,
  onSelectSession,
  onDeleteSession,
  onBatchImport,
  onOpenCsvImport,
  onShareSessionToCommunity,
}) => {
  const { tx, term } = useI18n();
  const [seasonOpen, setSeasonOpen] = useState(false);
  const season = useMemo(() => summarizeSeason(sessions), [sessions]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'Fleet' | 'Product'>('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessions.filter((s) => {
      if (typeFilter === 'Fleet' && s.session_type === 'Product') return false;
      if (typeFilter === 'Product' && s.session_type !== 'Product') return false;
      if (!q) return true;
      return (
        s.location.toLowerCase().includes(q) ||
        s.date.includes(q) ||
        (s.notes || '').toLowerCase().includes(q) ||
        s.results.some(
          (r) =>
            (r.ski_id || '').toLowerCase().includes(q) ||
            (r.product_name || '').toLowerCase().includes(q)
        )
      );
    });
  }, [sessions, search, typeFilter]);

  const handleExportCsv = () => {
    const headers = [
      'Date',
      'Location',
      'SessionType',
      'AirTemp',
      'SnowTemp',
      'Humidity',
      'Grain',
      'Track',
      'Rank',
      'SkiID',
      'Product',
      'DiffCm',
      'Grind',
      'Notes',
    ];
    const rows = [headers.join(',')];
    sessions.forEach((s) => {
      s.results.forEach((r) => {
        const vals = [
          s.date,
          `"${(s.location || '').replace(/"/g, '""')}"`,
          s.session_type || 'Fleet',
          s.air_temp ?? '',
          s.snow_temp ?? '',
          s.humidity ?? '',
          s.grain_shape || '',
          s.track_state || '',
          r.rank,
          r.ski_id || '',
          `"${(r.product_name || '').replace(/"/g, '""')}"`,
          r.diff_cm ?? 0,
          r.grind || '',
          `"${(s.notes || '').replace(/"/g, '""')}"`,
        ];
        rows.push(vals.join(','));
      });
    });

    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `godglid_sessions_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJsonBackup = () => {
    const payload: TeamBackupPayload = {
      version: 'godglid-2027-v1',
      exportedAt: new Date().toISOString(),
      team: teamProfile || {
        id: 'local_backup',
        name: 'GodGlid Team',
        created_at: new Date().toISOString(),
      },
      athletes,
      testers,
      skis,
      sessions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `godglid_full_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSmartImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportNotice(null);

    try {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text) as Partial<TeamBackupPayload>;
        const importedSkis = Array.isArray(parsed.skis) ? parsed.skis : [];
        const importedSessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
        if (importedSkis.length === 0 && importedSessions.length === 0) {
          throw new Error(tx('JSON-filen inneholder verken ski eller tester.', 'JSON file contains no skis or sessions.'));
        }
        await onBatchImport({ skis: importedSkis, sessions: importedSessions });
        setImportNotice({
          type: 'success',
          text: tx(`Hentet inn ${importedSkis.length} par og ${importedSessions.length} tester fra sikkerhetskopien.`, `Restored ${importedSkis.length} pairs and ${importedSessions.length} tests from the backup.`),
        });
      } else {
        // Smart CSV parser
        const lines = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        if (lines.length < 2) throw new Error(tx('CSV-filen har ingen rader.', 'CSV file has no data rows.'));
        const headerCols = lines[0].split(',').map((h) => h.trim().toLowerCase());
        const findCol = (keys: string[]) =>
          headerCols.findIndex((h) => keys.some((k) => h.includes(k)));

        const iDate = findCol(['date']);
        const iLoc = findCol(['location', 'place', 'venue']);
        const iTemp = findCol(['air', 'temp']);
        const iSki = findCol(['ski']);
        const iRank = findCol(['rank', 'pos']);
        const iDiff = findCol(['diff', 'cm']);
        const iGrind = findCol(['grind']);

        if (iSki === -1) {
          throw new Error(tx('Fant ingen kolonne med «Ski» i CSV-filen.', 'Could not detect a "Ski" column in this CSV.'));
        }

        const existingSkiIds = new Set(skis.map((s) => s.id));
        const newSkis: Ski[] = [];
        const sessionMap = new Map<string, TestSession>();

        for (let i = 1; i < lines.length; i++) {
          const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
          const skiId = cols[iSki];
          if (!skiId) continue;

          const dateVal = iDate >= 0 && cols[iDate] ? cols[iDate] : new Date().toISOString().split('T')[0];
          const locVal = iLoc >= 0 && cols[iLoc] ? cols[iLoc] : 'Imported Venue';
          const tempVal = iTemp >= 0 && cols[iTemp] !== '' ? parseFloat(cols[iTemp]) : null;
          const rankVal = iRank >= 0 ? parseInt(cols[iRank], 10) || 1 : 1;
          const diffVal = iDiff >= 0 ? parseFloat(cols[iDiff]) || 0 : 0;
          const grindVal = iGrind >= 0 && cols[iGrind] ? cols[iGrind] : 'Universal';

          if (!existingSkiIds.has(skiId)) {
            existingSkiIds.add(skiId);
            newSkis.push({
              id: skiId,
              owner_id: myAthleteId,
              brand: 'Unknown',
              model: 'CSV Import',
              technique: 'Skate',
              construction: 'Universal',
              grind: grindVal,
              structure: 'None',
              is_active: true,
              created_at: new Date().toISOString(),
            });
          }

          const sessKey = `${dateVal}-${locVal}`.replace(/[^a-zA-Z0-9_-]/g, '_');
          if (!sessionMap.has(sessKey)) {
            sessionMap.set(sessKey, {
              id: sessKey,
              date: dateVal,
              location: locVal,
              session_type: 'Fleet',
              test_mode: 'Hardware',
              protocol: 'Glide',
              air_temp: Number.isFinite(tempVal as number) ? (tempVal as number) : null,
              snow_temp: null,
              humidity: null,
              snow_type: 'Unknown',
              grain_shape: null,
              track_state: null,
              notes: 'Imported via CSV',
              results: [],
            });
          }
          sessionMap.get(sessKey)!.results.push({
            id: `${sessKey}-${skiId}-${i}`,
            ski_id: skiId,
            rank: rankVal,
            diff_cm: diffVal,
            grind: grindVal,
          });
        }

        const importedSessions = Array.from(sessionMap.values());
        await onBatchImport({ skis: newSkis, sessions: importedSessions });
        setImportNotice({
          type: 'success',
          text: tx(`Hentet inn ${importedSessions.length} tester og ${newSkis.length} nye par fra CSV.`, `Imported ${importedSessions.length} tests and ${newSkis.length} new pairs from CSV.`),
        });
      }
    } catch (err: any) {
      setImportNotice({ type: 'error', text: err?.message || tx('Importen mislyktes.', 'Import failed.') });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {season && seasonOpen && <SeasonModal summary={season} skis={skis} onClose={() => setSeasonOpen(false)} />}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            {tx('Alle tester', 'All tests')}
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] mt-0.5">
            {sessions.length} {sessions.length === 1 ? tx('test.', 'test.') : tx('tester.', 'tests.')} {tx('Dataene er dine, last dem ned når du vil.', 'The data is yours, download it anytime.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {season && (
            <button
              type="button"
              onClick={() => setSeasonOpen(true)}
              className="h-9 px-3.5 rounded-lg bg-[#0E1726] dark:bg-[#F1F5F9] text-white dark:text-[#0E1726] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trophy size={14} /> {tx('Sesongen din', 'Your season')}
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:border-[#0066FF]/50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet size={14} /> {tx('Last ned CSV', 'Download CSV')}
          </button>
          <button
            type="button"
            onClick={handleExportJsonBackup}
            className="h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:border-[#0066FF]/50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileJson size={14} /> {tx('Sikkerhetskopi', 'Backup')}
          </button>
          {onOpenCsvImport && (
            <button
              type="button"
              onClick={onOpenCsvImport}
              className="h-9 px-3.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet size={14} /> {tx('Hent fra regneark', 'Import a spreadsheet')}
            </button>
          )}
          <label className="h-9 px-3.5 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Upload size={14} /> {tx('Åpne sikkerhetskopi', 'Open backup')}
            <input
              type="file"
              accept=".csv,.json"
              onChange={handleSmartImport}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {importNotice && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-semibold border ${
            importNotice.type === 'error'
              ? 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400'
              : 'bg-[#059669]/10 border-[#059669]/30 text-[#059669] dark:text-[#10B981]'
          }`}
        >
          {importNotice.text}
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-auto sm:flex-1 sm:max-w-sm">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx('Søk sted, dato, ski eller smøring ...', 'Search venue, date, ski #, or wax...')}
            className="w-full h-9 pl-8 pr-3 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-xs focus:outline-none focus:border-[#0066FF] dark:focus:border-[#00D2FF]"
          />
        </div>

        <div className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-0.5">
          {(['ALL', 'Fleet', 'Product'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                typeFilter === t
                  ? 'bg-[#0E1726] dark:bg-[#00D2FF] text-white dark:text-[#0B0F17]'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              {t === 'ALL' ? tx('Alle', 'All') : t === 'Fleet' ? tx('Ski', 'Skis') : tx('Produkt', 'Product')}
            </button>
          ))}
        </div>
      </div>

      {/* Sessions Table */}
      <Card noPadding>
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#475569] dark:text-[#94A3B8]">
            {tx('Ingen tester passer søket.', 'No sessions match your search.')}
          </div>
        ) : (
          <>
          {/* Phone: one readable row per test. Sharing and deleting are at the right edge */}
          <ul className="sm:hidden divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
            {filtered.map((s) => {
              const isProduct = s.session_type === 'Product';
              const best = s.results.filter((r) => r.rank === 1);
              const winners = (best.length ? best : s.results.slice(0, 1))
                .map((r) => (isProduct ? r.product_name : r.ski_id ? `#${r.ski_id}` : ''))
                .filter(Boolean)
                .join(', ');
              return (
                <li key={s.id} className="flex items-center gap-1 pl-4 pr-2 py-3">
                  <button
                    type="button"
                    onClick={() => onSelectSession(s.id)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <span className="block font-bold truncate">{s.location}</span>
                    <span className="block text-xs text-[#475569] dark:text-[#94A3B8]">
                      {s.date} · {isProduct ? term(s.product_category || 'Wax') : term(s.protocol || 'Glide')}
                      {s.air_temp !== null ? ` · ${s.air_temp} °C` : ''}
                    </span>
                    {winners && (
                      <span className="block text-sm truncate">
                        {tx('Best:', 'Best:')}{' '}
                        <strong className="text-[#059669] dark:text-[#10B981]">{winners}</strong>{' '}
                        {tx(`av ${s.results.length}`, `of ${s.results.length}`)}
                      </span>
                    )}
                  </button>
                  {onShareSessionToCommunity && (
                    <button
                      type="button"
                      onClick={() => onShareSessionToCommunity(s.id)}
                      className="shrink-0 w-10 h-10 flex items-center justify-center text-[#475569] dark:text-[#94A3B8] cursor-pointer"
                      aria-label={tx('Del testen anonymt', 'Share anonymized test')}
                    >
                      <Share2 size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(s.id)}
                    className="shrink-0 w-10 h-10 flex items-center justify-center text-[#475569] dark:text-[#94A3B8] cursor-pointer"
                    aria-label={tx('Slett testen', 'Delete test')}
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F7F9FC] dark:bg-[#161F30] text-[11px] font-mono uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                  <th className="py-3 px-4">{tx('Dato', 'Date')}</th>
                  <th className="py-3 px-4">{tx('Sted og type', 'Venue & Type')}</th>
                  <th className="py-3 px-4">{tx('Føre', 'Conditions')}</th>
                  <th className="py-3 px-4">{tx('Vinner', 'Winner')}</th>
                  <th className="py-3 px-4">{tx('Antall', 'Entries')}</th>
                  <th className="py-3 px-4 text-right">{tx('Handlinger', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] text-sm">
                {filtered.map((s) => {
                  const winner = s.results.find((r) => r.rank === 1) || s.results[0];
                  const winnerText =
                    s.session_type === 'Product'
                      ? winner?.product_name || '—'
                      : winner?.ski_id
                      ? `#${winner.ski_id}`
                      : '—';
                  return (
                    <tr
                      key={s.id}
                      onClick={() => onSelectSession(s.id)}
                      className="hover:bg-[#F7F9FC] dark:hover:bg-[#161F30]/70 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 font-mono text-xs tabular-nums">{s.date}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#0E1726] dark:text-[#F1F5F9]">
                          {s.location}
                        </div>
                        <div className="text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
                          {s.session_type === 'Product'
                            ? `${tx('Produkt', 'Product')} · ${term(s.product_category || 'Wax')}`
                            : term(s.protocol || 'Glide')}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#475569] dark:text-[#94A3B8]">
                        {s.air_temp !== null ? `${s.air_temp}°C` : '—'} ·{' '}
                        {s.humidity !== null ? `${s.humidity}%` : '—'} ·{' '}
                        {s.track_state ? term(s.track_state) : s.snow_type && s.snow_type !== 'Unknown' ? term(s.snow_type) : '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-bold text-[#059669] dark:text-[#10B981]">
                        {winnerText}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums">
                        {s.results.length}
                      </td>
                      <td
                        className="py-3 px-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          {onShareSessionToCommunity && (
                            <button
                              type="button"
                              onClick={() => onShareSessionToCommunity(s.id)}
                              title={tx('Del testen anonymt i Åpent Glidnettverk', 'Share anonymized test to Open Glide Network')}
                              className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#059669] dark:hover:text-[#10B981] cursor-pointer"
                              aria-label={tx('Del testen anonymt', 'Share anonymized test')}
                            >
                              <Share2 size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(s.id)}
                            className="p-1.5 rounded-md text-[#94A3B8] hover:text-red-500 cursor-pointer"
                            aria-label={tx('Slett testen', 'Delete test')}
                          >
                            <Trash2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectSession(s.id)}
                            className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#0066FF] cursor-pointer"
                            aria-label={tx('Åpne testen', 'Open test')}
                          >
                            <ChevronRight size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </Card>

      {/* Delete Confirmation */}
      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmDeleteId(null)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-base font-bold">{tx('Slette testen?', 'Delete this test?')}</h3>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              {tx('Testen blir borte for godt, og rangeringen regnes ut på nytt.', 'The test is removed for good and the ranking is recalculated.')}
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
                  await onDeleteSession(id);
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

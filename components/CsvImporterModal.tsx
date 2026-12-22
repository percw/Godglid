import React, { useMemo, useState } from 'react';
import { X, Upload, FileSpreadsheet, Check, AlertCircle } from 'lucide-react';
import { Athlete, Ski, TestResult, TestSession } from '../types';
import { useI18n } from '../src/lib/i18n';

interface CsvImporterModalProps {
  athletes: Athlete[];
  myAthleteId: string;
  existingSkis: Ski[];
  onImport: (payload: { skis: Ski[]; sessions: TestSession[] }) => Promise<void> | void;
  onClose: () => void;
}

type ImportTarget = 'skis' | 'sessions';

function detectDelimiter(headerLine: string): string {
  const counts = {
    ';': (headerLine.match(/;/g) || []).length,
    ',': (headerLine.match(/,/g) || []).length,
    '\t': (headerLine.match(/\t/g) || []).length,
  };
  if (counts['\t'] >= counts[';'] && counts['\t'] >= counts[','] && counts['\t'] > 0) return '\t';
  if (counts[';'] > counts[',']) return ';';
  return ',';
}

function parseCsvLines(text: string): { headers: string[]; rows: string[][] } {
  const rawLines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (rawLines.length === 0) return { headers: [], rows: [] };

  const delim = detectDelimiter(rawLines[0]);
  const splitRow = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delim && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitRow(rawLines[0]);
  const rows = rawLines.slice(1).map(splitRow);
  return { headers, rows };
}

function autoMatchHeader(headers: string[], candidates: string[]): string {
  const lower = headers.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  for (const cand of candidates) {
    const idx = lower.findIndex((h) => h === cand || h.includes(cand));
    if (idx !== -1) return headers[idx];
  }
  return '';
}

function parseNum(val: string | undefined): number | null {
  if (!val) return null;
  const cleaned = val.replace(',', '.').replace(/[^0-9.-]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export const CsvImporterModal: React.FC<CsvImporterModalProps> = ({
  athletes,
  myAthleteId,
  existingSkis,
  onImport,
  onClose,
}) => {
  const { lang, tx } = useI18n();
  const [target, setTarget] = useState<ImportTarget>('skis');
  const [fileName, setFileName] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [defaultOwnerId, setDefaultOwnerId] = useState<string>(myAthleteId);
  const [autoCreateSkis, setAutoCreateSkis] = useState(true);
  const [importing, setImporting] = useState(false);

  // Ski mapping
  const [skiMap, setSkiMap] = useState<Record<string, string>>({});
  // Session mapping
  const [sessMap, setSessMap] = useState<Record<string, string>>({});

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();
    const parsed = parseCsvLines(text);
    setHeaders(parsed.headers);
    setRows(parsed.rows);

    setSkiMap({
      id: autoMatchHeader(parsed.headers, ['skiid', 'id', 'nr', 'number', 'par', 'pair', 'sticker']),
      nickname: autoMatchHeader(parsed.headers, ['nickname', 'name', 'navn', 'kallenavn']),
      brand: autoMatchHeader(parsed.headers, ['brand', 'merke', 'make']),
      model: autoMatchHeader(parsed.headers, ['model', 'modell']),
      technique: autoMatchHeader(parsed.headers, ['technique', 'teknikk', 'style', 'stilart']),
      construction: autoMatchHeader(parsed.headers, ['construction', 'type', 'spenn', 'camber']),
      grind: autoMatchHeader(parsed.headers, ['grind', 'slip', 'struktur', 'structure']),
      fa: autoMatchHeader(parsed.headers, ['fa', 'stiffness', 'stivhet']),
      hr: autoMatchHeader(parsed.headers, ['hr', 'halfgap', 'svikt']),
    });

    setSessMap({
      date: autoMatchHeader(parsed.headers, ['date', 'dato']),
      location: autoMatchHeader(parsed.headers, ['location', 'venue', 'sted', 'arena']),
      test_id: autoMatchHeader(parsed.headers, ['sessionid', 'testid', 'heat', 'okt']),
      ski_id: autoMatchHeader(parsed.headers, ['skiid', 'ski', 'par', 'nr', 'id']),
      rank: autoMatchHeader(parsed.headers, ['rank', 'plass', 'place', 'pos']),
      diff: autoMatchHeader(parsed.headers, ['diffcm', 'diff', 'avstand', 'cm', 'lag']),
      air_temp: autoMatchHeader(parsed.headers, ['airtemp', 'air', 'luft', 'temp']),
      snow_temp: autoMatchHeader(parsed.headers, ['snowtemp', 'snow', 'sno']),
      humidity: autoMatchHeader(parsed.headers, ['humidity', 'rh', 'fukt']),
      grind: autoMatchHeader(parsed.headers, ['grind', 'slip']),
      notes: autoMatchHeader(parsed.headers, ['notes', 'notat', 'comment']),
    });
  };

  const getCell = (row: string[], headerName: string): string => {
    if (!headerName) return '';
    const idx = headers.indexOf(headerName);
    return idx === -1 ? '' : row[idx] || '';
  };

  const previewPayload = useMemo(() => {
    if (rows.length === 0) return { skis: [] as Ski[], sessions: [] as TestSession[] };

    if (target === 'skis') {
      const importedSkis: Ski[] = [];
      const seen = new Set<string>();
      for (const r of rows) {
        const id = getCell(r, skiMap.id).replace(/^#/, '').trim();
        if (!id || seen.has(id)) continue;
        seen.add(id);

        const techRaw = getCell(r, skiMap.technique).toLowerCase();
        const technique: 'Skate' | 'Classic' =
          techRaw.includes('clas') || techRaw.includes('klas') ? 'Classic' : 'Skate';

        const constRaw = getCell(r, skiMap.construction).toLowerCase();
        let construction: Ski['construction'] = 'Universal';
        if (constRaw.includes('cold') || constRaw.includes('kald')) construction = 'Cold';
        else if (constRaw.includes('warm') || constRaw.includes('varm')) construction = 'Warm';
        else if (constRaw.includes('wet') || constRaw.includes('vat') || constRaw.includes('våt'))
          construction = 'Wet';

        importedSkis.push({
          id,
          nickname: getCell(r, skiMap.nickname) || undefined,
          owner_id: defaultOwnerId,
          brand: getCell(r, skiMap.brand) || 'Unknown',
          model: getCell(r, skiMap.model) || '',
          technique,
          construction,
          grind: getCell(r, skiMap.grind) || '',
          structure: '',
          fa: parseNum(getCell(r, skiMap.fa)) ?? undefined,
          hr: parseNum(getCell(r, skiMap.hr)) ?? undefined,
          is_active: true,
          created_at: new Date().toISOString(),
        });
      }
      return { skis: importedSkis, sessions: [] as TestSession[] };
    }

    // Sessions import: group rows by test_id or (date + location)
    const existingIds = new Set(existingSkis.map((s) => s.id));
    const discoveredSkis = new Map<string, Ski>();
    const sessionGroups = new Map<string, TestSession>();

    rows.forEach((r, idx) => {
      const skiId = getCell(r, sessMap.ski_id).replace(/^#/, '').trim();
      if (!skiId) return;
      const dateRaw = getCell(r, sessMap.date) || new Date().toISOString().split('T')[0];
      const date = /^\d{4}-\d{2}-\d{2}/.test(dateRaw)
        ? dateRaw.slice(0, 10)
        : new Date().toISOString().split('T')[0];
      const location = getCell(r, sessMap.location) || 'Imported Venue';
      const groupKey = getCell(r, sessMap.test_id) || `${date}__${location}`;
      const grind = getCell(r, sessMap.grind);

      if (!sessionGroups.has(groupKey)) {
        sessionGroups.set(groupKey, {
          id: `csv_${groupKey.replace(/[^a-zA-Z0-9_-]/g, '_')}_${Date.now().toString().slice(-4)}`,
          date,
          location,
          session_type: 'Fleet',
          test_mode: 'Hardware',
          protocol: 'Glide',
          air_temp: parseNum(getCell(r, sessMap.air_temp)),
          snow_temp: parseNum(getCell(r, sessMap.snow_temp)),
          humidity: parseNum(getCell(r, sessMap.humidity)),
          snow_type: 'Unknown',
          grain_shape: null,
          track_state: null,
          notes: getCell(r, sessMap.notes) || `Imported from ${fileName || 'CSV'}`,
          results: [],
        });
      }

      const rankVal = parseNum(getCell(r, sessMap.rank));
      const diffVal = parseNum(getCell(r, sessMap.diff)) ?? 0;

      const result: TestResult = {
        id: `csv_res_${idx}_${Date.now()}`,
        ski_id: skiId,
        rank: rankVal && rankVal > 0 ? Math.round(rankVal) : 99,
        diff_cm: Math.max(0, Math.round(diffVal)),
        grind: grind || undefined,
      };
      sessionGroups.get(groupKey)!.results.push(result);

      if (autoCreateSkis && !existingIds.has(skiId) && !discoveredSkis.has(skiId)) {
        discoveredSkis.set(skiId, {
          id: skiId,
          owner_id: defaultOwnerId,
          brand: 'Unknown',
          model: 'CSV Import',
          technique: 'Skate',
          construction: 'Universal',
          grind: grind || '',
          structure: '',
          is_active: true,
          created_at: new Date().toISOString(),
        });
      }
    });

    // Normalize ranks within each imported session
    const sessions = Array.from(sessionGroups.values()).map((s) => {
      const sorted = [...s.results].sort((a, b) =>
        a.rank !== b.rank ? a.rank - b.rank : a.diff_cm - b.diff_cm
      );
      return {
        ...s,
        results: sorted.map((r, i) => ({ ...r, rank: i + 1 })),
      };
    });

    return {
      skis: Array.from(discoveredSkis.values()),
      sessions,
    };
  }, [rows, target, skiMap, sessMap, defaultOwnerId, autoCreateSkis, existingSkis, headers, fileName]);

  const handleConfirmImport = async () => {
    setImporting(true);
    try {
      await onImport(previewPayload);
      onClose();
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 px-6 py-4 bg-white dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet size={18} className="text-[#059669] dark:text-[#10B981]" />
            <div>
              <h2 className="font-display font-extrabold text-lg">
                {lang === 'no' ? 'Bulk CSV / Excel-importør' : 'Bulk CSV / Excel Importer'}
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {lang === 'no'
                  ? 'Støtter både komma (,) og norsk Excel semikolon (;). Migrer skipark eller testøkter på sekunder.'
                  : 'Auto-detects comma (,) and European Excel semicolon (;) delimiters. Migrate fleets or tests in seconds.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-center cursor-pointer"
          >
            <X size={17} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Import Type Switch + File Upload */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F7F9FC] dark:bg-[#161F30] p-1">
              <button
                type="button"
                onClick={() => setTarget('skis')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                  target === 'skis'
                    ? 'bg-white dark:bg-[#0B0F17] text-[#0066FF] dark:text-[#00D2FF]'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                {lang === 'no' ? 'Skipark (Skis CSV)' : 'Ski Fleet CSV'}
              </button>
              <button
                type="button"
                onClick={() => setTarget('sessions')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                  target === 'sessions'
                    ? 'bg-white dark:bg-[#0B0F17] text-[#0066FF] dark:text-[#00D2FF]'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                {lang === 'no' ? 'Testøkter (Tests CSV)' : 'Test Sessions CSV'}
              </button>
            </div>

            <label className="h-10 px-4 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer">
              <Upload size={14} /> {fileName || (lang === 'no' ? 'Velg .csv / .tsv fil' : 'Choose .csv / .tsv file')}
              <input
                type="file"
                accept=".csv,.tsv,.txt,text/csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {/* Owner & Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]">
            <div>
              <label className="block text-[11px] font-mono text-[#475569] dark:text-[#94A3B8] mb-1">
                {lang === 'no' ? 'Standard utøver for importerte ski' : 'Default Owner Athlete'}
              </label>
              <select
                value={defaultOwnerId}
                onChange={(e) => setDefaultOwnerId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#0B0F17] border border-[#E2E8F0] dark:border-[#1E293B] text-xs"
              >
                {athletes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
                <option value="unassigned">{tx('Ingen utøver', 'No athlete')}</option>
              </select>
            </div>

            {target === 'sessions' && (
              <label className="flex items-center gap-2.5 text-xs font-semibold cursor-pointer self-end pb-2">
                <input
                  type="checkbox"
                  checked={autoCreateSkis}
                  onChange={(e) => setAutoCreateSkis(e.target.checked)}
                  className="w-4 h-4 accent-[#0066FF]"
                />
                <span>
                  {lang === 'no'
                    ? 'Opprett ukjente ski-IDer automatisk i skiparken'
                    : 'Auto-create missing ski IDs in Ski Park'}
                </span>
              </label>
            )}
          </div>

          {/* Column Mapper */}
          {headers.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs font-mono uppercase tracking-wider font-bold text-[#475569] dark:text-[#94A3B8]">
                {lang === 'no' ? 'Kolonnekobling' : 'Column Mapping'} ({rows.length} {tx('rader)', 'rows)')}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {(target === 'skis'
                  ? [
                      ['id', tx('Skinummer *', 'Ski number *')],
                      ['nickname', tx('Kallenavn', 'Nickname')],
                      ['brand', tx('Merke', 'Brand')],
                      ['model', tx('Modell', 'Model')],
                      ['technique', tx('Teknikk', 'Technique')],
                      ['construction', tx('Type', 'Type')],
                      ['grind', tx('Slip', 'Grind')],
                      ['fa', 'FA'],
                      ['hr', 'HR'],
                    ]
                  : [
                      ['ski_id', tx('Skinummer *', 'Ski number *')],
                      ['date', tx('Dato', 'Date')],
                      ['location', tx('Sted', 'Venue')],
                      ['test_id', tx('Test-ID', 'Test ID')],
                      ['rank', tx('Plass', 'Rank')],
                      ['diff', tx('Bak (cm)', 'Behind (cm)')],
                      ['air_temp', tx('Lufttemperatur', 'Air Temp')],
                      ['snow_temp', tx('Snøtemperatur', 'Snow Temp')],
                      ['humidity', tx('Fuktighet', 'Humidity')],
                      ['grind', tx('Slip', 'Grind')],
                      ['notes', tx('Notater', 'Notes')],
                    ]
                ).map(([field, label]) => {
                  const currentVal = target === 'skis' ? skiMap[field] || '' : sessMap[field] || '';
                  return (
                    <div key={field}>
                      <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8] mb-1">
                        {label}
                      </label>
                      <select
                        value={currentVal}
                        onChange={(e) =>
                          target === 'skis'
                            ? setSkiMap((m) => ({ ...m, [field]: e.target.value }))
                            : setSessMap((m) => ({ ...m, [field]: e.target.value }))
                        }
                        className="w-full h-8 px-2 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-mono"
                      >
                        <option value="">{tx('Hopp over', 'Skip')}</option>
                        {headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>

              {/* Preview Summary */}
              <div className="p-3.5 rounded-xl bg-[#059669]/10 border border-[#059669]/30 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 font-semibold text-[#059669] dark:text-[#10B981]">
                  {previewPayload.skis.length > 0 || previewPayload.sessions.length > 0 ? (
                    <>
                      <Check size={15} />
                      <span>
                        {lang === 'no' ? 'Klar til import:' : 'Ready to import:'}{' '}
                        {previewPayload.skis.length} {lang === 'no' ? 'skipar' : 'skis'},{' '}
                        {previewPayload.sessions.length} {lang === 'no' ? 'testøkter' : 'sessions'}
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertCircle size={15} className="text-amber-500" />
                      <span className="text-amber-600 dark:text-amber-400">
                        {lang === 'no'
                          ? 'Koble Ski ID-kolonnen for å forhåndsvise rader.'
                          : 'Map the Ski ID column to preview importable rows.'}
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  disabled={
                    importing ||
                    (previewPayload.skis.length === 0 && previewPayload.sessions.length === 0)
                  }
                  onClick={handleConfirmImport}
                  className="h-9 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-bold cursor-pointer disabled:opacity-40"
                >
                  {importing
                    ? lang === 'no'
                      ? 'Importerer...'
                      : 'Importing...'
                    : lang === 'no'
                      ? 'Importer nå'
                      : 'Import Now'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

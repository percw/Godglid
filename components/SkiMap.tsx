import React, { useMemo, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import type { Ski, TestSession } from '../types';
import { useI18n } from '../src/lib/i18n';
import { buildSkiMap, filledColumns, type MapColumn } from '../src/lib/skiMap';
import { renderSkiMapImage, shareImage } from '../src/lib/shareImage';
import { Card } from './Card';

interface SkiMapProps {
  skis: Ski[];
  sessions: TestSession[];
  onSelectSki: (id: string) => void;
}

export const SkiMap: React.FC<SkiMapProps> = ({ skis, sessions, onSelectSki }) => {
  const { lang, tx } = useI18n();
  const rows = useMemo(() => buildSkiMap(skis, sessions), [skis, sessions]);
  const columns = filledColumns(rows);
  const [failed, setFailed] = useState(false);
  if (columns.length === 0) return null;

  const titles: Record<MapColumn, string> = {
    skate: tx('Skøyting', 'Skate'),
    classic: tx('Klassisk', 'Classic'),
    structure: tx('Struktur', 'Structure'),
  };
  const nameOf = (column: MapColumn, id: string) =>
    column === 'structure' ? id : skis.find((s) => s.id === id)?.nickname || `#${id}`;

  const share = async () => {
    setFailed(false);
    try {
      await shareImage(await renderSkiMapImage(rows, skis, lang), 'godglid-skikart.png');
    } catch {
      setFailed(true);
    }
  };

  return (
    <Card
      title={tx('Skikartet ditt', 'Your ski map')}
      subtitle={tx(
        'Beste valg for hver temperatur. Spørsmålstegn betyr at det trengs flere tester.',
        'Best choice for each temperature. A question mark means more tests are needed.'
      )}
    >
      <table className="w-full table-fixed text-left text-sm">
        <thead>
          <tr className="text-xs text-[#475569] dark:text-[#94A3B8]">
            <th className="w-16 pb-2 font-semibold">{tx('Luft', 'Air')}</th>
            {columns.map((column) => (
              <th key={column} className="pb-2 font-semibold">
                {titles[column]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
          {rows.map((row) => (
            <tr key={row.temp}>
              <th scope="row" className="py-1 font-semibold tabular-nums whitespace-nowrap">
                {row.temp > 0 ? '+' : ''}
                {String(row.temp).replace('-', '−')} °C
              </th>
              {columns.map((column) => {
                const cell = row[column];
                const text = cell && `${nameOf(column, cell.id)}${cell.unsure ? ' ?' : ''}`;
                return (
                  <td key={column} className="py-1 pr-2">
                    {!cell ? (
                      <span className="text-[#64748B] dark:text-[#94A3B8]">{tx('Ikke testet', 'Not tested')}</span>
                    ) : column === 'structure' ? (
                      <span className="break-words">{text}</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectSki(cell.id)}
                        className={`max-w-full min-h-10 text-left break-words cursor-pointer ${
                          cell.unsure ? '' : 'font-bold text-[#0066FF] dark:text-[#00D2FF]'
                        }`}
                      >
                        {text}
                      </button>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <button
        type="button"
        onClick={share}
        className="mt-4 h-11 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
      >
        <ImageIcon size={16} /> {tx('Del som bilde', 'Share as image')}
      </button>
      {failed && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {tx('Klarte ikke å lage bildet. Prøv igjen.', 'Could not create the image. Try again.')}
        </p>
      )}
    </Card>
  );
};

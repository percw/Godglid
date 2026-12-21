import type { Ski, TestSession } from '../../types';
import { computeFleetAuthority, computeKickRanking } from './analyticsEngine';

export const OVERVIEW_TAB = 'GodGlid_Oversikt';

const HEADER_STYLE = {
  backgroundColor: { red: 0.04, green: 0.12, blue: 0.24 },
  textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } },
  verticalAlignment: 'MIDDLE',
};

const COLUMN_CHOICES: Record<string, string[]> = {
  technique: ['Skate', 'Classic'],
  construction: ['Cold', 'Universal', 'Warm', 'Wet', 'Unknown'],
  session_type: ['Fleet', 'Product'],
  product_category: ['Paraffin', 'Topping', 'Structure', 'Other'],
  test_mode: ['Hardware', 'Chemistry'],
  protocol: ['Glide', 'Kick'],
  grain_shape: ['New', 'Fine', 'Coarse', 'Faceted'],
  track_state: ['Hard', 'Glazed', 'Soft', 'Wet', 'Powder'],
};

/** Header colours, a warning before headers are edited, and dropdowns where the app expects fixed values. */
export function buildTabFormatRequests(sheetId: number, headers: string[]): unknown[] {
  const headerRow = { sheetId, startRowIndex: 0, endRowIndex: 1 };
  return [
    {
      repeatCell: {
        range: headerRow,
        cell: { userEnteredFormat: HEADER_STYLE },
        fields: 'userEnteredFormat(backgroundColor,textFormat,verticalAlignment)',
      },
    },
    {
      addProtectedRange: {
        protectedRange: {
          range: headerRow,
          description: 'GodGlid finner kolonnene etter plassering. Ikke flytt eller slett dem.',
          warningOnly: true,
        },
      },
    },
    {
      updateDimensionProperties: {
        range: { sheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: headers.length },
        properties: { pixelSize: 120 },
        fields: 'pixelSize',
      },
    },
    ...headers.flatMap((header, column) => {
      const choices = COLUMN_CHOICES[header];
      if (!choices) return [];
      return [
        {
          setDataValidation: {
            range: {
              sheetId,
              startRowIndex: 1,
              startColumnIndex: column,
              endColumnIndex: column + 1,
            },
            rule: {
              condition: {
                type: 'ONE_OF_LIST',
                values: choices.map((userEnteredValue) => ({ userEnteredValue })),
              },
              showCustomUi: true,
              strict: false,
            },
          },
        },
      ];
    }),
  ];
}

const OVERVIEW_HEADERS = [
  'Ski',
  'Kallenavn',
  'Teknikk',
  'Spenn',
  'Slip',
  'Glidtester',
  'Seire',
  'Seier %',
  'Topp 3',
  'Snitt bak vinner (cm)',
  'Snitt lufttemp ved topp 3',
  'Festetester',
  'Feste (snitt 1-10)',
  'Sist testet',
];
const HEADER_ROWS = 2;
const OVERVIEW_ROWS = 1000;

type OverviewCell = string | number | null;

/** One line per active pair, in the same glide order as the app's ranking. Untested pairs come last. */
export function buildOverviewRows(skis: Ski[], sessions: TestSession[]): OverviewCell[][] {
  const active = skis.filter((s) => s.is_active);
  const glide = computeFleetAuthority(active, sessions);
  const glideById = new Map(glide.map((m) => [m.id, m]));
  const kickById = new Map(computeKickRanking(active, sessions).map((m) => [m.ski.id, m]));
  const lastTested = new Map<string, string>();
  for (const session of sessions) {
    for (const { ski_id } of session.results) {
      if (ski_id && session.date > (lastTested.get(ski_id) || '')) lastTested.set(ski_id, session.date);
    }
  }
  const round = (n: number) => Math.round(n * 10) / 10;

  return [...glide.map((m) => m.ski), ...active.filter((s) => !glideById.has(s.id))].map((ski) => {
    const g = glideById.get(ski.id);
    const k = kickById.get(ski.id);
    return [
      ski.id,
      ski.nickname || '',
      ski.technique === 'Classic' ? 'Klassisk' : 'Skøyting',
      ski.construction,
      ski.grind,
      g?.totalTests ?? 0,
      g?.wins ?? 0,
      g ? g.winRate / 100 : null,
      g?.podiums ?? 0,
      g ? round(g.avgDiffCm) : null,
      g && g.idealTemp !== null ? round(g.idealTemp) : null,
      k?.tests ?? 0,
      k ? round(k.avgKick) : null,
      lastTested.get(ski.id) || '',
    ];
  });
}

const toCell = (value: OverviewCell) => {
  if (value === null || value === '') return {};
  return {
    userEnteredValue: typeof value === 'number' ? { numberValue: value } : { stringValue: value },
  };
};

/** Replaces the whole overview in one call, creating and styling the tab the first time. */
export function buildOverviewRequests(
  existingSheetId: number | undefined,
  newSheetId: number,
  skis: Ski[],
  sessions: TestSession[]
): unknown[] {
  const sheetId = existingSheetId ?? newSheetId;
  const columns = OVERVIEW_HEADERS.length;
  const rows: OverviewCell[][] = [
    ['Oppdateres automatisk av GodGlid. Endringer du gjør i denne fanen blir overskrevet.'],
    OVERVIEW_HEADERS,
    ...buildOverviewRows(skis, sessions).slice(0, OVERVIEW_ROWS - HEADER_ROWS),
  ];
  const column = (index: number) => ({
    sheetId,
    startRowIndex: HEADER_ROWS,
    startColumnIndex: index,
    endColumnIndex: index + 1,
  });

  const create = [
    {
      addSheet: {
        properties: {
          sheetId,
          title: OVERVIEW_TAB,
          index: 0,
          gridProperties: { rowCount: OVERVIEW_ROWS, columnCount: columns, frozenRowCount: HEADER_ROWS },
        },
      },
    },
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 1, endRowIndex: HEADER_ROWS },
        cell: { userEnteredFormat: { ...HEADER_STYLE, wrapStrategy: 'WRAP' } },
        fields: 'userEnteredFormat(backgroundColor,textFormat,verticalAlignment,wrapStrategy)',
      },
    },
    {
      repeatCell: {
        range: column(OVERVIEW_HEADERS.indexOf('Seier %')),
        cell: { userEnteredFormat: { numberFormat: { type: 'PERCENT', pattern: '0%' } } },
        fields: 'userEnteredFormat.numberFormat',
      },
    },
    {
      addConditionalFormatRule: {
        index: 0,
        rule: {
          ranges: [column(OVERVIEW_HEADERS.indexOf('Seier %'))],
          gradientRule: {
            minpoint: { type: 'NUMBER', value: '0', color: { red: 1, green: 1, blue: 1 } },
            maxpoint: { type: 'NUMBER', value: '1', color: { red: 0.45, green: 0.8, blue: 0.6 } },
          },
        },
      },
    },
  ];

  return [
    ...(existingSheetId === undefined ? create : []),
    {
      // Cells in the range that are not listed are emptied, so removed pairs disappear too
      updateCells: {
        range: {
          sheetId,
          startRowIndex: 0,
          endRowIndex: OVERVIEW_ROWS,
          startColumnIndex: 0,
          endColumnIndex: columns,
        },
        rows: rows.map((row) => ({ values: row.map(toCell) })),
        fields: 'userEnteredValue',
      },
    },
  ];
}

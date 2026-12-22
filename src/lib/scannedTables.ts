import type { Ski, TestResult, TestSession } from '../../types';

/** One table read from a photo of a test sheet. */
export interface ScannedTable {
  category: string;
  rows: Array<{
    rank: number;
    ski_id?: string;
    bib?: string;
    product_name?: string;
    diff_cm: number;
  }>;
}

export interface ScannedTest {
  isProduct: boolean;
  category: NonNullable<TestSession['product_category']>;
  results: TestResult[];
}

function productCategory(name: string): ScannedTest['category'] {
  const lower = name.toLowerCase();
  if (/paraffin|glider/.test(lower)) return 'Paraffin';
  if (/stru[ck]t/.test(lower)) return 'Structure';
  if (lower.includes('top')) return 'Topping';
  return 'Other';
}

/** Turns a table into test results. `tableNumber` keeps the ids apart when several are saved together. */
export function readScannedTable(table: ScannedTable, skis: Ski[], tableNumber = 0): ScannedTest {
  const isProduct = table.rows.some((r) => r.product_name && !r.ski_id);
  const results = [...table.rows]
    .sort((a, b) => a.rank - b.rank)
    .map((row, i): TestResult => ({
      id: `ocr_${Date.now()}_${tableNumber}_${i}`,
      ski_id: row.ski_id || undefined,
      bib: row.bib || undefined,
      product_name: row.product_name || undefined,
      rank: i + 1,
      diff_cm: Number.isFinite(row.diff_cm) ? row.diff_cm : 0,
      grind: skis.find((s) => s.id === row.ski_id)?.grind,
    }));
  return { isProduct, category: productCategory(table.category), results };
}

/** Pairs in the tables that are not registered yet, each listed once. */
export function unknownPairs(tables: ScannedTable[], skis: Ski[]): string[] {
  const known = new Set(skis.map((s) => s.id));
  return [...new Set(tables.flatMap((t) => t.rows.flatMap((r) => (r.ski_id && !known.has(r.ski_id) ? [r.ski_id] : []))))];
}

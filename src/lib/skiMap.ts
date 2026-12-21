import type { Ski, TestSession } from '../../types';
import { recommendGlide, recommendProduct, type Recommendation } from './recommend';

/** From mild to cold, about as far apart as skis usually change places. */
export const MAP_TEMPS = [2, -2, -6, -10, -15, -20];

/** Below this, the nearest tests are too far away in temperature to name a pair. */
const MIN_RELEVANT_TESTS = 0.5;

export interface MapCell {
  id: string;
  unsure: boolean;
}

export interface SkiMapRow {
  temp: number;
  skate: MapCell | null;
  classic: MapCell | null;
  structure: MapCell | null;
}

function toCell(rec: Recommendation | null): MapCell | null {
  if (!rec || rec.best.relevantTests < MIN_RELEVANT_TESTS) return null;
  return { id: rec.best.id, unsure: rec.certainty === 'unsure' };
}

/** The best pair and structure for each temperature, with null where nothing similar was tested. */
export function buildSkiMap(skis: Ski[], sessions: TestSession[]): SkiMapRow[] {
  return MAP_TEMPS.map((temp) => ({
    temp,
    skate: toCell(recommendGlide(skis, sessions, 'Skate', temp)),
    classic: toCell(recommendGlide(skis, sessions, 'Classic', temp)),
    structure: toCell(recommendProduct(sessions, 'Structure', temp)),
  }));
}

export type MapColumn = 'skate' | 'classic' | 'structure';

/** Only columns with at least one answer; an all-empty column says nothing. */
export const filledColumns = (rows: SkiMapRow[]): MapColumn[] =>
  (['skate', 'classic', 'structure'] as const).filter((column) => rows.some((row) => row[column]));

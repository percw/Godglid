import type { RaceBag, Ski, TestSession } from '../../types';
import { recommendGlide, recommendKickWax, recommendProduct } from './recommend';

export interface RacePlanRequest {
  venue: string;
  date: string;
  /** Local start hour, such as "10:00". */
  start: string;
  airTemp: number;
  technique: Ski['technique'];
}

const PAIRS_TO_PACK = 3;

/** A ski bag filled in from the user's own tests at the temperature expected at the start. */
export function buildRacePlan(
  skis: Ski[],
  sessions: TestSession[],
  { venue, date, start, airTemp, technique }: RacePlanRequest,
  lang: 'no' | 'en'
): RaceBag {
  const best = (rec: { best: { id: string } } | null) => rec?.best.id;
  const wax = [
    best(recommendProduct(sessions, 'Paraffin', airTemp)),
    best(recommendProduct(sessions, 'Topping', airTemp)),
    technique === 'Classic' ? best(recommendKickWax(sessions, airTemp)) : undefined,
  ].filter(Boolean);
  const structure = best(recommendProduct(sessions, 'Structure', airTemp));
  const pairs = recommendGlide(skis, sessions, technique, airTemp)?.ranking.slice(0, PAIRS_TO_PACK) ?? [];
  const temp = `${String(airTemp).replace('-', '−')} °C`;
  return {
    id: `bag_${Date.now()}`,
    name: `${venue} ${start}`,
    venue,
    race_date: date,
    notes: lang === 'no' ? `Start ${start}, ventet ${temp} i lufta` : `Start ${start}, ${temp} air expected`,
    items: pairs.map(({ id }) => ({
      ski_id: id,
      prep_stage: 'packed',
      wax_note: wax.join(' + ') || undefined,
      structure_note: structure,
    })),
    updated_at: new Date().toISOString(),
  };
}

/** The plan as plain text, for a message to the team. */
export function racePlanText(bag: RaceBag, skis: Ski[], lang: 'no' | 'en'): string {
  const lines = bag.items.map((item, i) => {
    const name = skis.find((s) => s.id === item.ski_id)?.nickname;
    const details = [item.wax_note, item.structure_note].filter(Boolean).join(', ');
    return `${i + 1}. ${name ? `${name} (#${item.ski_id})` : `#${item.ski_id}`}${details ? `: ${details}` : ''}`;
  });
  const heading = `${bag.name}, ${new Date(`${bag.race_date}T12:00:00`).toLocaleDateString(lang === 'no' ? 'nb-NO' : 'en-GB')}`;
  return [heading, bag.notes, ...lines].filter(Boolean).join('\n');
}

import type { Ski } from '../../types';

const known = (value?: string) => (value && !['Unknown', 'None', 'X'].includes(value) ? value : '');

/** Brand, model, grind and type on one line. What the user has not filled in is left out. */
export function describeSki(ski: Ski, term: (value: string) => string): string {
  return [[known(ski.brand), known(ski.model)].filter(Boolean).join(' '), known(ski.grind), term(known(ski.construction))]
    .filter(Boolean)
    .join(' · ');
}

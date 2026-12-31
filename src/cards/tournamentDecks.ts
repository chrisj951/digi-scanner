import type { Card, CardDetails } from './types.ts';

const FILTERS = 'format=all&event_type=regionals&event_type=store_championship&placement_max=16';

/**
 * The page on DigiLab with the decks that use a card, in any of its arts, and finished in the top 16
 * of a regional or store championship.
 */
export function tournamentDecksUrl({ number }: Card): string {
  return `https://digimon.digilab.cards/decklists?card=${encodeURIComponent(number)}&${FILTERS}`;
}

/**
 * The search on DigiLab for meta decks that are named after a Digimon. Null for cards below level 6,
 * as decks are rarely named after those.
 */
export function metaDecksUrl({ name }: Card, details: CardDetails | undefined): string | null {
  if (details?.level !== 6 && details?.level !== 7) return null;
  // Decks leave out what follows, such as "(X Antibody)" or ": Fighter Mode".
  const [digimon] = name.split(/[ :]/);
  return `https://digimon.digilab.cards/meta?search=${encodeURIComponent(digimon)}&format=all`;
}

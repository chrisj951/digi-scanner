import type { Card } from './types.ts';

const FILTERS = 'format=all&event_type=regionals&event_type=store_championship&placement_max=16';

/**
 * The page on DigiLab with the decks that use a card, in any of its arts, and finished in the top 16
 * of a regional or store championship.
 */
export function tournamentDecksUrl({ number }: Card): string {
  return `https://digimon.digilab.cards/decklists?card=${encodeURIComponent(number)}&${FILTERS}`;
}

import { aegisSource } from './aegisSource.ts';
import { digimonCardIoSource } from './digimonCardIoSource.ts';
import type { CardSource, ListedCard } from './types.ts';

/**
 * Where the app gets its card list: all cards of digimoncard.io, and those that only Aegis has,
 * which were revealed in the last days. Works without the latter if Aegis can't be reached.
 */
export const cardSource: CardSource = {
  async fetchCards(): Promise<ListedCard[]> {
    const [cards, previews] = await Promise.all([
      digimonCardIoSource.fetchCards(),
      aegisSource.fetchCards().catch((error: unknown) => {
        console.warn('Could not load the newest cards', error);
        return [];
      }),
    ]);
    const known = new Set(cards.map(({ number }) => number));
    return [...cards, ...previews.filter(({ number }) => !known.has(number))];
  },
};

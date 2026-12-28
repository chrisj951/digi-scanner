import { toCardDetails, type ApiCardDetails } from './digimonCardIoDetails.ts';
import type { CardSource, ListedCard } from './types.ts';

/** A search without search terms, which returns all cards with their details. */
const ALL_CARDS_URL =
  'https://digimoncard.io/api-public/search?sort=name&series=Digimon%20Card%20Game&sortdirection=asc';

type ApiCard = ApiCardDetails & { name: string; id: string };

export const digimonCardIoSource: CardSource = {
  async fetchCards(): Promise<ListedCard[]> {
    const response = await fetch(ALL_CARDS_URL);
    if (!response.ok) throw new Error(`Card list request failed (${response.status})`);

    const apiCards: ApiCard[] = await response.json();
    if (!Array.isArray(apiCards) || apiCards.length === 0) {
      throw new Error('Card list response was empty or malformed');
    }
    return apiCards.map((card) => ({
      name: card.name,
      number: card.id,
      details: toCardDetails(card),
    }));
  },
};

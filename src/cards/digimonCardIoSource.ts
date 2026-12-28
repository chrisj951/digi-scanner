import type { Card, CardSource } from './types.ts';

const ALL_CARDS_URL =
  'https://digimoncard.io/api-public/getAllCards?sort=name&series=Digimon%20Card%20Game&sortdirection=asc';

type ApiCard = { name: string; cardnumber: string };

export const digimonCardIoSource: CardSource = {
  async fetchCards(): Promise<Card[]> {
    const response = await fetch(ALL_CARDS_URL);
    if (!response.ok) throw new Error(`Card list request failed (${response.status})`);

    const apiCards: ApiCard[] = await response.json();
    if (!Array.isArray(apiCards) || apiCards.length === 0) {
      throw new Error('Card list response was empty or malformed');
    }
    return apiCards.map(({ name, cardnumber }) => ({ name, number: cardnumber }));
  },
};

import type { PriceSource, Prices } from './types.ts';

const URL = 'https://raw.githubusercontent.com/istevenful/binderloom-data/main/digimon.json';
const PHOTO_ID = /^[A-Z]+\d*-\d+(_P\d+)?$/;

/**
 * TCGplayer's market prices from the data of the BinderLoom app on GitHub, updated daily. It names
 * arts like the official card list. A card has the price of its cheapest finish.
 */
export const binderloomPrices: PriceSource = {
  name: 'binderloom',
  async fetchPrices(): Promise<Prices> {
    const response = await fetch(URL);
    if (!response.ok) throw new Error(`The server answered with ${response.status}`);
    const { day, usd } = await response.json();
    // Leaves out sealed products, and those that it could not match to an art.
    const prices = Object.entries(usd ?? {}).filter(
      (entry): entry is [string, number] => PHOTO_ID.test(entry[0]) && typeof entry[1] === 'number',
    );
    if (!/^\d{4}-\d\d-\d\d$/.test(day) || prices.length === 0) {
      throw new Error('The prices have an unknown format');
    }
    return { day, usd: Object.fromEntries(prices) };
  },
};

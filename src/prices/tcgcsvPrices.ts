import bundledProducts from '../cards/tcgplayerProducts.json' with { type: 'json' };
import { isWindowsApp } from '../platform/isWindowsApp.ts';
import { isProductList, type ProductList } from './cardProducts.ts';
import { priceArts } from './priceArts.ts';
import type { PriceSource, Prices } from './types.ts';

const TCGCSV = 'https://tcgcsv.com';
/** TCGplayer's number for Digimon, so that no other games are downloaded. */
const DIGIMON = `${TCGCSV}/tcgplayer/63`;
/**
 * A weekly GitHub Action keeps this file up to date. Installed apps read it, so its place and
 * format have to stay. See `docs/tcgplayer-arts.md`.
 */
const PRODUCTS =
  'https://raw.githubusercontent.com/chrisj951/digi-scanner/main/src/cards/tcgplayerProducts.json';
const TIMEOUT_MS = 30_000;
const ATTEMPTS = 3;
const PAUSE_MS = 2000;
/** A new set can be without prices. If more are refused, the server doesn't want us. */
const MAX_REFUSED_SETS = 3;

/**
 * TCGCSV refuses Android's default name. Pages can't choose theirs, and the one of the Windows app
 * is fine.
 */
const OPTIONS = isWindowsApp ? {} : { headers: { 'User-Agent': 'card-prices/1.0' } };

type ProductPrice = { productId: number; marketPrice: number | null };

/**
 * TCGplayer's market prices from TCGCSV, a daily copy of its data, with one small file per set. A
 * card has the price of its cheapest finish. It fails if a file can't be loaded, as a collection
 * would seem to lose its value otherwise.
 */
export const tcgcsvPrices: PriceSource = {
  name: 'tcgcsv',
  async fetchPrices(): Promise<Prices> {
    const updated = await load(`${TCGCSV}/last-updated.txt`, (response) => response.text());
    const day = updated?.match(/^\d{4}-\d\d-\d\d/)?.[0];
    const sets = await loadResults<{ groupId: number }>('groups');
    if (!day || !sets) throw new Error('The prices have an unknown format');

    const productPrices = new Map<string, number>();
    let refusedCount = 0;
    // One after the other, so that the app stays quick and the server isn't flooded.
    for (const { groupId } of sets) {
      const prices = await loadResults<ProductPrice>(`${groupId}/prices`);
      if (!prices && ++refusedCount > MAX_REFUSED_SETS) {
        throw new Error('The server refused the prices of several sets');
      }
      for (const { productId, marketPrice } of prices ?? []) {
        if (marketPrice === null) continue;
        const id = String(productId);
        productPrices.set(id, Math.min(marketPrice, productPrices.get(id) ?? Infinity));
      }
    }
    if (productPrices.size === 0) throw new Error('There are no prices');
    return { day, ...priceArts(await loadProducts(), productPrices) };
  },
};

/** Those that came with the app, and newer ones if there is a connection to GitHub. */
async function loadProducts(): Promise<ProductList> {
  const bundled = bundledProducts as unknown as ProductList;
  try {
    const newer = await load(PRODUCTS, (response) => response.json());
    if (isProductList(newer)) return { ...bundled, ...newer };
  } catch (error) {
    console.warn('Could not update the products on TCGplayer', error);
  }
  return bundled;
}

/** Null if the server has no such file. */
async function loadResults<T>(path: string): Promise<T[] | null> {
  return load(`${DIGIMON}/${path}`, async (response) => {
    const { results } = await response.json();
    if (!Array.isArray(results)) throw new Error('The prices have an unknown format');
    return results;
  });
}

/** Tries again after a problem, as one of many requests easily fails on a phone. */
async function load<T>(
  url: string,
  read: (response: Response) => Promise<T>,
  attempts = ATTEMPTS,
): Promise<T | null> {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...OPTIONS, signal: timeout.signal });
    // The server answers with 403 if there is no such file.
    if (response.status === 403 || response.status === 404) return null;
    if (!response.ok) throw new Error(`The server answered with ${response.status}`);
    return await read(response);
  } catch (error) {
    if (attempts === 1) throw error;
  } finally {
    clearTimeout(timer);
  }
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  return load(url, read, attempts - 1);
}

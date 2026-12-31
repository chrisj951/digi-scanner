import { documentFile } from '../platform/documentFile.ts';
import { PRICE_SOURCE } from './priceSource.ts';
import type { Prices } from './types.ts';

const MAX_AGE_MS = 24 * 60 * 60 * 1000;

type SavedPrices = { source: string; savedAt: number; prices: Prices };

const savedFile = () => documentFile('prices.json');

let current: SavedPrices | null = null;
let reading: Promise<void> | undefined;
let downloading: Promise<void> | undefined;

/**
 * The newest prices on this device, or null if there are none. Outdated ones are used right away,
 * while new ones are downloaded in the background for the next time.
 */
export async function loadPrices(): Promise<Prices | null> {
  await (reading ??= readSavedPrices());
  if (!current) await download();
  else if (Date.now() - current.savedAt >= MAX_AGE_MS) void download();
  return current?.prices ?? null;
}

async function readSavedPrices(): Promise<void> {
  try {
    const saved: SavedPrices = JSON.parse(await savedFile().text());
    if (saved.source === PRICE_SOURCE.name) current = saved;
  } catch {
    // Nothing is saved yet, or it can't be read. The download replaces it.
  }
}

function download(): Promise<void> {
  downloading ??= downloadAndSave()
    .catch((error) => console.warn('Could not update the prices', error))
    .finally(() => {
      downloading = undefined;
    });
  return downloading;
}

async function downloadAndSave(): Promise<void> {
  const prices = await PRICE_SOURCE.fetchPrices();
  current = { source: PRICE_SOURCE.name, savedAt: Date.now(), prices };
  await savedFile().write(JSON.stringify(current));
}

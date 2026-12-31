import { documentFile } from '../platform/documentFile.ts';
import { PRICE_SOURCE } from './priceSource.ts';
import type { Prices } from './types.ts';

const MAX_AGE_MS = 24 * 60 * 60 * 1000;
/** How long to wait after a failed download, so that opening screens doesn't repeat it each time. */
const RETRY_AFTER_MS = 10 * 60 * 1000;

type SavedPrices = { source: string; savedAt: number; prices: Prices };

const savedFile = () => documentFile('prices.json');

/** The newest prices on this device. */
let newest: SavedPrices | null = null;
/** Those that screens show, which can be older. */
let shown: Prices | null = null;
let failedAt = -Infinity;
let reading: Promise<void> | undefined;
let updating: Promise<void> | undefined;
const listeners = new Set<() => void>();

/** The prices to show, or null if there are none yet. */
export function getPrices(): Prices | null {
  return shown;
}

/**
 * Calls the listener when the first prices arrive, and returns how to stop that. While anyone
 * listens, newer prices wait: otherwise values would change and lists move under the user's
 * finger, and screens that are open on top of each other would not agree.
 */
export function subscribeToPrices(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) showNewest();
  };
}

/**
 * Downloads new prices in the background if those on this device are a day old. It can be called at
 * any time and as often as needed, as there is only one download at once.
 */
export function updatePrices(): Promise<void> {
  updating ??= update()
    .catch((error) => {
      failedAt = Date.now();
      console.warn('Could not update the prices', error);
    })
    .finally(() => {
      updating = undefined;
    });
  return updating;
}

async function update(): Promise<void> {
  await (reading ??= readSavedPrices());
  const isRecent = newest?.source === PRICE_SOURCE.name && isWithin(MAX_AGE_MS, newest.savedAt);
  if (isRecent || isWithin(RETRY_AFTER_MS, failedAt)) return;
  // Only complete prices get here, so the old ones stay in use until then.
  const prices = await PRICE_SOURCE.fetchPrices();
  setNewest({ source: PRICE_SOURCE.name, savedAt: Date.now(), prices });
  await savedFile().write(JSON.stringify(newest));
}

/** A time in the future doesn't count, as the clock was wrong then. */
function isWithin(duration: number, time: number): boolean {
  const age = Date.now() - time;
  return age >= 0 && age < duration;
}

async function readSavedPrices(): Promise<void> {
  try {
    const saved: SavedPrices = JSON.parse(await savedFile().text());
    // Those of another source are still good until there are new ones.
    if (saved.prices.day && saved.prices.usd) setNewest(saved);
  } catch {
    // Nothing is saved yet, or it can't be read. The download replaces it.
  }
}

function setNewest(saved: SavedPrices) {
  newest = saved;
  if (shown && listeners.size > 0) return;
  showNewest();
  listeners.forEach((listener) => listener());
}

function showNewest() {
  shown = newest?.prices ?? null;
}

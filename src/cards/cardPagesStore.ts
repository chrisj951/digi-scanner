import { documentFile } from '../platform/documentFile.ts';
import { onCardsRefreshed } from './cardStore.ts';
import { addCardPages, isCardPages } from './tcgplayer.ts';

/**
 * A weekly GitHub Action keeps this file up to date. Installed apps read it, so its place and
 * format have to stay. See `docs/tcgplayer-arts.md`.
 */
const URL =
  'https://raw.githubusercontent.com/chrisj951/digi-scanner/main/src/cards/tcgplayerCardPages.json';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

const savedFile = () => documentFile('tcgplayer-card-pages.json');

let loading: Promise<void> | undefined;
let downloading: Promise<void> | undefined;

/**
 * Adds the sets of each card that were downloaded before to those that came with the app. If they
 * are outdated, new ones are downloaded in the background. Only the first call does something.
 */
export function loadCardPages(): Promise<void> {
  loading ??= readSavedPages().then((savedAt) => {
    if (Date.now() - savedAt >= MAX_AGE_MS) void downloadCardPages();
  });
  return loading;
}

// The saved ones are read first, so that they can't replace newer ones.
onCardsRefreshed(() => void loadCardPages().then(downloadCardPages));

/** Returns when they were saved, or 0 if there are none that can be used. */
async function readSavedPages(): Promise<number> {
  try {
    const { savedAt, pages } = JSON.parse(await savedFile().text());
    if (!isCardPages(pages)) return 0;
    addCardPages(pages);
    return savedAt;
  } catch {
    return 0; // Nothing is saved yet, or it can't be read. The download replaces it.
  }
}

function downloadCardPages(): Promise<void> {
  downloading ??= downloadAndSave()
    .catch((error) => console.warn('Could not update the sets on TCGplayer', error))
    .finally(() => {
      downloading = undefined;
    });
  return downloading;
}

async function downloadAndSave(): Promise<void> {
  const response = await fetch(URL);
  if (!response.ok) throw new Error(`The server answered with ${response.status}`);
  const pages: unknown = await response.json();
  if (!isCardPages(pages)) throw new Error('They have an unknown format');
  addCardPages(pages);
  await savedFile().write(JSON.stringify({ savedAt: Date.now(), pages }));
}

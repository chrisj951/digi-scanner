import { onCardsRefreshed } from '../cards/cardStore.ts';
import { documentFile } from '../platform/documentFile.ts';
import { addKnownArts, isKnownArts, type KnownArts } from './recognizeArt.ts';

/**
 * A weekly GitHub Action keeps this file up to date. Installed apps read it, so its place and
 * format have to stay. See `docs/alternate-arts.md`.
 */
const URL =
  'https://raw.githubusercontent.com/chrisj951/digi-scanner/main/src/scanner/knownArts.json';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const savedFile = () => documentFile('known-arts.json');

let loading: Promise<void> | undefined;
let downloading: Promise<void> | undefined;

/**
 * Adds the arts that were downloaded before to those that came with the app. If they are outdated,
 * new ones are downloaded in the background. Only the first call does something.
 */
export function loadKnownArts(): Promise<void> {
  loading ??= readSavedArts().then((savedAt) => {
    if (Date.now() - savedAt >= MAX_AGE_MS) void downloadKnownArts();
  });
  return loading;
}

// The saved arts are read first, so that they can't replace newer ones.
onCardsRefreshed(() => void loadKnownArts().then(downloadKnownArts));

/** Returns when the arts were saved, or 0 if there are none that can be used. */
async function readSavedArts(): Promise<number> {
  try {
    const { savedAt, arts } = JSON.parse(await savedFile().text());
    if (!isKnownArts(arts)) return 0;
    addKnownArts(arts);
    return savedAt;
  } catch {
    return 0; // Nothing is saved yet, or it can't be read. The download replaces it.
  }
}

function downloadKnownArts(): Promise<void> {
  downloading ??= downloadAndSave()
    .catch((error) => console.warn('Could not update the known arts', error))
    .finally(() => {
      downloading = undefined;
    });
  return downloading;
}

async function downloadAndSave(): Promise<void> {
  const response = await fetch(URL);
  if (!response.ok) throw new Error(`The server answered with ${response.status}`);
  const arts: KnownArts = await response.json();
  if (!isKnownArts(arts)) throw new Error('They have an unknown format');
  addKnownArts(arts);
  await savedFile().write(JSON.stringify({ savedAt: Date.now(), arts }));
}

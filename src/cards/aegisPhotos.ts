import { documentFile } from '../platform/documentFile.ts';
import { artPhotoId } from './cardPhoto.ts';
import type { PhotoSource } from './photoSources.ts';

const REPOSITORY = 'vinicius3333/aegis-digimon-tcg';
export const AEGIS_FILES_URL = `https://raw.githubusercontent.com/${REPOSITORY}/HEAD`;
const FOLDER = 'data/card-images';
const LIST_URL = `https://api.github.com/repos/${REPOSITORY}/git/trees/HEAD:${encodeURIComponent(FOLDER)}?recursive=1`;
/** Leaves out the Japanese images, which end in "-J". */
const FILE = /^(clean\/)?([A-Z0-9]+-\d+(?:_P\d+)?)\.(?:webp|jpeg)$/;
/** These scans show another version of the card than the official card list. */
const OTHER_VERSIONS = ['P-194', 'P-195'];
/** New cards are revealed daily. GitHub allows 60 of these requests an hour. */
const LIST_AGE_MS = 60 * 60_000;
const RETRY_DELAY_MS = 5 * 60_000;
/** Other images wait for the list, so this can't take long. */
const LIST_TIMEOUT_MS = 5_000;

type Folder = 'scans' | 'previews';
/** The file of each image, by its ID. */
type Files = Map<string, string>;
let files: Record<Folder, Files> | undefined;
let reading: Promise<void> | undefined;
let download: Promise<void> | undefined;
let listAgainAt = 0;

/** The last list, so that images in the cache are found right away, also without a connection. */
const savedList = () => documentFile('aegis-photos.json');

/*
 * Images from the GitHub repository of the Aegis simulator, in two sources that share one list. That
 * list is needed first, so that no requests are spent on images that don't exist.
 */

/** Scans of released cards without the "SAMPLE" that official images have since about BT22. */
export const aegisScans = createSource('scans');

/**
 * Has newly revealed cards within a day. Most images have "SAMPLE" on them. A few are Japanese or
 * have a white margin, so they are only better than nothing.
 */
export const aegisPreviews = createSource('previews');

function createSource(folder: Folder): PhotoSource {
  return {
    prepare,
    urlOf(photoId) {
      const file = files?.[folder].get(photoId);
      return file ? `${AEGIS_FILES_URL}/${FOLDER}/${file}` : null;
    },
    async findArts(number) {
      await prepare();
      const known = files![folder];
      const arts = [...known.keys()]
        .filter((photoId) => photoId.startsWith(`${number}_P`))
        .map((photoId) => Number(photoId.slice(number.length + 2)))
        .sort((a, b) => a - b);
      return known.has(artPhotoId(number, 0)) ? [0, ...arts] : arts;
    },
  };
}

/** Only waits for GitHub if there is no list at all yet. A newer one is used once it is there. */
async function prepare(): Promise<void> {
  if (Date.now() >= listAgainAt) {
    listAgainAt = Date.now() + LIST_AGE_MS;
    download = listFiles();
    download.catch(() => {
      listAgainAt = Date.now() + RETRY_DELAY_MS;
    });
  }
  await (reading ??= readSavedList());
  if (!files) await download;
}

async function listFiles(): Promise<void> {
  const paths = (await fetchTree()).map(({ path }) => path).filter((path) => FILE.test(path));
  files = sortFiles(paths);
  try {
    await savedList().write(JSON.stringify(paths));
  } catch (error) {
    console.warn('Could not save the list of images for offline use', error);
  }
}

function sortFiles(paths: string[]): Record<Folder, Files> {
  const sorted: Record<Folder, Files> = { scans: new Map(), previews: new Map() };
  for (const path of paths) {
    const [, isScan, photoId] = FILE.exec(path)!;
    if (!isScan) sorted.previews.set(photoId, path);
    else if (!OTHER_VERSIONS.includes(photoId)) sorted.scans.set(photoId, path);
  }
  return sorted;
}

async function fetchTree(): Promise<{ path: string }[]> {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), LIST_TIMEOUT_MS);
  try {
    const response = await fetch(LIST_URL, { signal: timeout.signal });
    if (!response.ok) throw new Error(`Could not list the images: ${response.status}`);
    return (await response.json()).tree;
  } finally {
    clearTimeout(timer);
  }
}

async function readSavedList(): Promise<void> {
  try {
    const saved = sortFiles(JSON.parse(await savedList().text()));
    files ??= saved; // A download that finished first is newer.
  } catch {
    // Nothing is saved yet, or it can't be read. The download replaces it.
  }
}

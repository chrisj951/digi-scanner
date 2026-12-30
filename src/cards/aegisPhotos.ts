import { artPhotoId } from './cardPhoto.ts';
import type { PhotoSource } from './photoSources.ts';

const REPOSITORY = 'vinicius3333/aegis-digimon-tcg';
export const AEGIS_FILES_URL = `https://raw.githubusercontent.com/${REPOSITORY}/HEAD`;
const FOLDER = 'data/card-images';
const LIST_URL = `https://api.github.com/repos/${REPOSITORY}/git/trees/HEAD:${encodeURIComponent(FOLDER)}?recursive=1`;
/** Leaves out the Japanese images, which end in "-J". Those in "clean" have no "SAMPLE" on them. */
const FILE = /^(?:clean\/)?([A-Z0-9]+-\d+(?:_P\d+)?)\.(?:webp|jpeg)$/;
/** New cards are revealed daily. GitHub allows 60 of these requests an hour. */
const LIST_AGE_MS = 60 * 60_000;
const RETRY_DELAY_MS = 5 * 60_000;

/** The file of each image, by its ID. */
let files = new Map<string, string>();
let listing: Promise<void> | undefined;
let listAgainAt = 0;

/**
 * Previews of cards that are not released yet, from the GitHub repository of the Aegis simulator.
 * It gets them within a day after Bandai reveals a card. Most have "SAMPLE" on them.
 */
export const aegisPhotos = {
  /** Gets the list of images, so that no requests are spent on images that don't exist. */
  prepare() {
    if (!listing || Date.now() >= listAgainAt) {
      listAgainAt = Date.now() + LIST_AGE_MS;
      listing = listFiles().catch((error: unknown) => {
        listAgainAt = Date.now() + RETRY_DELAY_MS;
        throw error;
      });
    }
    return listing;
  },

  urlOf(photoId: string) {
    const file = files.get(photoId);
    return file ? `${AEGIS_FILES_URL}/${FOLDER}/${file}` : null;
  },

  async findArts(number: string) {
    await aegisPhotos.prepare();
    const arts = [...files.keys()]
      .filter((photoId) => photoId.startsWith(`${number}_P`))
      .map((photoId) => Number(photoId.slice(number.length + 2)))
      .sort((a, b) => a - b);
    return files.has(artPhotoId(number, 0)) ? [0, ...arts] : arts;
  },
} satisfies PhotoSource;

async function listFiles(): Promise<void> {
  const response = await fetch(LIST_URL);
  if (!response.ok) throw new Error(`Could not list the previews: ${response.status}`);
  const { tree }: { tree: { path: string }[] } = await response.json();
  const found = new Map<string, string>();
  for (const { path } of tree) {
    const photoId = FILE.exec(path)?.[1];
    if (photoId && (path.startsWith('clean/') || !found.has(photoId))) found.set(photoId, path);
  }
  files = found;
}

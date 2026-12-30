import { aegisPhotos } from './aegisPhotos.ts';
import { officialPhotos } from './officialPhotos.ts';

/**
 * Anywhere images of cards can come from. IDs of images are those of the official card list, such
 * as "BT17-102_P1" (see `photoIdOf`), so a source that names or counts arts differently has to
 * translate them.
 */
export interface PhotoSource {
  /** Has to be done before the source knows its images. Fails if its server can't be reached. */
  prepare?(): Promise<void>;
  /** Where the image would be, or null if the source is known not to have it. */
  urlOf(photoId: string): string | null;
  /** All arts of a card that the source has, where 0 is the normal one. Fails if it can't tell. */
  findArts(number: string): Promise<number[]>;
}

/**
 * The first one that has an image is used. The Windows app can only reach servers that are in
 * `desktop/cardServers.json`.
 */
export const PHOTO_SOURCES: PhotoSource[] = [officialPhotos, aegisPhotos];

/** All places to look for an image, best one first. Leaves out sources that are not prepared. */
export function cardPhotoUrls(photoId: string): string[] {
  return PHOTO_SOURCES.map((source) => source.urlOf(photoId)).filter((url) => url !== null);
}

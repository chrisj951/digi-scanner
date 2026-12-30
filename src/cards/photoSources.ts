/** Anywhere images of cards can come from. */
export interface PhotoSource {
  /**
   * Where the image with this ID would be, such as "BT17-102_P1" (see `photoIdOf`). The IDs are
   * those of the official card list, so a source that counts or names arts differently has to
   * translate them. Returns null if the source is known not to have the image. Otherwise the
   * server has to answer with an error if it has none, also to `HEAD` requests, as that is how
   * other arts are found.
   */
  urlOf(photoId: string): string | null;
}

/**
 * Bandai's official card list. It gets the images of a set on the day of its release.
 * digimoncard.io has them sooner, but its API rules forbid loading images from its server.
 */
const officialCardList: PhotoSource = {
  urlOf: (photoId) =>
    `https://world.digimoncard.com/images/cardlist/card/${encodeURIComponent(photoId)}.png`,
};

/**
 * The first one that has an image is used. The Windows app can only reach servers that are in
 * `desktop/cardServers.json`.
 */
export const PHOTO_SOURCES: PhotoSource[] = [officialCardList];

/** All places to look for an image, best one first. */
export function cardPhotoUrls(photoId: string): string[] {
  return PHOTO_SOURCES.map((source) => source.urlOf(photoId)).filter((url) => url !== null);
}

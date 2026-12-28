/** Width divided by height of the pictures. */
export const CARD_PHOTO_ASPECT_RATIO = 430 / 600;

/**
 * Where to load a picture of a card from: Bandai's official card list. The
 * newest and some special cards have none there. digimoncard.io has pictures
 * too, but only lets browsers load them.
 */
export function cardPhotoUrl(cardNumber: string): string {
  return `https://world.digimoncard.com/images/cardlist/card/${encodeURIComponent(cardNumber)}.png`;
}

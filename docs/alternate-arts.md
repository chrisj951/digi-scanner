# Adding new alternate arts without stars

Bandai occasionally releases alternate arts without stars on the card. The scanner recognizes these by comparing the art with the ones in `src/scanner/knownArts.json`. Until a new one is in there, it is scanned as another art of that card, usually the normal one, and has to be picked by hand in the card's details.

A script writes that file. Never edit it by hand, and there is no list of cards to maintain: the script finds the cards that need it.

## When to do this

After a new set or promo was released, once its images are in the [official card list](https://world.digimoncard.com/cards/). The script only knows arts that are there.

## Steps

1. Delete the saved list of cards, or the script won't look for new ones. Keep the `images` folder next to it, so that only new images are downloaded.

   ```sh
   rm -f node_modules/.cache/digimon-cards/ids.json
   ```

2. Update the arts. This takes some minutes. If the images are not there yet, such as after deleting `node_modules`, it downloads about 700 MB first.

   ```sh
   npm run make:arts
   ```

3. Check what changed. The file has one line per card, so this lists the cards that are new or different:

   ```sh
   git diff src/scanner/knownArts.json | grep -oE '^[+-]"[A-Z0-9-]+"'
   ```

   Mostly there should be new cards (`+`), and cards that got another art (`-` and `+`). If many cards disappeared, don't commit it: the website may have changed.

4. Run the checks:

   ```sh
   npm run typecheck
   npm run lint
   npm run test:coverage
   ```

5. Reload the dev build and scan one of the new cards, if you have it. The release app has to be built again, as the file is part of the app.

6. Commit `src/scanner/knownArts.json`. The downloaded images are not part of the repository.

## If a new art is missing

Look for the card number in `knownArts.json`. Each group in its line has the `arts` that look the same, where 0 is the normal one and 1 is the image that ends in `_P1`.

- **The script named it with "its number was not found".** It places the art by the card number, and couldn't find that in the image. The art is left out, and has to be picked by hand. In December 2026 these were BT2-082_P2, EX6-027_P2, EX6-028_P2, EX1-063_P2 and ST15-02_P1. If a new set has many, its numbers may look different or be somewhere else: see `scripts/locateCardNumber.mjs`.
- **The card is not in the file.** Either the stars are enough to tell its arts apart, its arts look the same, or the official card list doesn't have the new image yet.
- **It shares a group with another art.** They only differ in their border, background or logo, so the scanner uses the first one. `MIN_SAME_ART` in `scripts/make-known-arts.mjs` decides this for all cards, so changing it affects many others.
- **It is in the file, but the scanner doesn't recognize it.** It keeps the art it had if it is not certain. Foil, glare and fingers over the art make it harder, so try again with other light. The limits are in `src/scanner/recognizeArt.ts`. Lowering them risks wrong arts.

How the recognition works is in the [README](../README.md#alternate-arts).

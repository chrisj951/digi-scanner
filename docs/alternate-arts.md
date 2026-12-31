# New alternate arts without stars

Bandai occasionally releases alternate arts without stars on the card. The scanner recognizes these by comparing the art with the ones in `src/scanner/knownArts.json`. Until a new one is in there, it is scanned as another art of that card, usually the normal one, and has to be picked by hand in the card's details.

**This updates itself, without a new version of the app:**

1. Every Monday, the GitHub Action [Update known arts](https://github.com/chrisj951/digi-scanner/actions/workflows/update-known-arts.yml) looks for new images in the [official card list](https://world.digimoncard.com/cards/), which has them from release day. It updates the file, runs the scanner's tests and pushes the result to `main`.
2. The app downloads the file from `main` when the camera is opened and its copy is a week old, or with **Refresh card list** in the settings. Without a connection, it uses the last one it downloaded, or the one it came with (`knownArtsStore.ts`).

There is no list of cards to maintain: the script finds the cards that need it. Don't edit `knownArts.json` or `scripts/knownImages.json` by hand.

## Updating right away

Open the Action on GitHub and choose **Run workflow**, or run `gh workflow run update-known-arts.yml`. Once it is done, use **Refresh card list** in the app's settings. GitHub can take five minutes to serve the new file.

To do it on the computer instead, which takes about 10 minutes:

1. Run `npm run make:arts`. It only looks at cards with new images, and names them.
2. Check `git diff --stat`, and run `npm run test:coverage`.
3. Commit `src/scanner/knownArts.json` and `scripts/knownImages.json` together, and push to `main`. Apps use it from then on.

`npm run make:arts -- --all` looks at all cards again. Only do this after changing how arts are found or compared, or if an official image was replaced. It downloads about 700 MB, which are kept in `node_modules/.cache/digimon-cards`.

## If the Action fails

GitHub sends an email. It also turns off scheduled Actions if nothing happened in the repository for 60 days; the Action's page has a button to turn it on again. Nothing is pushed if anything fails, so apps keep working with the arts they have. If the official card list has no cards, the website has probably changed: see `findImages` in `scripts/make-known-arts.mjs`.

## If a new art is missing

Look for the card number in `knownArts.json`. Each group in its line has the `arts` that look the same, where 0 is the normal one and 1 is the image that ends in `_P1`.

- **The script named it with "its number was not found".** It places the art by the card number, and couldn't find that in the image. The art is left out, and has to be picked by hand. In December 2026 these were BT2-082_P2, EX6-027_P2, EX6-028_P2, EX1-063_P2 and ST15-02_P1. If a new set has many, its numbers may look different or be somewhere else: see `scripts/locateCardNumber.mjs`.
- **The card is not in the file.** Either the stars are enough to tell its arts apart, its arts look the same, or the official card list doesn't have the new image yet.
- **It shares a group with another art.** They only differ in their border, background or logo, so the scanner uses the first one. `MIN_SAME_ART` in `scripts/make-known-arts.mjs` decides this for all cards, so changing it affects many others.
- **It is in the file, but the scanner doesn't recognize it.** It keeps the art it had if it is not certain. Foil, glare and fingers over the art make it harder, so try again with other light. The limits are in `src/scanner/recognizeArt.ts`. Lowering them risks wrong arts.

## Changing the format

Installed apps read `src/scanner/knownArts.json` from `main`, so don't move or rename it, and don't change what is in it or how `takePicture` makes the pictures. A new format needs a new file, and the old one has to stay for older apps. They ignore a file whose format they don't know, but can't notice pictures that were made differently.

How the recognition works is in the [README](../README.md#alternate-arts).

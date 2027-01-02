# Digi Scanner

A mobile app that catalogs Digimon cards as you stack them, so you can later look up where in which stack a card lies. Built with Expo, React Native and TypeScript.

- **Scan hands-free.** Put the phone on a stand above the pile and keep adding cards. The app reads each printed number (such as `BT1-010`) on the device and counts every card, including identical ones in a row.
- **Keep collections.** Each labeled collection lists its cards in the order of the physical stack. Invert the list to see the top card first. Collections are sorted by name, with Box 2 before Box 10. Long press a collection to export, rename or delete it, or to make a deck from it, or swipe it to either side to delete it. Each has a picture in the list: its first card, or for a deck the highest-level Digimon with at least three copies. If none has three, it is the one with the highest level, and of those the one with the most copies. Long press a card in it and choose **Set as primary picture** to use another. **Settings > Show pictures** turns them off.
- **Move cards.** Choose **Move cards** in the menu of a collection, tap the cards, and pick the collection to put them on top of. Cards that are in decks stay there.
- **See the images.** Lists show a small image of each card. Switch to a grid to see them bigger. The app remembers the choice for all collections and decks. Long press a card to move it to another collection, remove it or make it the primary picture, or in a deck that misses it to take it from a collection, move it from another deck, or add one that you bought. The page of the card can do that too.
- **Build decks.** Decks have their own tab. Make a new one, import a list, or make one from a collection. Cards that you add by name use those in your collections, and move from there to a collection called Decks. The deck marks copies that are unowned, in another deck, or only owned in another art. Cards that you scan into a deck count as owned too. Decks list each card once with its count, and alternate arts separately. **Unowned cards** in the menu of a deck lists those to buy with their market prices, and puts them in your cart on TCGplayer. **Statistics** there shows its card types, levels, colors and play costs. Decks are marked with a small deck box in their most used color, or in two if those are equally common. Tap it at the top of a deck to give it the color of the box that the deck is in.
- **Add by name.** Search all known cards by name or number, tap one to see its details, swipe to the art you have, pick how many, and add them on top of the stack without scanning them.
- **Look up cards.** Tap a card to see its image, type, colors, level, DP, effects and more. **Native effects** are the keywords it always has, such as Blocker or Reboot. Swipe the image to see its alternate arts, and pick the one you have if the card is in a collection or deck. Below its details is how many you have, with links to where they are and how many of each art are there. It also shows the market price of each of its arts. **Open on TCGplayer** opens the card there, and **Find tournament decks** shows decks on [DigiLab](https://digimon.digilab.cards) that use it and did well. For level 6 and 7 Digimon, **Find meta decks** shows the decks named after them there.
- **See what it is worth.** The top of a collection or deck shows its estimated value. Tap **Without a price** below it to see which cards it leaves out.
- **Search.** Find which collections have a card, how many, and at which positions.
- **Browse all cards.** The Cards tab searches every known card by name, color, type, level, trait, native effect, keyword, text, DP and set number, combined with AND and OR. The search field finds names, numbers and card text: the closest names come first, and cards that only have it in their text last. A badge on a card shows how many copies you own, in collections and decks together. Cards without one are not owned. Adding by name shows it too.
- **Export as an image.** Share a picture of a collection or deck, with each card once per art and its count.
- **Copy and paste lists.** Export a collection for [TCGplayer](https://www.tcgplayer.com) or [digimoncard.io](https://digimoncard.io), or create one from their lists.
- **Back up.** Save collections to Google Drive, by hand or automatically, and load them back (Android, needs [setup](#google-drive)).

Android is the primary target. iOS is configured but untested. There is also a [Windows app](#windows-app), which can do everything except scanning and Google Drive.

## Getting started

You need Node.js LTS, JDK 17 and the Android SDK (installed through Android Studio). Expo Go can't run the app, because it uses native libraries that Expo Go doesn't include.

1. Install dependencies:

   ```sh
   npm install
   ```

2. Point your terminal at JDK 17 and the Android SDK. In PowerShell, with the paths for your machine:

   ```powershell
   $env:JAVA_HOME = "C:\path\to\jdk-17"
   $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
   ```

3. Build and install the development app on a connected Android device or emulator:

   ```sh
   npm run android
   ```

After that, run `npm start` and open **Digi Scanner Dev** on the phone, the one with the purple icon. Don't press `a` in the terminal: that opens the release app if it is installed. Build again when native dependencies, `app.json` or `plugins/` change. Expo generates the `android/` and `ios/` folders, so don't edit them. After changing `app.json` or `plugins/`, run `npx expo prebuild --platform android` before building.

To use the app without your computer, install the release build with `npm run android:release`. It is a separate app called **Digi Scanner**, with its own collections, so both can be installed at the same time. Run the command again to update it; its collections stay.

If the phone can't reach your computer over Wi-Fi, connect it by USB, run `adb reverse tcp:8081 tcp:8081` and add `REACT_NATIVE_PACKAGER_HOSTNAME=127.0.0.1` to `.env.local`.

## Windows app

Only Node.js is needed, on Windows.

| Command                 | What it does                                                        |
| ----------------------- | ------------------------------------------------------------------- |
| `npm run windows`       | Exports the app and opens it in a window                            |
| `npm run windows:build` | Makes the installer `dist/windows/Digi Scanner Setup <version>.exe` |

The build also leaves the app itself in `dist/windows/win-unpacked`, which runs without installing. The app contains a copy of the code, so run the command again after every change. The installer is not signed, so Windows warns about an unknown publisher.

**What is missing:** scanning, as reading cards needs the camera and text recognition of a phone, and Google Drive, as signing in uses Google's Android library. Add cards by name or import a list instead. Collections don't sync between the phone and the computer. Copied lists can move them, but lose the order of the stack.

Collections are in `%APPDATA%\Digi Scanner\documents`, in the same format as on the phone, and stay there when the app is removed. `npm run windows` uses the same ones as the installed app. Only one copy of the app can be open at a time.

## Checks

| Command                   | What it does                                                  |
| ------------------------- | ------------------------------------------------------------- |
| `npm test`                | Runs the unit and screen tests                                |
| `npm run test:coverage`   | Also requires 100% coverage                                   |
| `npm run test:recordings` | Replays recorded scanning sessions through the card detection |
| `npm run typecheck`       | Checks types                                                  |
| `npm run lint`            | Checks formatting, code style and common mistakes             |
| `npm run format`          | Formats all files with Prettier                               |

None of them need a device. `scripts/replay-recordings.mjs` describes the format of the recordings. Each is marked as `stable` (the phone was on a stand) or `unstable` (it moved, for example in a hand), as these may need different settings one day.

### Simulating people with cards

`src/screens/simulation.test.tsx` plays random people who open packs, build decks and move cards, on the real screens. After each step, it compares the app with a model of where every physical card lies. `npm test` runs a few short stories. Run more of them after changing how cards are added, moved or counted:

```sh
SEEDS=100-120 STEPS=60 npx jest simulation -t story
```

In PowerShell, set the variables first: `$env:SEEDS = "100-120"; $env:STEPS = "60"`. They stay set for that window.

- `SEEDS` is which stories to play, as a first and last number. Each number always plays the same story, so use others to search for new problems.
- `STEPS` is how long each story is.
- A story of 60 steps takes about 10 seconds. To play many, run up to five ranges at the same time in separate terminals.
- A failure shows the seed, the last steps and what differs. Run only that seed to repeat it, such as `SEEDS=107-107`. Then fix the app, or the model if that is wrong, and add the shortest version of the story to [moving-cards.md](docs/moving-cards.md) and its test.

To simulate something new, add it to `steps` there, with how often it happens. It has to do the same in the app and with the cards of the model.

## Project structure

| Folder            | Contents                                                      |
| ----------------- | ------------------------------------------------------------- |
| `src/app`         | Routes (Expo Router), which only point to screens             |
| `src/screens`     | Full screens that combine the parts below                     |
| `src/components`  | Reusable UI pieces                                            |
| `src/scanner`     | The camera, and the logic that detects and counts cards       |
| `src/cards`       | The list of known cards, and matching text to them            |
| `src/collections` | Collections, searching them and storing them on the device    |
| `src/drive`       | Saving collections to Google Drive and loading them back      |
| `src/prices`      | Market prices, and matching TCGplayer's products to arts      |
| `src/platform`    | What works differently on Windows than on phones              |
| `desktop`         | The Windows app around the web version                        |
| `plugins`         | Expo config plugins that adjust the generated native projects |
| `recordings`      | Recorded scanning sessions                                    |

## How it works

### Detecting cards

Text alone can't tell two identical cards apart, and a card sliding in reveals the previous one again. So the app watches for cards being placed:

1. `readThumbnail` reduces the camera picture to a 16×12 grid of brightness values, about ten times per second.
2. `PlacementDetector` adds up how much of the grid changes. A big change followed by stillness means that a card was placed.
3. Meanwhile, text recognition reads the picture. `CardCatalog` matches the text to known card numbers and allows for look-alike characters such as `O` and `0`.
4. `CardTracker` combines both: each placement counts as one card, using the first number read once the picture is still. A number that was not in view before can't be a late read of the card below, so it already counts while the card settles. Copies have to wait until the picture is surely still. Later reads can correct the card without counting it again.

The border around the camera picture is green from each scan until the picture moves, and white otherwise. `useScanFeedback` decides that. It only watches, with a `PlacementDetector` of its own, so it can't affect what is scanned.

The phone has to stay still. A hand passing by or a card being taken away can count as a card, and very fast stacking can miss one. The + and − buttons correct the card on top.

#### Alternate arts

Cards since about BT16 have stars next to their rarity if they are an alternate art, or "SP" in a box. Text recognition can't read these, so `readStarArea` copies the few pixels below the card number (generously, as text positions come from an earlier frame, and turned upright, as a phone held flat above the cards can't tell which side is up), and `countStars` compares them with the shapes in `starShapes.json`: first to find the rarity, then for the stars or "SP" next to it. These usually are clear in the same color channel as the rarity, but not always, so it tries the others too. A card is only scanned after it lay still for a moment, so `AreaReader` keeps the pictures from that time and usually knows the stars as soon as the card is scanned. It needs two reads that agree, or five to be sure that there are no stars, and gives up after 20. Like `useScanFeedback`, it only watches, so it can't affect which cards are counted.

The stars, or "SP", are kept with the card in the collection and shown behind its number. They also select its image. Not every alternate art can be told apart like this: older ones and many promos have no stars, and a card can have several arts with the same number of stars. If the stars can't be read, the card is shown with its normal art. The right one can be picked in the card's details.

About 1,100 cards have arts that the stars don't tell apart, mostly older ones and promos. They are in `knownArts.json`, and only for them does the scanner look at the art itself. The card always comes first: once it is scanned, `useArtReader` turns this on until the art is known, so it takes no time from scanning other cards. `readArtArea` copies a tiny picture of the upper part of the card, which it finds by the size and direction of the card number. `recognizeArt` compares it with the known arts of that card. As the number is small and its position never exact, it searches for the size, angle and place where they fit best. An art has to be similar enough and clearly more similar than all others, in two pictures. Otherwise, the card keeps its normal art. An art that was recognized wins over the stars.

Arts that look the same are in one group, of which the first is used, such as a reprint with another border, background or an added logo. Real foil cards are less similar to the official images than others: about 0.5, where 1 is the same picture and other arts are below 0.25. An iPhone only has the brightness of the picture, so it recognizes fewer.

New arts without stars come out occasionally. A GitHub Action looks for them every week, and the app downloads `knownArts.json` from GitHub, so they need no new version of the app. [New alternate arts without stars](docs/alternate-arts.md) explains how this works, and how to update it right away.

### Card data

The card list combines two sources (`cardSource.ts`), and images come from three. See [Sources](#sources) for which is used when. The app downloads the list on first launch and refreshes it weekly, so scanning works offline after that. To get newly released cards sooner, use **Settings > Refresh card list**.

`CardCatalog.findDetails` returns what is printed on a card: its type, colors, level, DP, costs, attribute, traits, rarity, effects and keywords. `types.ts` describes them. `keywords` has every keyword in the effects, also those that the card gives to others. `findNativeKeywords` picks those that the card itself always has: they stand alone on a line of its effect, while conditional and activated ones are part of a sentence or follow a timing such as `[Main]`. Collections only store a card's number and name, so details are always looked up. They can be missing until the app has downloaded a list that has them. `digimonCardIoDetails.ts` cleans up what the API returns, but not its mistakes: a few cards lack a level or DP, and no card has more than two colors. The stats from Aegis correct that. The usual digivolution cost for a second color is missing. Alternate digivolutions, such as `[Digivolve] [Agumon]: Cost 2`, are complete: `alternateDigivolutions` has the cost and text of each.

The Cards tab filters with `cardFilter.ts`. A filter is a list of groups: a card has to meet all conditions of at least one group. That allows "red AND Beast", "red OR blue", and combinations of both. Each condition can be negated, as in "red AND NOT Beast". "Keyword: Blocker" finds every card that mentions it, and "Native effect: Blocker" only those that have it themselves. A trait is either a whole one or part of one, so "trait contains beast AND NOT Sea Beast" finds Beast and Beastkin. DP and the cost can be compared as exactly, at least or at most a number. The cost of a dual card is that of using its Option half, which is what both card lists have, as these cards can't be played. Cards whose details are missing match neither a condition on those details nor its negation.

Card images are found by card number. `cardPhoto.ts` decides which art a card has, and names it the way the official card list does; other sources have to translate that name to theirs. Alternate arts end in `_P1`, `_P2` and so on there, which matched the number of stars for all but about 20 cards in December 2026. Those are in `oneStarPhotos.json`. Arts with "SP" were `_P2` for all but the five in `spPhotos.json`. If an image shows the wrong art of a card with one star or "SP", add it there. Opening a collection downloads those of all its cards to the phone's image cache in the background (`preloadCardPhotos.ts`), so that details open with their image. The grid of images shares those downloads, so copies of a card are requested only once, and failed downloads are tried again after a while. Any other image is loaded when it is shown. A few cards have no image anywhere, such as those that are not revealed yet.

Images stay in the cache of the device after the app is closed. There is room for 1 GB, which was about all arts of all cards in December 2026, at 120 KB each. After that, those that were not shown for longest are deleted. Images that are in the cache skip the queue of downloads on Android, and appear without fading in. If only a preview is there, it is shown while the better sources are tried. The collections screen already loads the card list, which all screens share, and the first images of the Cards tab, so that the tab opens quickly.

- **Android and iOS:** `plugins/withBigImageCache.js` sets the size, as the default is only 40 MB on Android and less on iOS. The system can delete them when it needs the space. Android shows them without a connection. iOS follows what the server says instead: images from GitHub are checked for changes after five minutes, which needs a connection but does not download them again.
- **Windows:** `desktop/main.js` sets the size, and `desktop/cardServer.js` uses images from the cache however old they are, so they are there without a connection.

Names, effects and all other details of every card are in `card-list.json`, which is not part of the cache. After a week, a new list is downloaded in the background, while the app uses the saved one. If only Aegis can't be reached, its cards and stats are kept from the saved list.

Nothing lists which arts a card has. When its details are opened, `officialPhotos.ts` asks the server for `_P1`, `_P2` and so on until several in a row are missing, as a few cards have gaps: P-035 has no `_P3`. What it finds is saved, so the next time those arts are there right away, while it looks for new ones in the background. Swiping only looks at the arts. **Use this art** swaps the card in the collection, which keeps its place in the stack. When adding a card by name, its page looks the same as in the Cards tab (`CardPage.tsx`), and the art on screen is the one that is added. The number of the picked art is stored as `art`, which selects the image. Stars or "SP" that were scanned are kept and still shown behind the card's number. Only cards without them show the number of the picked art instead. Lists show TCGplayer's name of the card, such as "Examon ACE", and searching finds both that and its own name. The card's details are titled with TCGplayer's name for its art if that is known, which then replaces the number of the art.

### Sources

`sourceOrder.ts` has the order in which sources are used, separately for images, stats, and names with effects. The first source that has something is used. To prefer another one, reorder its list there.

They were compared in December 2026:

| Source                                                                                     | Used for                                           | Why                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Aegis](https://github.com/vinicius3333/aegis-digimon-tcg), a fan-made simulator on GitHub | Stats first (`aegisSource.ts`)                     | Has about 300 stats that digimoncard.io lacks, such as third colors. Where the two differ, it matched the printed card in all 17 cases that were checked. Has new cards within a day |
|                                                                                            | Clean scans first (`aegisScans`)                   | Have no "SAMPLE", unlike official images since about BT22                                                                                                                            |
|                                                                                            | Previews last (`aegisPreviews`)                    | The only ones before release day. For released cards, not better than the official images, and some are Japanese                                                                     |
| [digimoncard.io](https://digimoncard.io) API                                               | Names and effects first (`digimonCardIoSource.ts`) | Effects of older cards are outdated and run together in Aegis. Saved collections and TCGplayer exports depend on these names                                                         |
| [Official card list](https://world.digimoncard.com)                                        | Images second (`officialPhotos.ts`)                | Complete, but only from release day                                                                                                                                                  |

The clean scans are 430×600 pixels, about the same size as the official images. Only BT23 is larger there (600×838), so its scans are a little softer. Being without "SAMPLE" was preferred over that.

digimoncard.io also has images, but its [API rules](https://digimoncard.io/api-documentation) forbid loading them from its server, so don't add them without permission.

To add a source, implement `PhotoSource` or `CardSource`, add it to `sourceOrder.ts`, and add its server to `desktop/cardServers.json` for the Windows app. The list of images on GitHub is loaded at most once an hour, and saved. The app starts with the saved one, so that images in the cache don't wait for GitHub.

### Prices

A card's details show the market price of each of its arts, which `listArtPrices.ts` lists. Arts without a known price are left out. The top of a collection or deck shows the sum for its cards (`estimateValue.ts`), and how many have no price. Arts that TCGplayer doesn't sell as a product of their own count with the lowest price of the card (`assumePrice.ts`), as the [rules for matching](docs/tcgplayer-arts.md#the-rules) only leave out those that cost about as much. It is an estimate, as the scanner can't see stamps or the condition of a card. The prices come from [TCGCSV](https://tcgcsv.com), a daily copy of TCGplayer's data (`tcgcsvPrices.ts`). It has one small file for each Digimon set, about 0.2 MB in all, with the prices of products. `tcgplayerProducts.json` tells which art of which card each product is. A GitHub Action updates it every week, and [Arts of TCGplayer's products](docs/tcgplayer-arts.md) explains how it works.

`priceStore.ts` saves the prices on the device. When the app is started or returned to, it downloads new ones in the background if they are a day old:

- The old prices are shown until all files have arrived. If one is missing, nothing is replaced, and the app tries again 10 minutes later at the earliest.
- Prices never change on a screen that shows them. New ones wait until all of these are closed, so that lists don't move under a finger and screens agree with each other.

`priceSource.ts` names the source. To use another one, implement `PriceSource` in a new file, name it there, and add its server to `desktop/cardServers.json`. Saved prices of the old source are shown until the new ones have arrived.

### Collections

`collection.ts` holds all rules for changing a collection, and `CollectionsProvider` shares collections between screens and saves every change. They are stored as JSON on the device. A new version is written completely before it replaces the old one, so an interrupted save doesn't lose data.

### Windows

The Windows app is the web version of the app (React Native for Web) inside [Electron](https://www.electronjs.org). React Native for Windows is not an option for now: in December 2026 it supports React Native 0.85, while this app uses 0.88, and the camera, sign-in and Expo libraries have no Windows version. Electron was chosen over Tauri because it needs no Rust or C++ tools.

Almost all code is shared. A module that needs something else on Windows has a second file that ends in `.web.ts` or `.web.tsx`, which `metro.config.js` picks for the web only. For smaller differences there is `isWindowsApp`.

`desktop/main.js` opens the window. The page has no access to the computer except through the few functions in `desktop/preload.js`: reading and writing its own files, and showing dialogs. It can only reach the servers of the card list and the images. These don't all allow web pages to read them, so `desktop/cardServer.js` adds the header that does. `desktop/cardServers.json` lists them.

### Decks

A deck is a collection that is marked as one. Its list shows each card once per art with its count, sorted by type, Digimon by level, then color, card number and art (`sortCards.ts`). The order of the stack is kept underneath, and a deck can be copied to a new collection. Two cards have the same art if they have the same image (`photoIdOf`). As copies with the same art are listed as one, picking another art in a deck changes all of those or just one, but no copies with other arts.

`deck.ts` has the rules: 50 cards plus up to 5 Digi-Eggs, and at most 4 copies of a card, counting all of its arts together. The app doesn't enforce them: any card can be added, and the deck shows in red what breaks them and that it is not valid. The camera screen and adding by name warn about it too (`DeckWarning.tsx`). `deckStatistics.ts` counts the cards of the main deck for the statistics.

Some cards have other limits (`copyLimits.ts`):

- **Official bans and restrictions** are in `restrictions.json`. They win over what a card says.
- **Limits printed on a card** are read from its text in the card list: "You can include up to 50 copies…" and "A deck may not have more than 4 total copies of this and [P-009]". New cards with these texts need no update.

#### Owned cards

All cards in collections are owned, and so are cards that were scanned into a deck, as they lie in it. Cards that were added to a deck in another way have the time of that as `plannedAt`, and need an owned card from a collection. `ownership.ts` finds the card for each. [Moving cards between boxes and decks](docs/moving-cards.md) has the scenarios from real life that this has to handle:

- When copies are added, they get the cards that no other deck has. From then on, each copy keeps its card, and one without a card stays without until somebody puts one in. Before every change, `recordHeld` writes this down in the scans, as `takenFromId`, `isMissing` and `heldArt`. So a card that comes to a collection stays there, even if a deck misses it. Restoring from Google Drive does not write it down, as decks may be restored before the collections with their cards.
- Any art will do, but a deck gets the same art if it can. Otherwise the copy is marked as owned in another art.
- Adding a card to a deck asks which collection to take it from if several have one (`useSourcePicker.tsx`). With several copies, the one that is picked gives as many as it has, and the app asks again for the rest. The copy in the deck remembers that as `takenFromId`, and gets a card from there as long as there is one. Importing a deck does not ask. If all owned copies are in other decks, it offers to move one from there, where it is then marked as being in another deck (`planMove`).
- If a deck misses a copy of a card, long pressing it there, or opening it from there, offers to put one in (`listFills.ts`, `fillCopy`): from a collection, from another deck, or as a new card that was bought. That last one then counts as scanned into the deck. **Get missing cards** at the top of a deck does it for all cards that one collection or other deck has (`useSupplierPicker.tsx`, `fillAll`). Scanning a card into a deck also puts it in the place of a missing copy. If the camera misread it, that copy is missing again (`fills`).
- Removing an owned card from a deck, or deleting the deck, asks where the cards go (`useDestinationPicker.tsx`): on top of a collection, or to none if they are not owned anymore. They are then also removed from the saved collection that they were taken from (`takeOutOfDeck`). Their old place is not offered, as cards are rarely put back there.
- Moving cards to another collection (`MoveDialog.tsx`, `moveCards`) puts them on top of it, in the order that they had. Only cards that lie in the collection can be picked. Those that are in decks stay there, and the saved collection keeps them.
- Deleting a collection leaves its cards that are in decks there (`deleteCollection`). They then count as scanned into the deck, as no collection has them anymore.
- Picking another art for a copy in a deck that has a card asks what happened to the original, and where the new card is from if the original left the deck (`useArtExchange.tsx`, `exchangeArt`). If the original is still there, its art is kept as `heldArt`, also for cards that were scanned into the deck.
- A card that is used in a deck is shown there instead of in the collection it is from. Searching on the Collection tab finds all owned cards this way, also those in decks. The card leaves its collection, and those above it move down a place, as in the real stack. The first collection in the list, Decks, has all owned cards that are in decks (`arrangeCards`). The saved collection still has the card in its old place, and so do the files on Google Drive. Of several copies with the same art, the lowest one in the first collection leaves, as the app can't know which was taken.
- Copies without a card are marked as being in a collection to take them from, for as many as collections have, then as being in another deck, and the rest as unowned.

The app can't tell whether a card that is scanned into a deck is also in a collection. It then counts twice, so cards from a collection should be added by name. Copying a deck to a collection turns its scanned cards into planned ones, so that they don't count twice.

#### Updating bans and restrictions

Bandai announces changes a few times a year on its [banned and restricted card page](https://world.digimoncard.com/rule/restriction_card/). To update the app, edit `src/collections/restrictions.json`:

1. Compare it with **List of Currently Affected Cards** at the bottom of the page. The announcements above it also have cards that are no longer restricted.
2. In `limits`, cards are grouped by how many copies are allowed: `"0"` is banned, `"1"` is restricted to one. Add, move or remove them, as `"card number": "name"`. For a new limit, such as two copies, add a `"2"` group. Names are only there for readers.
3. In `bannedPairs`, each entry is one pair from the page. No card of `a` can be in a deck with a card of `b`, but cards on the same side can be together.
4. Set `effective` to the date the changes apply from. Decks show it, and the new list applies as soon as it is installed, so don't release it much earlier.
5. Run `npm test`, which checks the format, and release a new version of the app. The list is part of the app and is not downloaded.

If Bandai prints a new kind of limit on cards, add its wording to `copyLimits.ts`.

### Order of the Cards tab

The Cards tab shows the newest set first, and the highest number first within a set. The card list has no release dates, so `src/cards/setReleases.json` lists the sets in the order of their English releases, taken from [tcgcsv.com](https://tcgcsv.com/tcgplayer/63/groups) in December 2026. Add new sets at the end of `oldestFirst`. Until then they are shown on top. The sets in `running` (promos and limited cards) keep getting new cards, so they have no date of their own and come last.

SD01 to SD03, ED01 and BD01 to BD06 were released together with ST25 and ST26, so they are listed next to them.

### Exporting and importing

`exportCards.ts` writes a collection as a list for another website, and `importCards.ts` reads such lists. Both go through the clipboard:

| Format                    | Example                     | Where it goes                         |
| ------------------------- | --------------------------- | ------------------------------------- |
| TCGplayer                 | `2 Agumon [BT-17] BT17-007` | Mass Entry                            |
| digimoncard.io deck       | `2 Agumon BT17-007`         | Import in the deck builder            |
| digimoncard.io collection | `BT17-007,2,Normal`         | A `.csv` file for the collection page |

The lists count copies, so the order of the stack is lost. An import always becomes a new collection.

**Export as image** draws the cards with `DeckImage`, sorted like a deck, and captures that view as one long JPEG to share. It has three cards next to each other, and more only if it would get too tall (`imageRows.ts`).

TCGplayer uses its own set codes, and other names for some cards. `tcgplayerCards.json` has them, taken from [tcgcsv.com](https://tcgcsv.com/tcgplayer/63/groups) in December 2026. Add new sets there: until then, their cards are left out of TCGplayer exports, and the app names them.

**Open on TCGplayer** in a card's details searches for its name within all sets that it is sold in, as searching for the number misses most cards. `tcgplayerCardPages.json` has these sets, as they are named in addresses. A GitHub Action updates it every week, and the app downloads it once a day (`cardPagesStore.ts`), so new sets need no new version of the app. A card that is not in it yet is searched within its own set and all limited sets (`LM-`), which `setPages` in `tcgplayerCards.json` has. If its set is unknown too, it searches in all sets.

**Add to TCGplayer cart** below the unowned cards of a deck opens Mass Entry with them filled in (`tcgplayerCart.ts`), where one more tap adds them. Its address has `4-684754` for four copies of a product, which `tcgplayerProducts.json` has for each art. A card with the normal art that is not in it is asked for by name. Other arts are left out then, as the name would add the wrong one.

**Find tournament decks** opens the deck search of [DigiLab](https://digimon.digilab.cards/decklists), limited to decks with that card number that finished in the top 16 of a regional or store championship (`tournamentDecks.ts`). **Find meta decks** searches the meta decks there, which only have names to search for. It uses the first word of the card's name, as decks leave out suffixes such as "(X Antibody)". It is only shown for level 6 and 7, as decks are rarely named after other cards. The app does not load any decks itself. DigiLab forbids scraping, so that would need a key for [its API](https://digilab.cards/docs).

## Google Drive

Collections can be saved to a "Digi Scanner" folder on the user's Google Drive, one file each (**Settings > Open Google Drive**). The app asks for the `drive.file` permission, which only covers files that it created itself. Without this setup, everything else still works, and the app says that Google Drive is not set up.

With **Save changes automatically** on, changed collections are saved after five seconds without changes, or when the app is left. If that fails, it is tried again after the next change or when the app is opened again. A file is only replaced if it is still the version that this phone last saved or loaded. Otherwise, the user picks which one to keep. **Diff** lists the cards that are only on the phone or only on Drive, with their places in the stack. Loading is always manual. Deleting a collection on the phone also moves its file to the trash on Drive, whether or not changes are saved automatically. Without a connection, that happens later. A file that is not the version this phone last saved or loaded stays on Drive. `autoSave.ts` has these rules, and `DriveProvider` decides when to apply them.

1. In the [Google Cloud console](https://console.cloud.google.com/), create a project and enable the **Google Drive API**.
2. Under **Google Auth Platform**, set up the app with an **External** audience. Under **Data access**, add the scope `https://www.googleapis.com/auth/drive.file`.
3. Under **Clients**, create an **Android** client with package name `com.chrisj951.digimoncardscanner` and the SHA-1 fingerprint of your signing key. Create a second one with package name `com.chrisj951.digimoncardscanner.dev` and the same fingerprint for the development app. This prints the fingerprint:

   ```sh
   keytool -list -v -keystore android/app/debug.keystore -storepass android -alias androiddebugkey
   ```

   Release builds are signed with this debug key too. If you sign them with another key, use its fingerprint for the first client. Android can't update an installed app to a build with another key.

4. Also create a **Web application** client. Copy `.env.example` to `.env.local`, or add its line to the `.env.local` you have, and fill in this client's ID. Then reload the app. The ID is not a secret, but the client secret that Google shows next to it is: the app doesn't need it, so don't put it anywhere in this project.
5. While the app is in **Testing**, only the test users you add can connect, and they have to reconnect every 7 days. **Publish app** under **Audience** lifts both limits.

If you use your own fork, change the package name in `app.json` first: Google allows each combination of package name and fingerprint only once.

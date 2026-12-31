# Arts of TCGplayer's products

TCGplayer sells each version of a card as a product of its own, with a name such as "Omnimon ACE (Textured)". The official card list has numbers for arts instead, such as `BT17-078_P2`. `scripts/tcgplayerArts.json` connects them, so that TCGplayer's prices can be shown for the right art. The app uses the names, which are in `src/cards/tcgplayerArtNames.json`, and the list of all products, which is in `src/cards/tcgplayerProducts.json`: see [Prices](../README.md#prices) in the README.

## How it works

The Action [Match TCGplayer arts](../.github/workflows/match-tcgplayer-arts.yml) runs every Monday. It runs `scripts/match-tcgplayer-arts.mjs`, which loads all products and prices from [TCGCSV](https://tcgcsv.com), a daily copy of TCGplayer's data. For most products, the name is enough. For the others, it downloads the image from TCGplayer, one per second, and compares it with the official images of the card.

Each image is only downloaded once, as the file keeps the result either way. **Only run this in the Action**, not on your own computer.

## The rules

`src/prices/matchByName.ts` has them, in this order:

1. Pre-release cards with a plain name are left out. They have a stamp, and the official card list has no art for them. Named versions in the same sets, such as "Kekkomon (Welcome Tamers Pack Vol.2)", have an art of their own.
2. If a card has only one art, the regular product has it.
3. The only product with a plain name has the normal art.
4. If there are two products and two arts, the other product has the other art.
5. The only "Alternate Art" from the card's own set has art 1. This doesn't count if the set also has a "Limited Foil", or if the app knows that the art with one star is another one (`oneStarPhotos.json`).
6. Reprints are left out, as they cost about the same as the regular card.
7. Products below $1 are left out, as a wrong art makes little difference to the price. Those of limited sets (such as LM-07) and promos are not, as their arts are named after them. Cheap judge packs still are.
8. Judge packs always have a stamp, so they are unclear.
9. The image decides about all others.

Rules 3 to 5 don't apply to promos, where the plain name can belong to a later reprint with another art.

In December 2026, the names alone gave 5,900 products an art. Of those that BinderLoom also had a price for, all but two had the same price there, and one of the two led to the exception for "Limited Foil".

## The file

Each line is a card, with the art of each product by its number on TCGplayer: `"BT17-078":{"561480":2}` means that [product 561480](https://www.tcgplayer.com/product/561480) has the art `BT17-078_P2`, where 0 is the normal one.

- **A number is never changed again**, so you can correct one by hand.
- **`"?4"` is unclear.** The card had 4 arts then, and the product is looked at again once there are more. The page of each run on GitHub lists those it found unclear. To settle one, replace the text with the number of the art.
- **Products that are missing were left out by the rules.** Arts without a product count with the lowest price of the card, or without a price if the card also has an unclear product, unless that one costs less than $1 (`src/prices/priceArts.ts`).

## The names

Each run also makes `src/cards/tcgplayerArtNames.json` from this file, with the name of each art on TCGplayer. `src/prices/nameArts.ts` has the rules. Other arts that come from a limited set get its code, such as "Justimon: Critical Arm (LM-07)", as TCGplayer's name doesn't say it. Don't edit it by hand: correct the art of the product instead. It is part of the app, so new names need a new build. Arts without a product have no name, and the app calls them "Normal art" or "Alternate art 1".

## The products

Each run also makes `src/cards/tcgplayerProducts.json`, with all products of each card: the number of the art, `"?"` if it is unclear or was not compared yet, or `null` if the rules left it out. TCGCSV's prices only have the numbers of products, so the app needs it to know which card a price belongs to. Installed apps download this file from the `main` branch with the prices, so its place and format have to stay. Cards that are newer than the last run have no price until the next one.

## The sets of each card

Each run also makes `src/cards/tcgplayerCardPages.json`, with all sets that each card is sold in, as they are named in addresses on TCGplayer (`src/prices/listSetPages.ts`). **Open on TCGplayer** needs them to find all versions of a card. Installed apps download this file from the `main` branch once a day, so its place and format have to stay. If TCGCSV has far fewer cards than before, the run fails and keeps the old file.

## Running it by hand

Open the Action on GitHub and choose **Run workflow**, or run `gh workflow run match-tcgplayer-arts.yml -f limit=20`. The limit is how many images it may download. It starts with the most valuable products, and the next run does the rest.

If a run fails, what it found until then is still saved. An image that the server refuses is skipped, as some are missing. After three in a row, the run stops: TCGplayer may be blocking it then, so don't just start it again.

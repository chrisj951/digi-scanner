/**
 * Updates `tcgplayerArts.json`, which has the art of each product that TCGplayer sells,
 * `tcgplayerArtNames.json`, which has the names of the arts for the app,
 * `tcgplayerUnclearCards.json`, which has the cards with a product whose art is unclear, and
 * `tcgplayerCardPages.json`, which has the sets that each card is sold in. A GitHub Action runs this
 * every week. See `docs/tcgplayer-arts.md`.
 *
 * Products come from TCGCSV, a daily copy of TCGplayer's data. The name of most tells which art
 * they have (`matchByName.ts`). Only for the others, it downloads the image from TCGplayer and
 * compares it with those of the official card list. An image is only downloaded once, as the result
 * is kept either way, and an art that is in the file already is never changed.
 *
 * `--limit 20` downloads at most that many images from TCGplayer. The next run does the rest.
 */
import { Buffer } from 'node:buffer';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import sharp from 'sharp';

import { artPhotoId } from '../src/cards/cardPhoto.ts';
import { listSetPages } from '../src/prices/listSetPages.ts';
import { matchByName } from '../src/prices/matchByName.ts';
import { nameArts } from '../src/prices/nameArts.ts';

const TCGCSV = 'https://tcgcsv.com/tcgplayer/63';
const OFFICIAL_IMAGES = 'https://world.digimoncard.com/images/cardlist/card';
/** The numbers of the arts of each card that has several. `make-known-arts.mjs` updates them. */
const OFFICIAL_ARTS = new URL('knownImages.json', import.meta.url);
const RESULT = new URL('tcgplayerArts.json', import.meta.url);
const NAMES = new URL('../src/cards/tcgplayerArtNames.json', import.meta.url);
const UNCLEAR_CARDS = new URL('../src/cards/tcgplayerUnclearCards.json', import.meta.url);
const CARD_PAGES = new URL('../src/cards/tcgplayerCardPages.json', import.meta.url);
/** TCGCSV blocks requests without a name of their own. */
const HEADERS = { 'User-Agent': 'card-art-matcher/1.0' };
const TCGCSV_PAUSE_MS = 150;
const TCGPLAYER_PAUSE_MS = 1000;
/** This many refused images in a row are no missing images, but mean that we should stop. */
const MAX_REFUSED = 3;

/** Images are compared at this size, without their margin. */
const WIDTH = 80;
const HEIGHT = 112;
const MARGIN = 5;
const MAX_SHIFT = 3;
const SCALES = [0.97, 1, 1.03];
/** An art has to be this similar, and this much more similar than all others. */
const LIMITS = [
  { similarity: 0.8, lead: 0.1 },
  // Those that only differ in a stamp or border are close, but the same image is closer.
  { similarity: 0.95, lead: 0.01 },
];

/** The server has no such image, or doesn't want to give it to us. Both look the same. */
class RefusedError extends Error {}

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

async function load(url, attempts = 3) {
  try {
    const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(30_000) });
    if (response.ok) return response;
    if (response.status === 403 || response.status === 404) {
      throw new RefusedError(
        `${url}: ${response.status}, ${(await response.text()).slice(0, 200)}`,
      );
    }
    throw new Error(`${url}: ${response.status}`);
  } catch (error) {
    if (attempts === 1 || error instanceof RefusedError) throw error;
    await sleep(5000);
    return load(url, attempts - 1);
  }
}

async function loadList(path) {
  await sleep(TCGCSV_PAUSE_MS);
  return (await (await load(`${TCGCSV}/${path}`)).json()).results;
}

/** All cards that TCGplayer sells, by their number. */
async function findProducts() {
  const cards = new Map();
  for (const group of await loadList('groups')) {
    const products = await loadList(`${group.groupId}/products`);
    const prices = new Map();
    for (const { productId, marketPrice } of await loadList(`${group.groupId}/prices`)) {
      // Like the app, this uses the price of the cheapest finish.
      if (marketPrice !== null) {
        prices.set(productId, Math.min(marketPrice, prices.get(productId) ?? Infinity));
      }
    }
    for (const product of products) {
      const number = findNumber(product);
      if (!number) continue; // Sealed products have none.
      const found = {
        id: product.productId,
        name: product.name,
        setCode: group.abbreviation,
        setName: group.name,
        price: prices.get(product.productId) ?? null,
        hasImage: product.imageCount > 0,
        imageUrl: product.imageUrl.replace('_200w', '_400w'),
      };
      cards.set(number, [...(cards.get(number) ?? []), found]);
    }
  }
  return cards;
}

/** Most look like "BT17-078 SR", and a few like "P - 214 P" or "Ex6-053 U". */
function findNumber({ extendedData }) {
  const value = extendedData.find(({ name }) => name === 'Number')?.value ?? '';
  return value
    .toUpperCase()
    .replace(/\s*-\s*/, '-')
    .match(/[A-Z]+\d*-\d+/)?.[0];
}

/** Reads an image in each of the scales. */
async function readImage(url, scales) {
  const file = Buffer.from(await (await load(url)).arrayBuffer());
  return Promise.all(
    scales.map(async (scale) => {
      const width = Math.round(WIDTH * scale);
      const height = Math.round(HEIGHT * scale);
      const pixels = await sharp(file)
        .flatten({ background: '#ffffff' })
        .toColourspace('srgb')
        .resize(width, height, { fit: 'fill' })
        .raw()
        .toBuffer();
      return { width, height, pixels };
    }),
  );
}

/** How similar two images are at one place, where 1 is the same. */
function correlate(image, other, shiftX, shiftY) {
  const left = Math.round((other.width - image.width) / 2) + shiftX;
  const top = Math.round((other.height - image.height) / 2) + shiftY;
  const count = (image.width - 2 * MARGIN) * (image.height - 2 * MARGIN);
  let total = 0;
  for (let color = 0; color < 3; color++) {
    let sumA = 0;
    let sumB = 0;
    let sumAA = 0;
    let sumBB = 0;
    let sumAB = 0;
    for (let y = MARGIN; y < image.height - MARGIN; y++) {
      for (let x = MARGIN; x < image.width - MARGIN; x++) {
        const a = image.pixels[(y * image.width + x) * 3 + color];
        const b = other.pixels[((y + top) * other.width + x + left) * 3 + color];
        sumA += a;
        sumB += b;
        sumAA += a * a;
        sumBB += b * b;
        sumAB += a * b;
      }
    }
    const spread = (sumAA - (sumA * sumA) / count) * (sumBB - (sumB * sumB) / count);
    total += (sumAB - (sumA * sumB) / count) / Math.sqrt(spread + 1);
  }
  return total / 3;
}

/** The same at the place and scale where they fit best, as images are cut a little differently. */
function compare(image, others) {
  let best = -1;
  for (const other of others) {
    for (let y = -MAX_SHIFT; y <= MAX_SHIFT; y++) {
      for (let x = -MAX_SHIFT; x <= MAX_SHIFT; x++) {
        best = Math.max(best, correlate(image, other, x, y));
      }
    }
  }
  return best;
}

const officialImages = new Map();

/** Several products of a card need the same images. */
function loadOfficialImage(photoId) {
  if (!officialImages.has(photoId)) {
    officialImages.set(photoId, readImage(`${OFFICIAL_IMAGES}/${photoId}.png`, SCALES));
  }
  return officialImages.get(photoId);
}

/** Returns the art that looks like the product, or null if that is not certain. */
async function matchByImage(number, product, arts) {
  const [image] = await readImage(product.imageUrl, [1]);
  const compared = await Promise.all(
    arts.map(async (art) => {
      const official = await loadOfficialImage(artPhotoId(number, art));
      return { art, similarity: compare(image, official) };
    }),
  );
  const [best, second] = compared.sort((a, b) => b.similarity - a.similarity);
  const lead = best.similarity - (second?.similarity ?? 0);
  const isCertain = LIMITS.some(
    (limit) => best.similarity >= limit.similarity && lead >= limit.lead,
  );
  const art = isCertain ? best.art : null;
  console.log(
    `${number} ${product.name} (${product.id}): ${art ?? 'unclear'},` +
      ` ${best.similarity.toFixed(3)} for ${best.art}, lead ${lead.toFixed(3)}`,
  );
  return art;
}

/** One line per card, so that changes are easy to see. */
function writeByCard(file, cards) {
  const lines = Object.keys(cards)
    .filter((number) => Object.keys(cards[number]).length > 0)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map((number) => `${JSON.stringify(number)}:${JSON.stringify(cards[number])}`);
  writeFileSync(file, `{\n${lines.join(',\n')}\n}\n`);
}

/** Reads the file of arts again, as that is sorted. */
function writeUnclearCards() {
  const lines = Object.entries(readJson(RESULT))
    .filter(([, known]) => Object.values(known).some((art) => typeof art === 'string'))
    .map(([number]) => JSON.stringify(number));
  writeFileSync(UNCLEAR_CARDS, `[\n${lines.join(',\n')}\n]\n`);
}

/** Apps use the file as soon as it is pushed, so an incomplete one must not replace it. */
function writeCardPages(cards) {
  const known = Object.keys(readJson(CARD_PAGES)).length;
  if (cards.size < known * 0.9) {
    throw new Error(`TCGCSV only has ${cards.size} cards, but there were ${known}`);
  }
  const pages = [...cards].map(([number, products]) => [number, listSetPages(products)]);
  writeByCard(CARD_PAGES, Object.fromEntries(pages));
}

function readLimit() {
  const index = process.argv.indexOf('--limit');
  if (index < 0) return Infinity;
  const limit = Number(process.argv[index + 1] || NaN);
  if (!Number.isInteger(limit) || limit < 0) throw new Error('--limit needs a whole number');
  return limit;
}

/** Shown on the page of the Action, and in the console otherwise. */
function report(lines) {
  const text = `${lines.join('\n')}\n`;
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  console.log(text);
}

async function main() {
  const limit = readLimit();
  const officialArts = readJson(OFFICIAL_ARTS);
  const result = existsSync(RESULT) ? readJson(RESULT) : {};
  const toCompare = [];
  const unclear = [];

  const cards = await findProducts();
  writeCardPages(cards);
  for (const [number, products] of cards) {
    const arts = officialArts[number] ?? [0];
    // Says how many arts there were, as it is worth another look once there are more.
    const unknown = `?${arts.length}`;
    const known = (result[number] ??= {});
    const matches = matchByName(number, products, arts);
    for (const product of products) {
      const match = matches.get(product.id);
      const entry = { number, product, arts, known, unknown };
      if (typeof known[product.id] === 'number') continue;
      if (typeof match === 'number') known[product.id] = match;
      else if (match === 'compare' && known[product.id] !== unknown) toCompare.push(entry);
      else if (match === 'compare' || match === 'unclear') {
        known[product.id] = unknown;
        unclear.push(entry);
      } else delete known[product.id]; // It has become cheap.
    }
  }

  // The most valuable ones first, in case there is a limit.
  toCompare.sort((a, b) => (b.product.price ?? 0) - (a.product.price ?? 0));
  const compared = toCompare.slice(0, limit);
  let comparedCount = 0;
  let refusedInARow = 0;
  let failure;
  try {
    for (const entry of compared) {
      const { number, product, arts, known, unknown } = entry;
      await sleep(TCGPLAYER_PAUSE_MS);
      try {
        const art = await matchByImage(number, product, arts);
        known[product.id] = art ?? unknown;
        if (art === null) unclear.push(entry);
        comparedCount++;
        refusedInARow = 0;
      } catch (error) {
        if (!(error instanceof RefusedError) || ++refusedInARow === MAX_REFUSED) throw error;
        // It is not in the file, so the next run tries again.
        console.log(`${number} ${product.name} (${product.id}): ${error.message}`);
        unclear.push(entry);
      }
    }
  } catch (error) {
    failure = error; // Keeps what was found until then.
  }
  writeByCard(RESULT, result);
  writeUnclearCards();
  const names = [...cards].map(([number, products]) => [
    number,
    nameArts(number, products, result[number]),
  ]);
  writeByCard(NAMES, Object.fromEntries(names));

  const matched = Object.values(result).flatMap((known) => Object.values(known));
  report([
    `- ${matched.filter((art) => typeof art === 'number').length} products have an art`,
    `- ${comparedCount} of ${toCompare.length} images to compare were compared in this run`,
    `- ${unclear.length} products are unclear, the most valuable first. To settle one, replace ` +
      'its "?" in `scripts/tcgplayerArts.json` with the number of its art:',
    '',
    // Runs are public, so prices are left out.
    '| Card | Product |',
    '| --- | --- |',
    ...unclear
      .sort((a, b) => (b.product.price ?? 0) - (a.product.price ?? 0))
      .map(
        ({ number, product: { id, name } }) =>
          `| ${number} | [${name}](https://www.tcgplayer.com/product/${id}) |`,
      ),
  ]);
  if (failure) throw failure;
}

await main();

/**
 * Updates `src/scanner/knownArts.json`, which the scanner uses to tell apart arts that the stars on
 * a card can't. A GitHub Action runs this every week, and `npm run make:arts` runs it by hand.
 *
 * It looks for new images in the official card list and keeps a tiny picture of each art, but only
 * for cards that need it. Arts that look the same are grouped, such as reprints with an added logo
 * or a shiny border. The app can't tell those apart, and uses the first one.
 *
 * `knownImages.json` has the images it knows already. Only cards with a new one are looked at, and
 * the others stay as they are. `npm run make:arts -- --all` looks at all cards again, which
 * downloads about 700 MB unless the images are still in `CACHE`.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import pngjs from 'pngjs';

import { artOf } from '../src/cards/cardPhoto.ts';
import { countStars } from '../src/scanner/countStars.ts';
import { readArtArea } from '../src/scanner/readArtArea.ts';
import { readStarArea } from '../src/scanner/readStarArea.ts';
import { compareAreas, takePicture } from '../src/scanner/recognizeArt.ts';
import { locateCardNumber } from './locateCardNumber.mjs';

const SITE = 'https://world.digimoncard.com';
const CACHE = new URL('../node_modules/.cache/digimon-cards/', import.meta.url);
/** The numbers of the arts of each card that has several. */
const IMAGES = new URL('knownImages.json', import.meta.url);
const RESULT = new URL('../src/scanner/knownArts.json', import.meta.url);
const WIDTH = 430;
const DOWNLOADS_AT_ONCE = 12;

/** Images that are less certain to have the number at that place are left out. */
const MIN_NUMBER_SIMILARITY = 0.57;
/** Above this, arts only differ in their border, background, logo or "SAMPLE". */
const MIN_SAME_ART = 0.6;
/** Numbers that are further apart than this move the art too much for one picture. */
const MAX_NUMBER_DISTANCE = 4;

const imageFile = (id) => new URL(`images/${id}.png`, CACHE);
const imageUrl = (id) => `${SITE}/images/cardlist/card/${id}.png`;
const numberOf = (id) => id.split('_P')[0];
const artNumberOf = (id) => Number(id.split('_P')[1] ?? 0);

async function forEach(items, run) {
  let next = 0;
  const work = async () => {
    while (next < items.length) await run(items[next++]);
  };
  await Promise.all(Array.from({ length: DOWNLOADS_AT_ONCE }, work));
}

async function load(url, options, attempts = 3) {
  try {
    const response = await fetch(url, options);
    if (response.ok || response.status === 404) return response;
    throw new Error(`${url}: ${response.status}`);
  } catch (error) {
    if (attempts === 1) throw error;
    return load(url, options, attempts - 1);
  }
}

function groupByCard(ids) {
  const cards = new Map();
  for (const id of ids) cards.set(numberOf(id), [...(cards.get(numberOf(id)) ?? []), id]);
  return cards;
}

/** The images of all cards. The list lacks a few, so this also asks for those in between. */
async function findImages() {
  const ids = new Set();
  const page = await (await load(`${SITE}/cards/`)).text();
  const sets = new Set([...page.matchAll(/category=(\d+)/g)].map(([, set]) => set));
  await forEach([...sets], async (set) => {
    const list = await (await load(`${SITE}/cards/?search=true&category=${set}`)).text();
    for (const [, id] of list.matchAll(/card\/([A-Z0-9]+-\d+(?:_P\d+)?)\.png/g)) ids.add(id);
  });
  const missing = [...groupByCard(ids)].flatMap(([number, known]) => {
    const last = Math.max(...known.map(artNumberOf));
    return Array.from({ length: last + 2 }, (_, i) => `${number}_P${i + 1}`);
  });
  await forEach(
    missing.filter((id) => !ids.has(id)),
    async (id) => {
      if ((await load(imageUrl(id), { method: 'HEAD' })).ok) ids.add(id);
    },
  );
  if (ids.size === 0)
    throw new Error('The official card list has no cards, so it may have changed');
  return [...ids];
}

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** One line per card, so that changes are easy to see. */
function writeByCard(file, cards) {
  const lines = Object.keys(cards)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map((number) => `${JSON.stringify(number)}:${JSON.stringify(cards[number])}`);
  writeFileSync(file, `{\n${lines.join(',\n')}\n}\n`);
}

/** Returns whether there is an image. The list can have a card before its image is there. */
async function download(id) {
  if (existsSync(imageFile(id))) return true;
  const image = await load(imageUrl(id));
  if (image.ok) writeFileSync(imageFile(id), Buffer.from(await image.arrayBuffer()));
  return image.ok;
}

const idOf = (number, art) => (art === 0 ? number : `${number}_P${art}`);

/** The arts of all cards, those that were known before and new ones. */
async function findArts(before) {
  const arts = {};
  for (const [number, ids] of groupByCard(await findImages())) {
    const all = new Set([...(before[number] ?? []), ...ids.map(artNumberOf)]);
    arts[number] = [...all].sort((a, b) => a - b);
  }
  return { ...before, ...arts };
}

/** A few images have more after their end, which pngjs doesn't accept. */
function withoutTrailingBytes(png) {
  let end = 8;
  for (let isLast = false; !isLast;) {
    isLast = png.toString('latin1', end + 4, end + 8) === 'IEND';
    end += png.readUInt32BE(end) + 12;
  }
  return png.subarray(0, end);
}

/** Reads an image like a frame of the camera, and shrinks the few that are larger. */
function readImage(id) {
  const image = pngjs.PNG.sync.read(withoutTrailingBytes(readFileSync(imageFile(id))));
  // Most are within a pixel of that width already, and would only get blurry.
  const scale = Math.abs(image.width - WIDTH) < 3 ? 1 : image.width / WIDTH;
  const width = Math.floor(image.width / scale);
  const height = Math.floor(image.height / scale);
  const colors = new Uint8Array(width * height * 4);
  const pixels = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const fromX = Math.floor((i % width) * scale);
    const fromY = Math.floor(Math.floor(i / width) * scale);
    const size = Math.ceil(scale);
    for (let color = 0; color < 3; color++) {
      let sum = 0;
      for (let k = 0; k < size * size; k++) {
        const y = Math.min(fromY + Math.floor(k / size), image.height - 1);
        const x = Math.min(fromX + (k % size), image.width - 1);
        sum += image.data[(y * image.width + x) * 4 + color];
      }
      colors[i * 4 + color] = sum / (size * size);
    }
    pixels[i] = 0.3 * colors[i * 4] + 0.59 * colors[i * 4 + 1] + 0.11 * colors[i * 4 + 2];
  }
  const frame = {
    width,
    height,
    orientation: 'up',
    isPlanar: false,
    bytesPerRow: width * 4,
    getPixelBuffer: () => colors.buffer,
  };
  return { width, height, pixels, frame };
}

function readArt(id) {
  const image = readImage(id);
  const place = locateCardNumber(numberOf(id), image);
  if (place.similarity < MIN_NUMBER_SIMILARITY) return { id, problem: 'its number was not found' };
  const { left, right, y } = place;
  const position = { text: numberOf(id), left: { x: left, y }, right: { x: right, y } };
  return {
    id,
    place,
    area: readArtArea(image.frame, position, false),
    // Older cards have nothing where the stars would be.
    stars: countStars(readStarArea(image.frame, position)) ?? 0,
  };
}

/** Puts arts that look the same together. Each is in the order of the card list. */
function groupArts(arts) {
  let groups = [];
  for (const art of arts) {
    const isSame = (other) =>
      Math.max(compareAreas(art.area, other.area), compareAreas(other.area, art.area)) >=
      MIN_SAME_ART;
    const same = groups.filter((group) => group.some(isSame));
    groups = [...groups.filter((group) => !same.includes(group)), [...same.flat(), art]];
  }
  const sorted = groups.map((group) => group.sort((a, b) => artNumberOf(a.id) - artNumberOf(b.id)));
  return sorted.sort(([a], [b]) => artNumberOf(a.id) - artNumberOf(b.id));
}

/** One picture for each place where the number is printed. */
function makePictures(group) {
  const kept = [];
  for (const art of group) {
    const isClose = ({ place }) =>
      Math.abs(place.right - art.place.right) <= MAX_NUMBER_DISTANCE &&
      Math.abs(place.y - art.place.y) <= MAX_NUMBER_DISTANCE;
    if (!kept.some(isClose)) kept.push(art);
  }
  return kept.map(({ area }) => {
    const picture = takePicture(area, { size: 1, angle: 0, x: 0, y: 0 });
    return Buffer.from(Uint8Array.from(picture)).toString('base64');
  });
}

/** Returns what to keep for a card, or null if its stars are enough to know its art. */
function describeCard([number, ids]) {
  const all = ids.map(readArt);
  const problems = all
    .filter(({ problem }) => problem)
    .map(({ id, problem }) => `${id}: ${problem}`);
  const groups = groupArts(all.filter(({ problem }) => !problem));
  const needsPictures = groups.some((group) => {
    const arts = group.map(({ id }) => artNumberOf(id));
    return group.some(({ stars }) => !arts.includes(artOf({ number, stars })));
  });
  const known =
    groups.length > 1 && needsPictures
      ? groups.map((group) => ({
          arts: group.map(({ id }) => artNumberOf(id)),
          pictures: makePictures(group),
        }))
      : null;
  return { number, known, problems };
}

async function main() {
  mkdirSync(new URL('images/', CACHE), { recursive: true });
  const looksAtAll = process.argv.includes('--all');
  const before = readJson(IMAGES);
  const images = { ...before };
  const cards = [];
  await forEach(Object.entries(await findArts(before)), async ([number, arts]) => {
    const isNew = arts.length > (before[number]?.length ?? 1);
    if (arts.length < 2 || !(isNew || looksAtAll)) return;
    const found = [];
    for (const art of arts) if (await download(idOf(number, art))) found.push(art);
    if (found.length < 2) return;
    images[number] = found;
    cards.push([number, found.map((art) => idOf(number, art))]);
  });

  const threads = Math.min(cards.length, Math.max(1, availableParallelism() - 2));
  const results = await Promise.all(
    Array.from({ length: threads }, (_, thread) => {
      const share = cards.filter((_card, index) => index % threads === thread);
      return new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: share });
        worker.on('message', resolve);
        worker.on('error', reject);
      });
    }),
  );
  const described = results.flat();
  described.flatMap(({ problems }) => problems).forEach((problem) => console.log(problem));
  const known = readJson(RESULT);
  for (const { number, known: arts } of described) {
    if (arts) known[number] = arts;
    else delete known[number];
  }
  writeByCard(RESULT, known);
  writeByCard(IMAGES, images);
  console.log(`Looked at ${cards.length} cards: ${cards.map(([number]) => number).join(' ')}`);
  console.log(`${Object.keys(known).length} cards need pictures`);
}

if (isMainThread) await main();
else parentPort.postMessage(workerData.map(describeCard));

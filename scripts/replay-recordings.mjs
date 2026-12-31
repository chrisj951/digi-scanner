/**
 * Replays recorded scanning sessions through the real card detection and
 * compares the result with the cards that were actually placed.
 *
 * The recordings folder contains:
 * - card-list.json (optional, not committed): all known cards, as
 *   [{ number, name }]. Without it, only the expected cards are known, so a
 *   number misread as another card's goes unnoticed.
 * - any other .json file: { setup, expected: [card number], reads: [[time, data]] },
 *   where data is a thumbnail in hexadecimal or [[text, x, y, width, height]].
 *   setup is "stable" if the phone was on a stand, and "unstable" if it moved,
 *   for example because it was held by hand.
 *   A recording can also have the stars of each expected card. Then data can be
 *   { number, pixels } too: a star area as `readStarArea` returns it, compressed
 *   and in base64, with the text next to it.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

import { CardCatalog } from '../src/cards/CardCatalog.ts';
import { CardTracker } from '../src/scanner/CardTracker.ts';
import { AreaReader } from '../src/scanner/AreaReader.ts';
import { PlacementDetector } from '../src/scanner/PlacementDetector.ts';
import { starMark } from '../src/scanner/marks.ts';

const CARD_LIST = 'card-list.json';
/** Later than this, stars would visibly appear after the card. */
const MAX_STARS_DELAY_MS = 300;
const folder = new URL('../recordings/', import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, folder), 'utf8'));

function replay(reads, catalog) {
  const tracker = new CardTracker();
  const detector = new PlacementDetector();
  const starReader = new AreaReader(catalog, starMark);
  const counted = [];
  const countedAt = [];
  /** For each card, its stars and how long after the card they were known. */
  const stars = [];
  const setStars = (count, time) => {
    const index = counted.length - 1;
    if (count !== null) stars[index] = { count, delay: time - countedAt[index] };
  };
  const handleState = (state, time) => {
    // The card may still be corrected after it was counted.
    if (state.card) {
      countedAt[state.scanCount - 1] ??= time;
      counted[state.scanCount - 1] = state.card.number;
    }
    setStars(starReader.handleCard(state.card, state.scanCount, time), time);
  };
  for (const [time, data] of reads) {
    if (typeof data === 'string') {
      const cells = data.match(/../g).map((value) => parseInt(value, 16));
      detector.update(cells, time);
      starReader.handleThumbnail(cells, time);
      handleState(tracker.updateScene(detector.scene, time), time);
      continue;
    }
    if (!Array.isArray(data)) {
      const area = new Uint8Array(inflateRawSync(Buffer.from(data.pixels, 'base64')));
      setStars(starReader.handleArea(data.number, area, time), time);
      continue;
    }
    const sightings = data.flatMap(([text, x, y, width, height]) =>
      catalog.findInText(text).map((card) => ({ card, line: { text, x, y, width, height } })),
    );
    handleState(tracker.update(sightings, detector.scene, time), time);
  }
  return { counted, stars };
}

const allCards = existsSync(new URL(CARD_LIST, folder)) ? read(CARD_LIST) : null;
if (!allCards) console.log(`Without recordings/${CARD_LIST}, only the expected cards are known.`);
const names = readdirSync(folder).filter((name) => name.endsWith('.json') && name !== CARD_LIST);

for (const name of names) {
  const { setup, expected, stars: expectedStars, reads } = read(name);
  if (!['stable', 'unstable'].includes(setup)) throw new Error(`${name} has no valid setup`);
  const cards = allCards ?? expected.map((number) => ({ number, name: number }));
  const { counted, stars } = replay(reads, new CardCatalog(cards));
  const wrong = expected.findIndex((number, index) => number !== counted[index]);
  const isCorrect = wrong < 0 && counted.length === expected.length;
  console.log(
    `${isCorrect ? 'PASS' : 'FAIL'} ${name} (${setup}): ${counted.length} of ${expected.length}`,
  );
  if (expectedStars) checkStars(expected, expectedStars, stars);
  if (isCorrect) continue;
  const first = wrong < 0 ? expected.length : wrong;
  console.log(`  first difference at card ${first + 1}:`);
  console.log(`  expected ${expected.slice(first, first + 5).join(' ') || '(nothing)'}`);
  console.log(`  counted  ${counted.slice(first, first + 5).join(' ') || '(nothing)'}`);
  process.exitCode = 1;
}

/** Cards without stars don't need to be certain, as they are shown without any until then. */
function checkStars(expected, expectedStars, stars) {
  const problems = expectedStars.flatMap((count, index) => {
    const found = stars[index] ?? { count: 0, delay: 0 };
    const card = `  card ${index + 1}, ${expected[index]}:`;
    if (found.count !== count) return [`${card} expected ${count} stars, found ${found.count}`];
    const isLate = count !== 0 && found.delay > MAX_STARS_DELAY_MS;
    return isLate ? [`${card} stars only known after ${found.delay} ms`] : [];
  });
  const delays = expectedStars.flatMap((count, index) =>
    count !== 0 && stars[index] ? [stars[index].delay] : [],
  );
  console.log(
    `${problems.length === 0 ? 'PASS' : 'FAIL'} its stars, known up to ${Math.max(...delays)} ms after the card`,
  );
  problems.forEach((problem) => console.log(problem));
  if (problems.length > 0) process.exitCode = 1;
}

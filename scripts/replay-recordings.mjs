/**
 * Replays recorded scanning sessions through the real card detection and
 * compares the result with the cards that were actually placed.
 *
 * Recordings are personal and not committed. The recordings folder contains:
 * - card-list.json: all known cards, as [{ number, name }]
 * - any other .json file: { expected: [card number], reads: [[time, data]] },
 *   where data is a thumbnail in hexadecimal or [[text, x, y, width, height]].
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';

import { CardCatalog } from '../src/cards/CardCatalog.ts';
import { CardTracker } from '../src/scanner/CardTracker.ts';
import { PlacementDetector } from '../src/scanner/PlacementDetector.ts';

const CARD_LIST = 'card-list.json';
const folder = new URL('../recordings/', import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, folder), 'utf8'));

function replay(reads, catalog) {
  const tracker = new CardTracker();
  const detector = new PlacementDetector();
  const counted = [];
  for (const [time, data] of reads) {
    if (typeof data === 'string') {
      const cells = data.match(/../g).map((value) => parseInt(value, 16));
      detector.update(cells, time);
      continue;
    }
    const sightings = data.flatMap(([text, x, y, width, height]) =>
      catalog.findInText(text).map((card) => ({ card, line: { text, x, y, width, height } })),
    );
    const state = tracker.update(sightings, detector.scene, time);
    // The card may still be corrected after it was counted.
    if (state.card) counted[state.scanCount - 1] = state.card.number;
  }
  return counted;
}

if (!existsSync(new URL(CARD_LIST, folder))) {
  console.log(`No recordings to replay: recordings/${CARD_LIST} is missing.`);
  process.exit(1);
}
const catalog = new CardCatalog(read(CARD_LIST));
const names = readdirSync(folder).filter((name) => name.endsWith('.json') && name !== CARD_LIST);

for (const name of names) {
  const { expected, reads } = read(name);
  const counted = replay(reads, catalog);
  const wrong = expected.findIndex((number, index) => number !== counted[index]);
  const isCorrect = wrong < 0 && counted.length === expected.length;
  console.log(`${isCorrect ? 'PASS' : 'FAIL'} ${name}: ${counted.length} of ${expected.length}`);
  if (isCorrect) continue;
  const first = wrong < 0 ? expected.length : wrong;
  console.log(`  first difference at card ${first + 1}:`);
  console.log(`  expected ${expected.slice(first, first + 5).join(' ') || '(nothing)'}`);
  console.log(`  counted  ${counted.slice(first, first + 5).join(' ') || '(nothing)'}`);
  process.exitCode = 1;
}

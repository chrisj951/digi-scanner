import { CardCatalog } from '../cards/CardCatalog';
import type { Stars } from '../cards/types';
import { AreaReader } from './AreaReader';
import { starMark } from './marks';
import type { StarArea } from './readStarArea';

const mockCountStars = jest.fn();
jest.mock('./countStars', () => ({ countStars: (area: StarArea) => mockCountStars(area) }));

const agumon = { number: 'BT1-010', name: 'Agumon' };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };

/** What an area reads as if its stars can't be told. */
const UNKNOWN = 9;

let reader: AreaReader<Stars>;
let now: number;

beforeEach(() => {
  reader = new AreaReader(new CardCatalog([agumon, gabumon]), starMark);
  now = 0;
  mockCountStars
    .mockReset()
    .mockImplementation(([stars]: StarArea) => (stars === UNKNOWN ? null : stars));
});

/** Shows a number with each of these stars, 100 ms apart, and returns what is reported. */
const show = (text: string, ...stars: number[]) =>
  stars.map((count) => {
    now += 100;
    reader.handleThumbnail(Array(192).fill(0), now);
    return reader.handleArea(text, Uint8Array.of(count), now);
  });

/** Moves something through the picture, while a number is still read. */
const move = (text: string, stars: number) => {
  for (const brightness of [200, 0, 200]) {
    now += 100;
    reader.handleThumbnail(
      Array.from({ length: 192 }, (_, i) => (i % 3 ? 0 : brightness)),
      now,
    );
    reader.handleArea(text, Uint8Array.of(stars), now);
  }
};

const scan = (card: typeof agumon | null, scanCount: number) =>
  reader.handleCard(card, scanCount, now);

test('knows the stars as soon as a card is scanned', () => {
  show('BT1-O10', 1, 1, 1, 1);
  expect(mockCountStars).not.toHaveBeenCalled();
  expect(scan(agumon, 1)).toBe(1);

  // Nothing is left to find out, so it doesn't look at the picture anymore.
  expect(show('BT1-010', 1, 1, 1)).toEqual([null, null, null]);
  expect(mockCountStars).toHaveBeenCalledTimes(2);
});

test('keeps reading until it is certain', () => {
  expect(scan(agumon, 1)).toBeNull();
  expect(show('BT1-010', 1, UNKNOWN, 2, 0, 2)).toEqual([null, null, null, null, 2]);
});

test('needs more reads to be sure that there are no stars', () => {
  scan(agumon, 1);
  expect(show('BT1-010', 0, 0, 0, 0, 0)).toEqual([null, null, null, null, 0]);
});

test('knows "SP" after as many reads as stars', () => {
  mockCountStars.mockReturnValue('SP');
  scan(agumon, 1);
  expect(show('BT1-010', 0, 0, 0)).toEqual([null, 'SP', null]);
});

test('gives up on cards without anything to read', () => {
  scan(agumon, 1);
  show('BT1-010', ...Array(30).fill(UNKNOWN));
  expect(mockCountStars).toHaveBeenCalledTimes(20);
  scan(agumon, 2);
  expect(show('BT1-010', 1, 1)).toEqual([null, 1]);
});

test('uses what was seen of a new card while it still moved', () => {
  scan(agumon, 1);
  show('BT1-010', 0, 0, 0, 0, 0);
  move('BT1-029', 1);
  expect(scan(gabumon, 2)).toBe(1);
});

test('tells apart copies of a card with other stars', () => {
  show('BT1-010', 1, 1, 1);
  expect(scan(agumon, 1)).toBe(1);
  move('BT1-010', 1);
  show('BT1-010', 1);
  show('BT1-010', 2, 2, 2);
  expect(scan(agumon, 2)).toBe(2);
});

test('starts again when a card was corrected, but not when it is back in view', () => {
  scan(agumon, 1);
  show('BT1-010', 2);
  scan(null, 1);
  expect(show('BT1-010', 2)).toEqual([null]);
  expect(scan(agumon, 1)).toBeNull();
  show('BT1-029', 1, 1);
  expect(scan(gabumon, 1)).toBe(1);
});

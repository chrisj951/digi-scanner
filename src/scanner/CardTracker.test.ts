import { CardCatalog } from '../cards/CardCatalog';
import type { Card } from '../cards/types';
import { CardTracker, type ScanState } from './CardTracker';
import stackOfNineteen from './fixtures/stackOfNineteen.json';
import stackOfSeven from './fixtures/stackOfSeven.json';
import { PlacementDetector, type Scene } from './PlacementDetector';
import type { Sighting } from './types';

const agumon: Card = { number: 'BT1-010', name: 'Agumon' };
const gabumon: Card = { number: 'BT1-029', name: 'Gabumon' };
const patamon: Card = { number: 'BT1-048', name: 'Patamon' };

const READ_MS = 100;

let tracker: CardTracker;
let now: number;
let still: Scene['still'];
let isMoving: boolean;
let placements: number;

beforeEach(() => {
  tracker = new CardTracker();
  now = 0;
  still = { since: 0, until: 0 };
  isMoving = false;
  placements = 0;
});

const at = (card: Card, x = 500): Sighting => ({
  card,
  line: { text: card.number, x, y: 800, width: 60, height: 10 },
});

/** Simulates reading these cards, one read at a time. */
function read(sightings: Sighting[], times = 1): ScanState {
  let state!: ScanState;
  for (let i = 0; i < times; i++) {
    now += READ_MS;
    if (still && !isMoving) still = { ...still, until: now };
    state = tracker.update(sightings, { still, placements }, now);
  }
  return state;
}

/** Simulates a card sliding in while these cards are readable. */
function place(...readable: Sighting[]) {
  isMoving = true;
  read(readable, 5);
  isMoving = false;
  still = { since: now, until: now };
  placements += 1;
  // Text recognition still reports what it saw during the movement.
  read(readable);
}

describe('a placed card', () => {
  test('is counted at the first read once it lies still', () => {
    place();
    expect(read([at(agumon)])).toEqual({ card: agumon, scanCount: 1 });
    expect(read([at(agumon)], 100)).toEqual({ card: agumon, scanCount: 1 });
  });

  test('is counted when it is identical to the previous one', () => {
    for (let count = 1; count <= 5; count++) {
      place(at(agumon));
      expect(read([at(agumon)], 2)).toEqual({ card: agumon, scanCount: count });
    }
  });

  test('does not make the card below count again', () => {
    place();
    read([at(agumon)], 5);
    place(at(agumon));
    expect(read([at(gabumon)], 5)).toEqual({ card: gabumon, scanCount: 2 });
  });

  test('is told apart from the card below when both numbers are visible', () => {
    place();
    read([at(agumon)], 5);
    place(at(agumon));
    expect(read([at(agumon), at(gabumon, 550)], 5)).toEqual({ card: gabumon, scanCount: 2 });
  });

  test('is taken for a copy of the nearest card, not of a neighbor', () => {
    place();
    read([at(agumon), at(gabumon, 1500)], 5);
    place(at(agumon));
    expect(read([at(gabumon, 1500), at(agumon, 510)], 5)).toEqual({ card: agumon, scanCount: 2 });
  });

  test('is counted once its number becomes readable', () => {
    place();
    expect(read([], 30).scanCount).toBe(0);
    expect(read([at(agumon)]).scanCount).toBe(1);
  });

  test('is counted when its number is read just as the next card arrives', () => {
    place();
    read([]);
    isMoving = true;
    expect(read([at(agumon)])).toEqual({ card: agumon, scanCount: 1 });
  });

  test('is not counted from what is read later in the next movement', () => {
    place();
    isMoving = true;
    read([], 3);
    expect(read([at(agumon)], 5).scanCount).toBe(0);
  });

  test('is corrected without counting twice if the first read was wrong', () => {
    place();
    expect(read([at(patamon)]).card).toEqual(patamon);
    expect(read([at(agumon)], 20)).toEqual({ card: agumon, scanCount: 1 });
  });
});

describe('without a card being placed', () => {
  test('nothing is counted while the picture moves', () => {
    still = null;
    expect(read([at(agumon)], 50)).toEqual({ card: null, scanCount: 0 });
  });

  test('a card that was already in view is counted once', () => {
    expect(read([at(agumon)], 50)).toEqual({ card: agumon, scanCount: 1 });
  });

  test('a brief misread is not counted', () => {
    place();
    read([at(agumon)], 5);
    read([at(gabumon)], 5);
    expect(read([at(agumon)], 5)).toEqual({ card: agumon, scanCount: 1 });
  });

  test('a new number is counted once it is certain', () => {
    place();
    read([at(agumon)], 5);
    expect(read([at(gabumon)], 12)).toEqual({ card: gabumon, scanCount: 2 });
  });

  test('a neighbor is not counted when the current card becomes unreadable', () => {
    place();
    read([at(agumon), at(gabumon, 1500)], 5);
    expect(read([at(gabumon, 1500)], 50).scanCount).toBe(1);
  });

  test('a card that is no longer readable stops being displayed', () => {
    place();
    read([at(agumon)], 5);
    expect(read([], 15)).toEqual({ card: agumon, scanCount: 1 });
    expect(read([], 1)).toEqual({ card: null, scanCount: 1 });
  });
});

/** Runs a recorded session of real cards; returns the numbers of the cards counted. */
function replay(session: { reads: unknown }, cardNumbers: string[]): string[] {
  const catalog = new CardCatalog(cardNumbers.map((number) => ({ number, name: number })));
  const detector = new PlacementDetector();
  const counted: string[] = [];

  // Each entry is a time with either a thumbnail in hexadecimal or the numbers read.
  const recording = session.reads as [
    number,
    string | [string, number, number, number, number][],
  ][];
  for (const [time, data] of recording) {
    if (typeof data === 'string') {
      const thumbnail = data.match(/../g)!.map((value) => parseInt(value, 16));
      detector.update(thumbnail, time);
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

const SEVEN = ['EX3-057', 'BT23-095', 'BT7-107', 'BT23-015', 'BT8-072', 'BT8-072', 'BT8-072'];
const NINETEEN = [
  ...SEVEN,
  ...['ST16-14', 'BT11-105', 'BT12-001', 'BT7-001', 'BT7-001', 'BT12-001'],
  ...['BT14-018', 'BT14-018', 'ST17-06', 'ST17-06', 'EX3-057', 'BT2-039'],
];

test.each([
  ['with three identical cards in a row', stackOfSeven, SEVEN],
  ['with a card that never lies completely still', stackOfNineteen, NINETEEN],
])('counts a real stack %s', (_description, session, cards) => {
  expect(replay(session, [...new Set(cards)])).toEqual(cards);
});

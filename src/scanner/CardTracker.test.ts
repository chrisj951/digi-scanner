import { CardCatalog } from '../cards/CardCatalog';
import type { Card } from '../cards/types';
import { CardTracker, type ScanState } from './CardTracker';
import cardSwapReads from './fixtures/cardSwapReads.json';
import shakySlideReads from './fixtures/shakySlideReads.json';
import type { Sighting, TextLine } from './types';

const agumon: Card = { number: 'BT1-010', name: 'Agumon' };
const gabumon: Card = { number: 'BT1-029', name: 'Gabumon' };

/** Milliseconds between simulated reads. */
const READ_MS = 100;

let tracker: CardTracker;
let now: number;

beforeEach(() => {
  tracker = new CardTracker();
  now = 0;
});

type Placement = {
  card: Card;
  /** The number as recognized, if it differs from the card's own. */
  misreadAs?: Card;
  /** Position of the card number. Its text is 10 tall, so a card is about 400 wide. */
  x?: number;
  y?: number;
  numberHidden?: boolean;
  textHidden?: boolean;
};

/** Simulates reading the given cards, one read at a time. */
function read(placements: Placement[], times = 1, extraLines: TextLine[] = []): ScanState {
  const lines = [...extraLines];
  const sightings: Sighting[] = [];
  for (const { card, misreadAs, x = 500, y = 800, numberHidden, textHidden } of placements) {
    if (!textHidden) {
      lines.push(
        { text: card.name, x: x - 200, y: y - 40, width: 150, height: 30 },
        { text: `${card.name} effect text`, x: x - 150, y: y - 150, width: 300, height: 12 },
        { text: 'Lv3', x: x - 300, y: y - 300, width: 30, height: 12 },
      );
    }
    if (!numberHidden) {
      const numbered = misreadAs ?? card;
      const line = { text: numbered.number, x, y, width: 60, height: 10 };
      lines.push(line);
      sightings.push({ card: numbered, line });
    }
  }
  let state!: ScanState;
  for (let i = 0; i < times; i++) {
    now += READ_MS;
    state = tracker.update(lines, sightings, now);
  }
  return state;
}

describe('one card', () => {
  test('is counted after two matching reads', () => {
    expect(read([{ card: agumon }])).toEqual({ card: null, scanCount: 0 });
    expect(read([{ card: agumon }])).toEqual({ card: agumon, scanCount: 1 });
  });

  test('is counted once however long it stays', () => {
    expect(read([{ card: agumon }], 100).scanCount).toBe(1);
  });

  test('is not counted when reads are interrupted', () => {
    read([{ card: agumon }]);
    read([]);
    expect(read([{ card: agumon }])).toEqual({ card: null, scanCount: 0 });
  });

  test('is not counted until it stops moving', () => {
    read([{ card: agumon, x: 100 }]);
    expect(read([{ card: agumon, x: 300 }]).scanCount).toBe(0);
    expect(read([{ card: agumon, x: 310 }]).scanCount).toBe(1);
  });

  test('is counted once when it is still sliding into place', () => {
    read([{ card: agumon, y: 1200 }], 2);
    expect(read([{ card: agumon, y: 800 }], 20).scanCount).toBe(1);
  });

  test('is followed as the camera drifts', () => {
    for (let x = 100; x <= 900; x += 60) read([{ card: agumon, x }]);
    expect(read([{ card: agumon, x: 900 }]).scanCount).toBe(1);
  });

  test('survives a brief unreadable moment', () => {
    read([{ card: agumon }], 5);
    read([], 3);
    expect(read([{ card: agumon }], 5)).toEqual({ card: agumon, scanCount: 1 });
  });

  test('survives glare that hides only the number', () => {
    read([{ card: agumon }], 5);
    read([{ card: agumon, numberHidden: true }], 15);
    expect(read([{ card: agumon }], 5)).toEqual({ card: agumon, scanCount: 1 });
  });

  test('stops being displayed after it leaves, keeping the count', () => {
    read([{ card: agumon }], 5);
    expect(read([], 15)).toEqual({ card: agumon, scanCount: 1 });
    expect(read([], 1)).toEqual({ card: null, scanCount: 1 });
  });
});

describe('a different card', () => {
  test('is counted when it replaces the previous one', () => {
    read([{ card: agumon }], 5);
    expect(read([{ card: gabumon }])).toEqual({ card: agumon, scanCount: 1 });
    expect(read([{ card: gabumon }])).toEqual({ card: gabumon, scanCount: 2 });
  });

  test('is not counted from a single misread', () => {
    read([{ card: agumon }], 5);
    read([{ card: gabumon }]);
    expect(read([{ card: agumon }], 5)).toEqual({ card: agumon, scanCount: 1 });
  });

  test('is not counted when repeatedly misread from an unchanged card', () => {
    read([{ card: agumon }], 5);
    read([{ card: agumon, misreadAs: gabumon }], 8);
    expect(read([{ card: agumon }], 5)).toEqual({ card: agumon, scanCount: 1 });
  });

  test('is counted when only its number differs, once that is certain', () => {
    read([{ card: agumon }], 5);
    const state = read([{ card: agumon, misreadAs: gabumon }], 11);
    expect(state).toEqual({ card: gabumon, scanCount: 2 });
  });

  test('is ignored while lying next to the current card', () => {
    read([{ card: agumon }], 5);
    const neighbor = { card: gabumon, x: 1000 };
    read([{ card: agumon }, neighbor], 5);
    expect(read([{ card: agumon, numberHidden: true }, neighbor], 5)).toEqual({
      card: agumon,
      scanCount: 1,
    });
  });
});

describe('an identical card', () => {
  test('is counted after the previous one is taken away', () => {
    read([{ card: agumon }], 5);
    read([], 5);
    expect(read([{ card: agumon }], 2)).toEqual({ card: agumon, scanCount: 2 });
  });

  test('is counted when slid on top, covering the previous one', () => {
    read([{ card: agumon }], 5);
    read([{ card: agumon, y: 1300, numberHidden: true }]);
    read([{ card: agumon, y: 1100 }]);
    read([{ card: agumon, y: 950 }]);
    expect(read([{ card: agumon }], 5)).toEqual({ card: agumon, scanCount: 2 });
  });

  test('is counted when it lands without the first ever being unreadable', () => {
    read([{ card: agumon }], 10);
    read([{ card: agumon }, { card: agumon, y: 1300, numberHidden: true }]);
    expect(read([{ card: agumon }], 20)).toEqual({ card: agumon, scanCount: 2 });
  });

  test('is counted when the camera moves to a copy alongside', () => {
    read([{ card: agumon }], 5);
    read([{ card: agumon }, { card: agumon, x: 950 }], 5);
    expect(read([{ card: agumon, x: 900 }], 5).scanCount).toBe(2);
  });

  test('is not counted while the current card is still in view', () => {
    read([{ card: agumon }], 5);
    const copy = { card: agumon, x: 950 };
    read([{ card: agumon }, copy], 5);
    expect(read([{ card: agumon, numberHidden: true }, copy], 5).scanCount).toBe(1);
  });

  test('is counted each time in a stack of copies', () => {
    let state!: ScanState;
    for (let i = 0; i < 10; i++) {
      state = read([{ card: agumon }], 5);
      read([], 5);
    }
    expect(state.scanCount).toBe(10);
  });
});

describe('text that is not on the card', () => {
  const playmat = (y: number) => [{ text: 'PLAYMAT TITLE', x: 500, y, width: 400, height: 30 }];

  test('does not hide that a card left', () => {
    read([{ card: agumon }], 5, playmat(1000));
    read([], 5, playmat(1000));
    expect(read([{ card: agumon }], 2, playmat(1000)).scanCount).toBe(2);
  });

  test('is ignored when it is too far away to be on the card', () => {
    read([{ card: agumon, textHidden: true }], 5, playmat(1300));
    read([], 5, playmat(1300));
    expect(read([{ card: agumon, textHidden: true }], 2, playmat(1300)).scanCount).toBe(2);
  });

  test('cannot stand in for a card forever', () => {
    read([{ card: agumon, textHidden: true }], 5, playmat(1000));
    read([], 30, playmat(1000));
    expect(read([{ card: agumon, textHidden: true }], 2, playmat(1000)).scanCount).toBe(2);
  });
});

/** Runs reads recorded from the real text recognizer; returns the cards counted. */
function replay(recording: unknown): string[] {
  const REPEAT_MS = 250;
  const reads = recording as [number, [string, number, number, number, number][]][];
  const catalog = new CardCatalog([agumon, gabumon]);
  const counted: string[] = [];

  reads.forEach(([start, rawLines], index) => {
    const lines = rawLines.map(([text, x, y, width, height]) => ({ text, x, y, width, height }));
    const sightings = lines.flatMap((line) =>
      catalog.findInText(line.text).map((card) => ({ card, line })),
    );
    // Unchanged reads were left out of the recording, so repeat them here.
    const end = reads[index + 1]?.[0] ?? start;
    for (let time = start; time === start || time < end; time += REPEAT_MS) {
      const state = tracker.update(lines, sightings, time);
      if (state.scanCount > counted.length) counted.push(state.card!.name);
    }
  });
  return counted;
}

describe('recorded sessions', () => {
  test('slow reads: swap for a copy, slide a copy on top, glare, instant switch', () => {
    const onePass = ['Agumon', 'Agumon', 'Agumon', 'Gabumon', 'Agumon'];
    // The recording ends as the third pass reaches Gabumon.
    expect(replay(cardSwapReads)).toEqual([...onePass, ...onePass, ...onePass.slice(0, 3)]);
  });

  test('shaky camera: copies slide in from the side, top and bottom, one lies alongside', () => {
    expect(replay(shakySlideReads)).toEqual(['Agumon', 'Agumon', 'Agumon', 'Gabumon', 'Gabumon']);
  });
});

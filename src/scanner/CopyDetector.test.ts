import { CopyDetector } from './CopyDetector';
import type { TextLine } from './types';

const READ_MS = 100;
const numberLine: TextLine = { text: 'BT1-010 R', x: 500, y: 800, width: 90, height: 10 };
const effect: TextLine = { text: 'Reveal the top 5 cards', x: 350, y: 650, width: 300, height: 12 };
const label: TextLine = { text: 'Rare', x: 300, y: 800, width: 60, height: 10 };
const traits: TextLine = { text: 'Rookie | Vaccine', x: 300, y: 830, width: 160, height: 10 };
const card = [numberLine, effect, label, traits];

let detector: CopyDetector;
let now: number;

beforeEach(() => {
  detector = new CopyDetector();
  now = 0;
});

const moved = (line: TextLine, x: number, y: number) => ({ ...line, x: line.x + x, y: line.y + y });

/** Reads the card along with any extra lines; returns whether a copy landed. */
function read(extra: TextLine[] = [], times = 1): boolean {
  let landed = false;
  for (let i = 0; i < times; i++) {
    now += READ_MS;
    landed = detector.update(numberLine, true, [...card, ...extra], now) || landed;
  }
  return landed;
}

test('reports nothing for a card on its own', () => {
  expect(read([], 20)).toBe(false);
});

test.each([
  ['below', 0, 400],
  ['above', 0, -400],
  ['the side', 400, 0],
])('reports a copy arriving from %s once it has landed', (_from, x, y) => {
  read([moved(effect, x, y)]);
  read([moved(effect, x / 2, y / 2)]);
  expect(read()).toBe(false);
  expect(read()).toBe(true);
});

test('reports a copy that arrives slowly', () => {
  for (let y = 600; y > 100; y -= 20) expect(read([moved(effect, 0, y)])).toBe(false);
  expect(read([], 2)).toBe(true);
});

test('waits while the copy is only briefly unreadable', () => {
  read([moved(effect, 0, 400)]);
  read();
  read([moved(effect, 0, 400)]);
  expect(read()).toBe(false);
});

test('ignores a copy that lies next to the card, even when it flickers', () => {
  const neighbor = [moved(effect, 450, 0)];
  read(neighbor, 12);
  expect(read([], 5)).toBe(false);
  read(neighbor);
  expect(read([], 5)).toBe(false);
});

test('ignores repeated text that was there from the start', () => {
  const neighbor = moved(effect, 450, 0);
  detector.learn(numberLine, [...card, neighbor]);
  read([neighbor]);
  expect(read([], 5)).toBe(false);
});

test('ignores short text, which a card may repeat', () => {
  read([moved(label, 0, 400)]);
  expect(read([], 5)).toBe(false);
});

/** The visible start of a line whose end is covered. */
const cutOff = (line: TextLine, length: number, x: number, y: number): TextLine => {
  const width = (line.width * length) / line.text.length;
  const left = line.x - line.width / 2 + x;
  return { ...line, text: line.text.slice(0, length), x: left + width / 2, y: line.y + y, width };
};

test('reports a partly visible copy when two lines agree on its position', () => {
  read([cutOff(effect, 10, 80, 0), cutOff(traits, 9, 80, 0)]);
  expect(read([], 2)).toBe(true);
});

test('ignores partial matches that do not agree', () => {
  read([cutOff(effect, 10, 80, 0), cutOff(traits, 9, 0, 200)]);
  expect(read([], 5)).toBe(false);
});

test('waits for the number to be visible before reporting a landing', () => {
  read([moved(effect, 0, 400)]);
  for (let i = 0; i < 5; i++) {
    expect(detector.update(numberLine, false, [effect, traits], now)).toBe(false);
  }
  expect(read([], 2)).toBe(true);
});

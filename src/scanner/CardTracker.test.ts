import { CardTracker } from './CardTracker';

const agumon = { number: 'BT1-010', name: 'Agumon' };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };

let tracker: CardTracker;

function showAgumon() {
  tracker.update([agumon], 0);
  tracker.update([agumon], 250);
}

beforeEach(() => {
  tracker = new CardTracker();
});

test('needs two matching reads before reporting a card', () => {
  expect(tracker.update([agumon], 0)).toBeNull();
  expect(tracker.update([agumon], 250)).toBe(agumon);
});

test('does not confirm reads that were interrupted', () => {
  tracker.update([agumon], 0);
  tracker.update([], 250);
  expect(tracker.update([agumon], 500)).toBeNull();
});

test('keeps the card through brief misreads, then clears it', () => {
  showAgumon();
  expect(tracker.update([], 1000)).toBe(agumon);
  expect(tracker.update([gabumon], 1250)).toBe(agumon);
  expect(tracker.update([], 2000)).toBeNull();
});

test('switches when a new card is read twice', () => {
  showAgumon();
  expect(tracker.update([gabumon], 500)).toBe(agumon);
  expect(tracker.update([gabumon], 750)).toBe(gabumon);
});

test('stays on the current card while several are in view', () => {
  showAgumon();
  tracker.update([gabumon, agumon], 500);
  expect(tracker.update([gabumon, agumon], 750)).toBe(agumon);
});

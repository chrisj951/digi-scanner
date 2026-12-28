import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CardTracker } from './CardTracker.ts';

const agumon = { number: 'BT1-010', name: 'Agumon' };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };

test('needs two matching reads before reporting a card', () => {
  const tracker = new CardTracker();
  assert.equal(tracker.update([agumon], 0), null);
  assert.equal(tracker.update([agumon], 250), agumon);
});

test('does not confirm reads that were interrupted', () => {
  const tracker = new CardTracker();
  tracker.update([agumon], 0);
  tracker.update([], 250);
  assert.equal(tracker.update([agumon], 500), null);
});

test('keeps the card through brief misreads, then clears it', () => {
  const tracker = new CardTracker();
  tracker.update([agumon], 0);
  tracker.update([agumon], 250);
  assert.equal(tracker.update([], 1000), agumon);
  assert.equal(tracker.update([gabumon], 1250), agumon);
  assert.equal(tracker.update([], 2000), null);
});

test('switches when a new card is read twice', () => {
  const tracker = new CardTracker();
  tracker.update([agumon], 0);
  tracker.update([agumon], 250);
  assert.equal(tracker.update([gabumon], 500), agumon);
  assert.equal(tracker.update([gabumon], 750), gabumon);
});

test('stays on the current card while several are in view', () => {
  const tracker = new CardTracker();
  tracker.update([agumon], 0);
  tracker.update([agumon], 250);
  tracker.update([gabumon, agumon], 500);
  assert.equal(tracker.update([gabumon, agumon], 750), agumon);
});

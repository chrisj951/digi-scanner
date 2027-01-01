import { photoIdOf } from '../cards/cardPhoto';
import type { Card } from '../cards/types';
import { changeCollection, createCollection, type Collection } from './collection';
import {
  arrangeCards,
  countAllOwned,
  countOwned,
  deleteCollection,
  fillCopy,
  findCopySources,
  findFills,
  findPlaces,
  findSpares,
  isTopInDeck,
  recordHeld,
  searchOwned,
  swapArt,
  takeOutOfDeck,
} from './ownership';

const agumon = { number: 'BT1-010', name: 'Agumon' };
const otherArt = { ...agumon, art: 1 };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };
const patamon = { number: 'BT1-048', name: 'Patamon' };
const copies = (count: number, card: Card = agumon): Card[] => Array(count).fill(card);

const box = (...cards: Card[]) => createCollection('box', 'Box', cards);
/** A deck of cards that were added by name. */
const planned = (name: string, at: number, ...cards: Card[]) =>
  createCollection(name, name, cards, true, at);
/** A deck of cards that were scanned into it. */
const scanned = (name: string, ...cards: Card[]) => createCollection(name, name, cards, true);

const sourcesIn = (deck: Collection, ...others: Collection[]) => {
  const sources = findCopySources([...others, deck], deck);
  return deck.scans.map(({ id }) => {
    const source = sources.get(id)!;
    if (source.from === 'otherDeck') return source.deckNames.join();
    return source.from === 'collection' ? source.collectionNames.join() : source.from;
  });
};

test('uses as many copies as there are in collections, and marks the others as unowned', () => {
  const deck = planned('Red', 1, ...copies(4), gabumon);
  expect(sourcesIn(deck, box(...copies(2)))).toEqual([
    'owned',
    'owned',
    'unowned',
    'unowned',
    'unowned',
  ]);
  expect(sourcesIn(deck, box(agumon), createCollection('box2', 'Box 2', [agumon]))).toEqual([
    'owned',
    'owned',
    'unowned',
    'unowned',
    'unowned',
  ]);
});

test('owns the cards that were scanned into a deck, also in data from before this', () => {
  expect(sourcesIn(scanned('Red', agumon, gabumon))).toEqual(['owned', 'owned']);
});

test('the deck that used a card first keeps it, in any order of the decks', () => {
  const first = planned('First', 1, ...copies(4));
  const second = planned('Second', 2, ...copies(4));
  const stack = box(...copies(4));
  for (const others of [
    [stack, first],
    [first, stack],
  ]) {
    expect(sourcesIn(second, ...others)).toEqual(copies(4).map(() => 'First'));
  }
  expect(sourcesIn(first, second, stack)).toEqual(copies(4).map(() => 'owned'));
});

test('marks only as many copies as the other decks have, and the rest as unowned', () => {
  const others = [planned('First', 1, agumon), scanned('Scanned', agumon), box(agumon)];
  expect(sourcesIn(planned('Last', 2, ...copies(3)), ...others)).toEqual([
    'Scanned,First',
    'Scanned,First',
    'unowned',
  ]);
});

test('a later deck gets what earlier ones do not need', () => {
  const first = planned('First', 1, agumon);
  const second = planned('Second', 2, agumon);
  expect(sourcesIn(second, box(agumon), first)).toEqual(['First']);
  const emptied = changeCollection(first, { type: 'removed', scanId: 1 });
  expect(sourcesIn(second, box(agumon), emptied)).toEqual(['owned']);
});

test('uses another art if the same one is not there', () => {
  expect(sourcesIn(planned('Red', 1, otherArt, agumon), box(agumon))).toEqual(['unowned', 'owned']);
  expect(sourcesIn(planned('Red', 1, otherArt, agumon), box(agumon, agumon))).toEqual([
    'otherArt',
    'owned',
  ]);
});

test('a later deck does not take a card because it has the same art', () => {
  const first = planned('First', 1, agumon);
  const second = planned('Second', 2, otherArt);
  expect(sourcesIn(first, box(otherArt), second)).toEqual(['otherArt']);
  expect(sourcesIn(second, box(otherArt), first)).toEqual(['First']);
});

test('a deck keeps its cards when they are moved to a collection, without owning them twice', () => {
  const waiting = planned('Waiting', 1, agumon);
  const deck = scanned('Red', agumon);
  const moved = changeCollection(deck, { type: 'cardsMovedOut', toId: 'box' });
  expect(countOwned([deck], agumon.number).count).toBe(1);
  expect(countOwned([box(agumon), moved], agumon.number).count).toBe(1);
  expect(sourcesIn(moved, box(agumon), waiting)).toEqual(['owned']);
});

describe('a card that is used in a deck', () => {
  const stacks = [box(agumon, agumon, otherArt), createCollection('box2', 'Box 2', [agumon])];
  const show = (places: ReturnType<typeof findPlaces>) =>
    places.map(({ collection, scans }) => `${collection.name}: ${scans.length}`);
  const search = (...collections: Collection[]) =>
    searchOwned(collections, 'agumon').map(({ places }) => show(places));

  test('is found in the deck instead of its collection', () => {
    expect(search(...stacks)).toEqual([['Box: 3', 'Box 2: 1']]);
    expect(search(...stacks, planned('Red', 1, agumon))).toEqual([
      ['Box: 2', 'Box 2: 1', 'Red: 1'],
    ]);
    expect(search(...stacks, planned('Red', 1, ...copies(4)))).toEqual([['Red: 4']]);
  });

  test('is only found if it is owned', () => {
    expect(search(planned('Red', 1, agumon))).toEqual([]);
    expect(search(box(agumon), planned('Red', 1, agumon, agumon))).toEqual([['Red: 1']]);
    expect(search(scanned('Red', agumon), planned('Blue', 1, agumon))).toEqual([['Red: 1']]);
    expect(searchOwned(stacks, 'gabumon')).toEqual([]);
  });

  test('is counted once, together with other arts, and only if it is owned', () => {
    const count = (...collections: Collection[]) =>
      Object.fromEntries(countAllOwned(arrangeCards(collections)));
    expect(count(...stacks)).toEqual({ 'BT1-010': 4 });
    expect(count(...stacks, planned('Red', 1, agumon, gabumon))).toEqual({ 'BT1-010': 4 });
    expect(count(...stacks, scanned('Red', agumon, gabumon))).toEqual({
      'BT1-010': 5,
      'BT1-029': 1,
    });
  });

  test('leaves its collection, where the same art is taken first', () => {
    const red = planned('Red', 1, otherArt);
    const blue = planned('Blue', 2, agumon, agumon, gabumon);
    const { stacks: arranged, inDecks, deckNames } = arrangeCards([...stacks, blue, red]);
    expect(arranged).toEqual([{ ...stacks[0], scans: [] }, stacks[1], blue, red]);
    expect(inDecks!.scans.map(({ id, card }) => [deckNames.get(id), card])).toEqual([
      ['Blue', agumon],
      ['Blue', agumon],
      ['Red', otherArt],
    ]);
  });

  test('leaves the collection that it was taken from, also if that has another art', () => {
    const from = (collectionId: string, ...cards: Card[]) =>
      createCollection('Red', 'Red', cards, true, 1, collectionId);
    const left = (deck: Collection, ...all: Collection[]) =>
      arrangeCards([...all, deck])
        .stacks.slice(0, all.length)
        .map(({ scans }) => scans.length);
    expect(left(from('box2', agumon), ...stacks)).toEqual([3, 0]);
    expect(left(from('box2', otherArt), ...stacks)).toEqual([3, 0]);
    expect(left(from('box2', agumon, agumon), ...stacks)).toEqual([2, 0]);
    expect(left(from('deleted', otherArt), ...stacks)).toEqual([2, 1]);
  });

  test('can be taken from the collections that still have one', () => {
    expect(show(findSpares([...stacks, planned('Red', 1, agumon)], agumon.number))).toEqual([
      'Box: 2',
      'Box 2: 1',
    ]);
    expect(findSpares([scanned('Red', agumon)], agumon.number)).toEqual([]);
  });

  test('is shown with the art that is owned', () => {
    const { inDecks } = arrangeCards([box(agumon), planned('Red', 1, otherArt)]);
    expect(inDecks!.scans.map(({ card }) => card)).toEqual([agumon]);
  });

  test('is in the collection of cards in decks if it was scanned into one', () => {
    const all = [...stacks, scanned('Red', agumon)];
    const { stacks: arranged, inDecks } = arrangeCards(all);
    expect(arranged).toEqual(all);
    expect(inDecks!.scans).toHaveLength(1);
    expect(arrangeCards(stacks)).toEqual({ stacks, inDecks: null, deckNames: new Map() });
  });

  test('is listed with all copies of decks, owned or not', () => {
    const all = [
      box(agumon, gabumon, agumon),
      planned('Red', 1, agumon),
      planned('Blue', 2, ...copies(3)),
    ];
    expect(show(findPlaces(all, agumon.number))).toEqual(['Red: 1', 'Blue: 3']);
    expect(show(findPlaces(all, gabumon.number))).toEqual(['Box: 1']);
    expect(findPlaces(all, 'BT1-048')).toEqual([]);
  });
});

describe('once it is written down which cards lie in decks', () => {
  const from = (name: string, at: number, collectionId: string | undefined, ...cards: Card[]) =>
    createCollection(name, name, cards, true, at, collectionId);
  const scan = (collections: Collection[], id: string, card: Card) =>
    recordHeld(collections).map((collection) =>
      collection.id === id ? changeCollection(collection, { type: 'scanned', card }) : collection,
    );
  /** What is known about the copies in each deck, after everything that is in collections. */
  const show = (collections: Collection[]) =>
    Object.fromEntries(
      collections.map((collection) => [
        collection.name,
        collection.isDeck
          ? sourcesIn(collection, ...collections.filter((other) => other !== collection))
          : arrangeCards(collections)
              .stacks.find(({ id }) => id === collection.id)!
              .scans.map(({ card }) => photoIdOf(card)),
      ]),
    );

  test('nothing changes until a card moves', () => {
    const all = [box(agumon), from('Red', 1, 'box', agumon), scanned('Blue', gabumon)];
    expect(recordHeld(all)).toBe(all);
    const mixed = [box(otherArt), planned('Red', 1, agumon, agumon), scanned('Blue', agumon)];
    expect(show(recordHeld(mixed))).toEqual(show(mixed));
    expect(recordHeld(recordHeld(mixed))).toEqual(recordHeld(mixed));
  });

  test('a new card in a collection stays there, also if a deck misses it', () => {
    const all = scan([box(), planned('Red', 1, agumon, agumon)], 'box', agumon);
    expect(show(all)).toEqual({ Box: ['BT1-010'], Red: ['Box', 'unowned'] });
  });

  test('a deck keeps the card that lies in it, whatever comes to its collection', () => {
    const all = scan([box(otherArt), planned('Red', 1, agumon)], 'box', agumon);
    expect(show(all)).toEqual({ Box: ['BT1-010'], Red: ['otherArt'] });
    expect(recordHeld(all)[1].scans[0]).toMatchObject({ takenFromId: 'box', heldArt: 1 });
  });

  test.each([undefined, 'deleted'])(
    'a later deck does not change which art an earlier one has (taken from: %s)',
    (collectionId) => {
      const all = recordHeld([box(agumon, otherArt), from('Red', 1, collectionId, agumon)]);
      expect(show([...all, from('Blue', 2, 'box', agumon)])).toEqual({
        Box: [],
        Red: ['owned'],
        Blue: ['otherArt'],
      });
    },
  );

  test('another art that is picked for a deck is taken again', () => {
    const all = recordHeld([box(otherArt, agumon), planned('Red', 1, { ...agumon, art: 2 })]);
    expect(all[1].scans[0].heldArt).toBe(1);
    const red = changeCollection(all[1], { type: 'artSwapped', scanIds: [1], art: 0 });
    expect(show([all[0], red])).toEqual({ Box: ['BT1-010_P1'], Red: ['owned'] });
  });

  test('a deleted collection takes its cards out of decks, and no others', () => {
    const all = recordHeld([
      box(agumon),
      createCollection('box2', 'Box 2', [agumon, gabumon]),
      changeCollection(from('Red', 1, 'box2', agumon), { type: 'scanned', card: gabumon }),
      from('Blue', 2, 'box', agumon),
      planned('Green', 3, patamon),
    ]);
    const left = deleteCollection(all, 'box2');
    expect(show(left)).toEqual({
      Box: [],
      Red: ['Blue', 'owned'],
      Blue: ['owned'],
      Green: ['unowned'],
    });
    expect(left[2]).toBe(all[3]);
  });
});

describe('putting a card in a deck that misses it', () => {
  const show = (collections: Collection[], id: string) =>
    sourcesIn(
      collections.find((collection) => collection.id === id)!,
      ...collections.filter((collection) => collection.id !== id),
    );

  test('can use the collections and decks that have one', () => {
    const all = recordHeld([
      box(agumon),
      planned('Red', 1, agumon),
      planned('Blue', 2, agumon, agumon),
      planned('Green', 3, agumon),
    ]).map((collection) =>
      collection.id === 'box'
        ? changeCollection(collection, { type: 'scanned', card: agumon })
        : collection,
    );
    const names = (deckId: string, scanIds: number[]) => {
      const fills = findFills(
        all,
        all.find(({ id }) => id === deckId)!,
        scanIds,
      );
      return fills && [fills.scanId, ...[...fills.places, ...fills.decks].map(({ name }) => name)];
    };
    expect(names('Blue', [1, 2])).toEqual([2, 'Box', 'Red']);
    expect(names('Blue', [1])).toEqual([1, 'Box', 'Red']);
    expect(names('Red', [1])).toBeNull();
  });

  test('leaves another deck with as many copies, of which one misses its card', () => {
    const all = recordHeld([
      box(agumon, agumon),
      planned('Red', 1, agumon, agumon),
      planned('Blue', 2, agumon, gabumon),
    ]);
    const moved = fillCopy(all, 'Blue', 1, { type: 'deck', id: 'Red' }, 9);
    expect(moved[0]).toBe(all[0]);
    expect(show(moved, 'Red').sort()).toEqual(['Blue', 'owned']);
    expect(show(moved, 'Blue')).toEqual(['owned', 'unowned']);
    expect(moved[2].scans[0]).toEqual({ id: 1, card: agumon, plannedAt: 9, takenFromId: 'box' });
    expect(moved[1].scans).toHaveLength(2);
  });

  test('moves a card that was scanned into a deck as it is', () => {
    const all = [scanned('Red', otherArt, gabumon), planned('Blue', 2, agumon)];
    const [red, blue] = fillCopy(recordHeld(all), 'Blue', 1, { type: 'deck', id: 'Red' }, 9);
    expect(red.scans).toEqual([
      { id: 1, card: otherArt, plannedAt: 9, isMissing: true },
      { id: 2, card: gabumon },
    ]);
    expect(blue.scans).toEqual([{ id: 1, card: otherArt }]);
  });

  test('does not change the cards of a third deck', () => {
    const all = recordHeld([
      box(agumon, otherArt),
      planned('Red', 1, otherArt),
      planned('Green', 2, agumon),
      planned('Blue', 3, agumon),
    ]);
    const moved = fillCopy(all, 'Blue', 1, { type: 'deck', id: 'Red' }, 9);
    expect(show(moved, 'Green')).toEqual(['owned']);
    expect(show(moved, 'Blue')).toEqual(['otherArt']);
    expect(show(moved, 'Red')).toEqual(['Green,Blue']);
  });

  test('can use a new card, which lies in the deck from then on', () => {
    const [blue] = fillCopy(
      recordHeld([planned('Blue', 1, agumon)]),
      'Blue',
      1,
      { type: 'new' },
      9,
    );
    expect(blue.scans).toEqual([{ id: 1, card: agumon }]);
    expect(countOwned([blue], agumon.number).count).toBe(1);
  });
});

describe('taking cards out of a deck', () => {
  const red = createCollection('Red', 'Red', [agumon, agumon], true, 1, 'box');
  const all = [box(agumon, gabumon), createCollection('box2', 'Box 2', [gabumon]), red];
  const cardsAfter = (...options: Parameters<typeof takeOutOfDeck>) =>
    takeOutOfDeck(...options).map(({ scans }) => scans.map(({ card }) => card));

  test('puts only the owned ones on top of a collection', () => {
    const onTop = (collectionId: string) => ({ type: 'onTop', collectionId }) as const;
    expect(cardsAfter(all, 'Red', [1, 2], onTop('box2'))).toEqual([
      [gabumon],
      [gabumon, agumon],
      [],
    ]);
    expect(cardsAfter(all, 'Red', [1], onTop('box'))).toEqual([
      [gabumon, agumon],
      [gabumon],
      [agumon],
    ]);
    expect(cardsAfter(all, 'Red', [2], onTop('box2'))).toEqual([
      [agumon, gabumon],
      [gabumon],
      [agumon],
    ]);
  });

  test('keeps the art that is owned, and cards that were scanned into the deck', () => {
    const deck = scanned('Blue', gabumon);
    const mixed = changeCollection(deck, { type: 'scanned', card: agumon, plannedAt: 1 });
    const stacks = [box(otherArt), mixed];
    const onTop = { type: 'onTop', collectionId: 'box' } as const;
    expect(cardsAfter(stacks, 'Blue', [1, 2], onTop)).toEqual([[gabumon, otherArt], []]);
  });

  test('can remove them everywhere', () => {
    expect(cardsAfter(all, 'Red', [1, 2], { type: 'nowhere' })).toEqual([[gabumon], [gabumon], []]);
  });
});

test('counts the owned copies, and those in other decks', () => {
  const all = [box(...copies(3), gabumon), planned('Red', 1, agumon), scanned('Blue', agumon)];
  expect(countOwned(all, agumon.number)).toEqual({
    count: 4,
    inOtherDecks: 2,
    deckNames: ['Blue', 'Red'],
  });
  expect(countOwned(all, agumon.number, 'Red')).toEqual({
    count: 4,
    inOtherDecks: 1,
    deckNames: ['Blue'],
  });
  expect(countOwned(all, 'BT1-048')).toEqual({ count: 0, inOtherDecks: 0, deckNames: [] });
});

test('swaps only as many copies for cards in the collection as it has in that art', () => {
  const deck = createCollection('Red', 'Red', [agumon, agumon], true, 1, 'box');
  const all = recordHeld([box(agumon, agumon, otherArt), deck]);
  const swapped = swapArt(all, 'Red', { type: 'artSwapped', scanIds: [1, 2], art: 1 });
  expect(sourcesIn(swapped[1], swapped[0])).toEqual(['owned', 'otherArt']);
  expect(arrangeCards(swapped).stacks[0].scans.map(({ card }) => card)).toEqual([agumon]);
  expect(recordHeld(swapped)).toBe(swapped);
});

test('knows when the saved card on top is in a deck, so that the camera sees another one', () => {
  const red = createCollection('Red', 'Red', [otherArt], true, 1, 'box');
  expect(isTopInDeck([box(agumon, otherArt), red], 'box')).toBe(true);
  expect(isTopInDeck([box(otherArt, agumon), red], 'box')).toBe(false);
  expect(isTopInDeck([box(), red], 'box')).toBe(false);
  expect(isTopInDeck([box(otherArt), red], 'Red')).toBe(false);
});

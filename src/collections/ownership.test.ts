import type { Card } from '../cards/types';
import { changeCollection, createCollection, type Collection } from './collection';
import {
  arrangeCards,
  countOwned,
  findCopySources,
  findInOtherDecks,
  findPlaces,
  findSpares,
  moveToDeck,
  pickCopyToMove,
  planMove,
  searchOwned,
  takeOutOfDeck,
} from './ownership';

const agumon = { number: 'BT1-010', name: 'Agumon' };
const otherArt = { ...agumon, art: 1 };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };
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
    return source.from === 'otherDeck' ? source.deckNames.join() : source.from;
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

test('frees a card for the next deck once it is removed', () => {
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

describe('moving a card from another deck', () => {
  const move = (collections: Collection[], card: Card) => {
    const [{ deck, cards }] = findInOtherDecks(collections, 'Blue', card.number);
    const moved = pickCopyToMove(cards, card);
    const planned = planMove(card, deck, moved);
    return collections.map((collection) => {
      if (collection.id === deck.id) {
        return changeCollection(collection, { type: 'movedOut', scanId: moved.scanId, now: 9 });
      }
      return collection.id === 'Blue'
        ? changeCollection(collection, { type: 'scanned', ...planned })
        : collection;
    });
  };

  test('gives it to that deck, and not to other copies that wait for one', () => {
    const all = [box(agumon), planned('Red', 1, agumon, agumon), planned('Blue', 2)];
    const [stack, red, blue] = move(all, otherArt);
    expect(sourcesIn(blue, stack, red)).toEqual(['otherArt']);
    expect(blue.scans[0]).toEqual({ id: 1, card: otherArt, plannedAt: 0, takenFromId: 'box' });
    expect(sourcesIn(red, stack, blue)).toEqual(['unowned', 'Blue']);
  });

  test('moves a card that was scanned into a deck as it is', () => {
    const [red, blue] = move([scanned('Red', otherArt), planned('Blue', 2)], agumon);
    expect(red.scans).toEqual([{ id: 1, card: otherArt, plannedAt: 9 }]);
    expect(blue.scans).toEqual([{ id: 1, card: otherArt }]);
    expect(sourcesIn(red, blue)).toEqual(['Blue']);
  });

  test('gives it to that deck if the other one has an earlier copy without a card', () => {
    const early = planned('Red', 1, agumon);
    const late = changeCollection(early, { type: 'scanned', card: otherArt, plannedAt: 5 });
    const green = planned('Green', 2, agumon);
    const all = [box(otherArt, otherArt), late, planned('Blue', 3), green];
    const [stack, red, blue, greenAfter] = move(all, otherArt);
    expect(sourcesIn(red, stack, blue, greenAfter)).toEqual(['Blue,Green', 'Blue,Green']);
    expect(sourcesIn(blue, stack, red, greenAfter)).toEqual(['owned']);
    expect(sourcesIn(greenAfter, stack, red, blue)).toEqual(['otherArt']);
  });

  test('is only possible from other decks that have an owned one', () => {
    const all = [box(agumon), planned('Red', 1, agumon), planned('Green', 2, agumon)];
    const names = (deckId: string) =>
      findInOtherDecks(all, deckId, agumon.number).map(({ deck }) => deck.name);
    expect(names('Green')).toEqual(['Red']);
    expect(names('Red')).toEqual([]);
  });
});

describe('moving a card to a copy that waits for it', () => {
  test('leaves the other deck with as many copies, of which one is in another deck', () => {
    const all = [
      box(agumon, agumon),
      planned('Red', 1, agumon, agumon),
      planned('Blue', 2, agumon),
    ];
    const [stack, red, blue] = moveToDeck(all, 'Blue', 1, 'Red', 9);
    expect(sourcesIn(red, stack, blue).sort()).toEqual(['Blue', 'owned']);
    expect(sourcesIn(blue, stack, red)).toEqual(['owned']);
  });

  test('keeps the place of that copy', () => {
    const all = [box(agumon), planned('Red', 1, agumon), planned('Blue', 2, agumon, gabumon)];
    const [stack, red, blue] = moveToDeck(all, 'Blue', 1, 'Red', 9);
    expect(stack).toBe(all[0]);
    expect(red.scans).toEqual([{ id: 1, card: agumon, plannedAt: 9 }]);
    expect(sourcesIn(red, stack, blue)).toEqual(['Blue']);
    expect(blue.scans).toEqual([
      { id: 1, card: agumon, plannedAt: 0, takenFromId: 'box' },
      all[2].scans[1],
    ]);
    expect(sourcesIn(blue, stack, red)).toEqual(['owned', 'unowned']);
  });

  test('moves a card that was scanned into a deck as it is', () => {
    const all = [scanned('Red', otherArt, gabumon), planned('Blue', 2, agumon)];
    const [red, blue] = moveToDeck(all, 'Blue', 1, 'Red', 9);
    expect(red.scans).toEqual([
      { id: 1, card: otherArt, plannedAt: 9 },
      { id: 2, card: gabumon },
    ]);
    expect(blue.scans).toEqual([{ id: 1, card: otherArt }]);
  });

  test('does not leave it to an earlier copy in the other deck, nor take it from a third', () => {
    const early = planned('Red', 1, agumon);
    const red = changeCollection(early, { type: 'scanned', card: otherArt, plannedAt: 5 });
    const green = planned('Green', 2, agumon);
    const all = [box(otherArt, otherArt), red, green, planned('Blue', 3, otherArt)];
    // Red and Green get one each. That of Red is for its later copy, because of the art.
    expect(sourcesIn(red, all[0], green, all[3])).toEqual(['Green', 'owned']);
    const [stack, redAfter, greenAfter, blue] = moveToDeck(all, 'Blue', 1, 'Red', 9);
    expect(sourcesIn(redAfter, stack, greenAfter, blue)).toEqual(['Blue,Green', 'Blue,Green']);
    expect(sourcesIn(blue, stack, redAfter, greenAfter)).toEqual(['owned']);
    expect(sourcesIn(greenAfter, stack, redAfter, blue)).toEqual(['otherArt']);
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

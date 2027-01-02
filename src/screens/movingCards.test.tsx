import { act, fireEvent } from '@testing-library/react-native';
import { router, type Href } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { CardCatalog } from '../cards/CardCatalog';
import type { Card, CardDetails } from '../cards/types';
import type { CardCatalogState } from '../cards/useCardCatalog';
import { readCopiedText } from '../collections/clipboard';
import { createCollection, type Collection } from '../collections/collection';

/** The scenarios of `docs/moving-cards.md`, which explains each of them. */

const mockLoad = jest.fn();
let mockCatalogState: CardCatalogState;
let mockDetect: (detection: { card: Card | null; scanCount: number }) => void;

jest.mock('expo-keep-awake', () => ({ useKeepAwake: () => {} }));
jest.mock('react-native-vision-camera', () => ({
  useCameraDevice: () => ({ id: 'back' }),
  useCameraPermission: () => ({ hasPermission: true, canRequestPermission: false }),
}));
jest.mock('../scanner/TextScannerCamera', () => ({ TextScannerCamera: () => null }));
jest.mock('../scanner/useCardIdentifier', () => {
  const { useState } = jest.requireActual('react');
  return {
    useCardIdentifier: () => {
      const [detection, setDetection] = useState({ card: null, scanCount: 0 });
      mockDetect = setDetection;
      return { ...detection, handleRead: 'handleRead', handleThumbnail: jest.fn() };
    },
  };
});
jest.mock('../cards/cardPagesStore', () => ({ loadCardPages: jest.fn() }));
jest.mock('../prices/priceStore', () => ({
  getPrices: () => null,
  subscribeToPrices: () => () => {},
  updatePrices: async () => {},
}));
jest.mock('../scanner/knownArtsStore', () => ({ loadKnownArts: jest.fn() }));
jest.mock('../scanner/countStars', () => ({ countStars: () => null }));
jest.mock('../cards/useCardCatalog', () => ({ useCardCatalog: () => mockCatalogState }));
jest.mock('../cards/cardArts', () => ({
  findArts: async () => [0, 1],
  findSavedArts: async () => null,
}));
jest.mock('../cards/preloadCardPhotos', () => ({
  preloadCardPhotos: jest.fn(),
  findLoadedPhoto: () => undefined,
  loadCardPhoto: async (photoId: string) => ({
    url: `https://world.digimoncard.com/images/cardlist/card/${photoId}.png`,
  }),
}));
jest.mock('../cards/cardStore', () => ({ readSavedCards: jest.fn(), refreshCards: jest.fn() }));
jest.mock('../collections/collectionStore', () => ({
  loadCollections: () => mockLoad(),
  saveCollections: () => {},
}));
jest.mock('../collections/viewSettings', () => ({
  loadShowCollectionImages: () => false,
  loadShowDeckImages: () => false,
  loadShowPictures: () => false,
  loadLastTab: () => 'index',
  saveLastTab: () => {},
}));
jest.mock('../collections/clipboard', () => ({ readCopiedText: jest.fn() }));
jest.mock('../collections/shareImage', () => ({ shareImage: jest.fn() }));
jest.mock('../drive/driveSettings', () => ({
  loadDriveSettings: () => ({ autoSave: false, saved: {}, deleted: [] }),
}));

const agumon = { number: 'BT1-010', name: 'Agumon' };
const otherArt = { ...agumon, art: 1 };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };
const patamon = { number: 'BT1-048', name: 'Patamon' };
const details: CardDetails = { type: 'Digimon', colors: [], traits: [], effects: {}, keywords: [] };

const idOf = (name: string) => name.replace(' ', '');
const box = (name: string, ...cards: Card[]) => createCollection(idOf(name), name, cards);
/** A deck whose cards come from boxes, as far as they have them. Lower times get them first. */
const deck = (name: string, at: number, ...cards: Card[]) =>
  createCollection(name, name, cards, true, at);
/** A deck whose cards were scanned into it. */
const scannedDeck = (name: string, ...cards: Card[]) => createCollection(name, name, cards, true);

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.press(button(name));
const has = (name: string | RegExp) => screen.queryByRole('button', { name }) !== null;
const go = (path: string) => act(async () => router.navigate(path as Href));

async function start(...collections: Collection[]) {
  mockLoad.mockReturnValue(collections);
  await renderRouter('./src/app', { initialUrl: '/decks' });
}

/** Reads the list of the open box or deck: the place of each card, or the copies in a deck. */
const rows = (): string[] =>
  screen
    .queryAllByRole('button', { name: /^Show (card )?\d/ })
    .map((row) => row.props.accessibilityLabel.replace(/^Show (card )?|, BT1-\d+/g, ''));

async function look(name: string): Promise<string[]> {
  await go(`/collection/${idOf(name)}`);
  return rows();
}

/** How many copies the app thinks there are, which only buying and losing cards may change. */
async function countAgumon(): Promise<string> {
  await go('/card/BT1-010');
  return screen.getByRole('header', { name: /^You have/ }).props.children.join('');
}

async function addByName(name: string, query: string, count = 1) {
  await look(name);
  await press('Add by name');
  await fireEvent.changeText(screen.getByLabelText('Search all cards'), query);
  await press(/^Choose /);
  for (let copies = 1; copies < count; copies++) await press('One copy more');
  await press(/^Add to /);
}

async function newDeck(name: string) {
  await go('/decks');
  await press('New deck');
  await fireEvent.changeText(screen.getByLabelText('Deck name'), name);
  await press('Add cards');
}

async function importDeck(name: string, list: string) {
  jest.mocked(readCopiedText).mockResolvedValue(list);
  await go('/decks');
  await press('Import');
  await press('Paste card list');
  await fireEvent.changeText(screen.getByLabelText('Deck name'), name);
  await press(/^Import \d/);
}

async function longPress(name: string, row = /^Show \d+ of Agumon/) {
  await look(name);
  await fireEvent(button(row), 'longPress', { nativeEvent: { pageX: 1, pageY: 1 } });
}

async function deleteDeck(name: string) {
  await look(name);
  await press('Menu');
  await press('Delete');
}

let scanCount = 0;
/** Opens the camera for a box or deck. */
async function openCamera(name: string) {
  await look(name);
  await press('Scan cards');
}
const scan = (card: Card) => act(async () => mockDetect({ card, scanCount: ++scanCount }));
/** The camera finds out that the card it just scanned is another one. */
const reread = (card: Card) => act(async () => mockDetect({ card, scanCount }));

beforeEach(() => {
  scanCount = 0;
  const cards = [agumon, gabumon, patamon].map((card) => ({ ...card, details }));
  mockCatalogState = { status: 'ready', catalog: new CardCatalog(cards) };
});

describe('from boxes to a new deck', () => {
  test('A1: a card leaves its box, and those above it move down', async () => {
    await start(box('Box 1', agumon, gabumon, patamon));
    await newDeck('Blue');
    await fireEvent.changeText(screen.getByLabelText('Search all cards'), 'agumon');
    await press(/^Choose /);
    await press('Add to deck');
    expect(rows()).toEqual(['1 of Agumon']);
    expect(await look('Box 1')).toEqual(['1, Gabumon', '2, Patamon']);
    expect(await countAgumon()).toBe('You have 1');
  });

  test('A2: a card comes from the box that is picked', async () => {
    await start(box('Box 1', agumon), box('Box 2', gabumon, agumon), deck('Blue', 1));
    await addByName('Blue', 'agumon');
    await press(/^Box 2.*Takes/);
    expect(await look('Blue')).toEqual(['1 of Agumon']);
    expect(await look('Box 1')).toEqual(['1, Agumon']);
    expect(await look('Box 2')).toEqual(['1, Gabumon']);
  });

  test('A3: copies come from several boxes, and the one that nobody has is unowned', async () => {
    await start(box('Box 1', agumon), box('Box 2', agumon), deck('Blue', 1));
    await addByName('Blue', 'agumon');
    await press(/^Box 2.*Takes/);
    await look('Blue');
    await press('Add one Agumon, BT1-010');
    await press('Add one Agumon, BT1-010');
    expect(await look('Blue')).toEqual(['3 of Agumon, 1 unowned']);
    expect(await look('Box 1')).toEqual([]);
    expect(await look('Box 2')).toEqual([]);
    expect(await countAgumon()).toBe('You have 2');
  });

  test('A4: an imported list uses boxes, and says where the other cards are', async () => {
    await start(box('Box 1', patamon, agumon, gabumon), deck('Red', 1, gabumon));
    await importDeck('Blue', '2 Agumon BT1-010\n1 Gabumon BT1-029');
    expect(rows()).toEqual(['2 of Agumon, 1 unowned', '1 of Gabumon, 1 in another deck (Red)']);
    expect(await look('Red')).toEqual(['1 of Gabumon']);
    expect(await look('Box 1')).toEqual(['1, Patamon']);
  });

  test('A5: a whole box becomes a deck', async () => {
    await start(box('Box 1', gabumon, agumon, agumon));
    await look('Box 1');
    await press('Menu');
    await press('Make a deck from this');
    expect(screen.getByText('In this deck: 3 of 3 cards')).toBeOnTheScreen();
    expect(await look('Box 1')).toEqual([]);
    expect(await countAgumon()).toBe('You have 2');
  });

  test('A6: another art will do', async () => {
    await start(box('Box 1', otherArt), deck('Blue', 1));
    await addByName('Blue', 'agumon');
    expect(await look('Blue')).toEqual(['1 of Agumon, 1 owned in another art']);
    expect(await look('Box 1')).toEqual([]);
  });

  test('A7: nothing moves if that is canceled', async () => {
    await start(box('Box 1', agumon), box('Box 2', agumon), deck('Blue', 1));
    await addByName('Blue', 'agumon');
    await press('Cancel');
    expect(await look('Blue')).toEqual([]);
    expect(await look('Box 1')).toEqual(['1, Agumon']);
    expect(await look('Box 2')).toEqual(['1, Agumon']);
  });

  test('A10: several copies at once come from the boxes that are picked', async () => {
    await start(
      box('Box 1', agumon, gabumon),
      box('Box 2', otherArt, patamon, agumon, agumon),
      box('Box 3', agumon, gabumon),
      deck('Blue', 1),
    );
    await addByName('Blue', 'agumon', 4);
    expect(screen.getByText('BT1-010, 4 copies to add')).toBeOnTheScreen();
    expect(screen.getByText(/Takes cards 1, 3, 4 of 4$/)).toBeOnTheScreen();
    await press(/^Box 2.*Takes/);
    expect(has(/^Box 2.*Takes/)).toBe(false);
    expect(screen.queryByText(/copies to add/)).toBeNull();
    await press(/^Box 3.*Takes/);
    expect(await look('Blue')).toEqual(['4 of Agumon, 1 owned in another art']);
    expect(await look('Box 1')).toEqual(['1, Agumon', '2, Gabumon']);
    expect(await look('Box 2')).toEqual(['1, Patamon']);
    expect(await look('Box 3')).toEqual(['1, Gabumon']);
    expect(await countAgumon()).toBe('You have 5');
  });

  test('A11: nothing moves if several copies are canceled halfway', async () => {
    await start(
      box('Box 1', agumon),
      deck('Red', 1, agumon),
      scannedDeck('Green', agumon),
      deck('Blue', 2),
    );
    await addByName('Blue', 'agumon', 3);
    await press(/^Move from Green/);
    await press('Cancel');
    expect(await look('Blue')).toEqual([]);
    expect(await look('Red')).toEqual(['1 of Agumon']);
    expect(await look('Green')).toEqual(['1 of Agumon']);
  });

  test('A8: a card that is put back stays in that box, also if another deck misses it', async () => {
    await start(
      box('Box 1', agumon),
      box('Box 2', gabumon),
      deck('Blue', 1, agumon),
      deck('Red', 2, agumon),
    );
    await look('Blue');
    await press('Remove one Agumon, BT1-010');
    await press(/^Box 2/);
    expect(await look('Blue')).toEqual([]);
    expect(await look('Box 1')).toEqual([]);
    expect(await look('Box 2')).toEqual(['1, Gabumon', '2, Agumon']);
    expect(await look('Red')).toEqual(['1 of Agumon, 1 to take from Box 2']);
  });

  test('A9: the first deck keeps its art when a second one takes the other', async () => {
    await start(box('Box 1', agumon, otherArt), deck('Red', 1, agumon), deck('Blue', 2));
    await addByName('Blue', 'agumon');
    expect(await look('Red')).toEqual(['1 of Agumon']);
    expect(await look('Blue')).toEqual(['1 of Agumon, 1 owned in another art']);
  });

  test('A12: an imported deck keeps the cards of the box that it showed', async () => {
    // Boxes are listed by name, but saved in the order they were made.
    await start(box('Box 2', agumon), box('Box 1', agumon), box('Box 3'));
    await importDeck('Blue', '1 Agumon BT1-010');
    expect(await look('Box 1')).toEqual([]);
    await addByName('Box 3', 'patamon');
    expect(await look('Box 1')).toEqual([]);
    expect(await look('Box 2')).toEqual(['1, Agumon']);
  });
});

describe('from one deck to another', () => {
  test.each([
    ['D1: with a long press', () => longPress('Blue')],
    [
      'D2: on the page of the card',
      async () => {
        await look('Blue');
        await press(/^Show \d+ of Agumon/);
      },
    ],
  ])('%s, and the first deck still lists it', async (_, open) => {
    await start(
      box('Box 1', agumon, agumon),
      deck('Red', 1, agumon, agumon),
      deck('Blue', 2, agumon),
    );
    expect(await look('Blue')).toEqual(['1 of Agumon, 1 in another deck (Red)']);
    await open();
    await press('Move from Red');
    expect(await look('Blue')).toEqual(['1 of Agumon']);
    expect(await look('Red')).toEqual(['2 of Agumon, 1 in another deck (Blue)']);
    expect(await look('Box 1')).toEqual([]);
    expect(await countAgumon()).toBe('You have 2');
  });

  test('D3: for a new deck', async () => {
    await start(box('Box 1', agumon), deck('Red', 1, agumon));
    await newDeck('Blue');
    await fireEvent.changeText(screen.getByLabelText('Search all cards'), 'agumon');
    await press(/^Choose /);
    await press('Add to deck');
    await press(/^Move from Red/);
    expect(await look('Red')).toEqual(['1 of Agumon, 1 in another deck (Blue)']);
    expect(await countAgumon()).toBe('You have 1');
  });

  test('D4: only after those in boxes', async () => {
    await start(box('Box 1', agumon, agumon), deck('Red', 1, agumon), deck('Blue', 2));
    await addByName('Blue', 'agumon');
    expect(await look('Box 1')).toEqual([]);
    expect(await look('Blue')).toEqual(['1 of Agumon']);
    await press('Add one Agumon, BT1-010');
    await press(/^Move from Red/);
    expect(await look('Blue')).toEqual(['2 of Agumon']);
    expect(await look('Red')).toEqual(['1 of Agumon, 1 in another deck (Blue)']);
  });

  test('D18: several at once, from a box and two decks', async () => {
    await start(
      box('Box 1', agumon, agumon, agumon),
      deck('Red', 1, agumon, agumon),
      scannedDeck('Green', otherArt),
      deck('Blue', 2),
    );
    await addByName('Blue', 'agumon', 4);
    expect(screen.getByText('BT1-010, 3 copies to add')).toBeOnTheScreen();
    await press(/^Move from Red/);
    await press(/^Move from Green/);
    expect(await look('Blue')).toEqual(['3 of Agumon', '1 of Agumon, alternate art 1']);
    expect(await look('Red')).toEqual(['2 of Agumon, 2 in another deck (Blue)']);
    expect(await look('Green')).toEqual(['1 of Agumon, alternate art 1, 1 in another deck (Blue)']);
    expect(await look('Box 1')).toEqual([]);
    expect(await countAgumon()).toBe('You have 4');
  });

  test('D19: several at once, leaving those in the other deck', async () => {
    await start(box('Box 1', agumon, agumon), deck('Red', 1, agumon), deck('Blue', 2));
    await addByName('Blue', 'agumon', 3);
    await press(/^Add without moving/);
    expect(await look('Blue')).toEqual(['3 of Agumon, 1 in another deck (Red), 1 unowned']);
    expect(await look('Red')).toEqual(['1 of Agumon']);
  });

  test('D5: from two decks', async () => {
    await start(
      box('Box 1', agumon, agumon),
      deck('Red', 1, agumon),
      deck('Green', 2, agumon),
      deck('Blue', 3, agumon, agumon),
    );
    for (const name of ['Red', 'Green']) {
      await longPress('Blue');
      await press(`Move from ${name}`);
    }
    expect(await look('Blue')).toEqual(['2 of Agumon']);
    expect(await look('Red')).toEqual(['1 of Agumon, 1 in another deck (Blue)']);
    expect(await look('Green')).toEqual(['1 of Agumon, 1 in another deck (Blue)']);
  });

  test('D6: and back', async () => {
    await start(box('Box 1', agumon), deck('Red', 1, agumon), deck('Blue', 2, agumon));
    await longPress('Blue');
    await press('Move from Red');
    await longPress('Red');
    await press('Move from Blue');
    expect(await look('Red')).toEqual(['1 of Agumon']);
    expect(await look('Blue')).toEqual(['1 of Agumon, 1 in another deck (Red)']);
  });

  test('D7: not yet', async () => {
    await start(box('Box 1', agumon), deck('Red', 1, agumon), deck('Blue', 2));
    await addByName('Blue', 'agumon');
    await press(/^Add without moving/);
    expect(await look('Blue')).toEqual(['1 of Agumon, 1 in another deck (Red)']);
    expect(await look('Red')).toEqual(['1 of Agumon']);
  });

  test('D8: a card that was scanned into the first one', async () => {
    await start(scannedDeck('Red', otherArt), deck('Blue', 2, agumon));
    await longPress('Blue');
    await press('Move from Red');
    expect(await look('Blue')).toEqual(['1 of Agumon, alternate art 1']);
    expect((await look('Red'))[0]).toMatch(/1 in another deck \(Blue\)$/);
    expect(await countAgumon()).toBe('You have 1');
  });

  test('D9: while a third one keeps its card', async () => {
    await start(
      box('Box 1', agumon, otherArt),
      deck('Green', 1, agumon),
      deck('Red', 2, otherArt),
      deck('Blue', 3, agumon),
    );
    await longPress('Blue');
    await press('Move from Red');
    expect(await look('Green')).toEqual(['1 of Agumon']);
    expect(await look('Blue')).toEqual(['1 of Agumon, 1 owned in another art']);
  });

  test('D10: for an imported list, copy by copy', async () => {
    await start(box('Box 1', agumon, agumon), deck('Red', 1, agumon, agumon));
    await importDeck('Imported', '2 Agumon BT1-010');
    // Its id is made from the time, so it is opened from the list of decks.
    const longPressImported = async () => {
      await go('/decks');
      await press(/^Imported/);
      await fireEvent(button(/^Show 2 of/), 'longPress', { nativeEvent: { pageX: 1, pageY: 1 } });
    };
    await longPressImported();
    await press('Move from Red');
    expect(await look('Red')).toEqual(['2 of Agumon, 1 in another deck (Imported)']);
    await longPressImported();
    await press('Move from Red');
    expect(await look('Red')).toEqual(['2 of Agumon, 2 in another deck (Imported)']);
  });

  test('D11: by way of a box, if the first one is taken apart', async () => {
    await start(
      box('Box 1', patamon, agumon, gabumon),
      deck('Red', 1, agumon, gabumon),
      deck('Blue', 2, agumon),
    );
    await deleteDeck('Red');
    await press(/^Box 1/);
    expect(await look('Box 1')).toEqual(['1, Patamon', '2, Agumon', '3, Gabumon']);
    expect(await look('Blue')).toEqual(['1 of Agumon, 1 to take from Box 1']);
    await longPress('Blue');
    await press('Take from Box 1');
    expect(await look('Blue')).toEqual(['1 of Agumon']);
    expect(await look('Box 1')).toEqual(['1, Patamon', '2, Gabumon']);
  });

  test('D12: and the first one can be taken apart afterwards', async () => {
    await start(
      box('Box 1', agumon, gabumon),
      deck('Red', 1, agumon, gabumon),
      deck('Blue', 2, agumon),
    );
    await longPress('Blue');
    await press('Move from Red');
    await deleteDeck('Red');
    expect(screen.getByText('Choose where to put Gabumon, BT1-029.')).toBeOnTheScreen();
    await press(/^Box 1/);
    expect(await look('Blue')).toEqual(['1 of Agumon']);
    expect(await look('Box 1')).toEqual(['1, Gabumon']);
  });

  test('D13: also if the deck then has more than allowed', async () => {
    const four = [agumon, agumon, agumon, agumon];
    await start(box('Box 1', ...four, agumon), deck('Blue', 1, ...four), deck('Red', 2, agumon));
    await addByName('Blue', 'agumon');
    await press(/^Move from Red/);
    expect(await look('Blue')).toEqual(['5 of Agumon, At most 4 copies allowed']);
    expect(await look('Red')).toEqual(['1 of Agumon, 1 in another deck (Blue)']);
  });

  test('D14: decks keep the cards that came from a deleted box', async () => {
    const red = createCollection('Red', 'Red', [agumon], true, 1, 'Box1');
    const blue = createCollection('Blue', 'Blue', [agumon], true, 2, 'Box2');
    await start(box('Box 1', agumon), box('Box 2', agumon), red, blue);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await deleteDeck('Box 1');
    await act(async () =>
      alert.mock.lastCall![2]!.find(({ text }) => text === 'Delete')!.onPress!(),
    );
    expect(await look('Red')).toEqual(['1 of Agumon']);
    expect(await look('Blue')).toEqual(['1 of Agumon']);
    expect(await countAgumon()).toBe('You have 2');
  });

  test('D20: the card in the deck moves, also if the box has the right art by now', async () => {
    await start(box('Box 1', otherArt), deck('Red', 1, otherArt), deck('Blue', 2, agumon));
    await addByName('Box 1', 'agumon');
    await longPress('Blue');
    await press('Move from Red');
    expect(await look('Blue')).toEqual(['1 of Agumon, 1 owned in another art']);
    expect(await look('Box 1')).toEqual(['1, Agumon']);
  });

  test('D21: one more copy, while the deck misses another one', async () => {
    await start(scannedDeck('Green', agumon), deck('Blue', 1, agumon));
    await look('Blue');
    await press('Add one Agumon, BT1-010');
    await press(/^Move from Green/);
    expect(await look('Blue')).toEqual(['2 of Agumon, 1 unowned']);
    expect(await look('Green')).toEqual(['1 of Agumon, 1 in another deck (Blue)']);
  });
});

describe('all missing cards at once', () => {
  test('D15: come from another deck, in the same art where possible', async () => {
    await start(
      box('Box 1', agumon, otherArt, agumon, gabumon),
      deck('Green', 1, agumon),
      deck('Red', 2, agumon, otherArt, gabumon),
      // The normal art is listed first, but must not get the other art.
      deck('Blue', 3, { ...agumon, art: 2 }, otherArt, gabumon, patamon),
    );
    await look('Blue');
    await press('Get missing cards');
    expect(has(/^Green.*1 card/)).toBe(true);
    await press(/^Red.*3 cards/);
    expect(await look('Blue')).toEqual([
      '1 of Agumon, alternate art 1',
      '1 of Agumon, alternate art 2, 1 owned in another art',
      '1 of Gabumon',
      '1 of Patamon, 1 unowned',
    ]);
    expect(has('Get missing cards')).toBe(false);
    expect(await look('Red')).toEqual([
      '1 of Agumon, 1 in other decks (Green, Blue)',
      '1 of Agumon, alternate art 1, 1 in other decks (Green, Blue)',
      '1 of Gabumon, 1 in another deck (Blue)',
    ]);
    expect(await look('Green')).toEqual(['1 of Agumon']);
    expect(await countAgumon()).toBe('You have 3');
  });

  test('D16: come from a box, which keeps the others', async () => {
    await start(
      box('Box 1', gabumon, patamon, agumon, agumon, agumon),
      deck('Red', 1, agumon, agumon, agumon, gabumon),
      deck('Blue', 2, agumon, agumon, gabumon),
    );
    await deleteDeck('Red');
    await press(/^Box 1/);
    await look('Blue');
    await press('Get missing cards');
    await press(/^Box 1.*3 cards/);
    expect(await look('Blue')).toEqual(['2 of Agumon', '1 of Gabumon']);
    expect(await look('Box 1')).toEqual(['1, Patamon', '2, Agumon']);
  });

  test('D17: stay where they are if that is canceled', async () => {
    await start(
      box('Box 1', agumon, gabumon),
      deck('Red', 1, agumon),
      deck('Blue', 2, agumon, gabumon),
    );
    await look('Blue');
    await press('Get missing cards');
    expect(has(/^Red.*1 card/)).toBe(true);
    await press('Cancel');
    expect(await look('Blue')).toEqual(['1 of Agumon, 1 in another deck (Red)', '1 of Gabumon']);
    expect(await look('Red')).toEqual(['1 of Agumon']);
  });
});

describe('a bought card that a deck misses', () => {
  const missing = '1 of Agumon, 1 unowned';

  test.each([
    ['with a long press', () => longPress('Blue')],
    ['on the page of the card', () => press(/^Show \d+ of Agumon/)],
  ])('N1: is put in the deck %s', async (_, open) => {
    await start(box('Box 1', gabumon), deck('Blue', 1, agumon));
    expect(await look('Blue')).toEqual([missing]);
    expect(await countAgumon()).toBe('You have none');
    await look('Blue');
    await open();
    await press('Add a card I bought');
    expect(has('Add a card I bought')).toBe(false);
    expect(await look('Blue')).toEqual(['1 of Agumon']);
    expect(await look('Box 1')).toEqual(['1, Gabumon']);
    expect(await countAgumon()).toBe('You have 1');
  });

  test('N2: is scanned into the deck, also if that lists all copies already', async () => {
    const four = [agumon, agumon, agumon, agumon];
    await start(box('Box 1', agumon, agumon, agumon), deck('Blue', 1, ...four));
    expect(await look('Blue')).toEqual(['4 of Agumon, 1 unowned']);
    await openCamera('Blue');
    await scan(agumon);
    expect(await look('Blue')).toEqual(['4 of Agumon']);
    expect(await countAgumon()).toBe('You have 4');
  });

  test.each([
    ['by name', () => addByName('Box 1', 'agumon')],
    [
      'with the camera',
      async () => {
        await openCamera('Box 1');
        await scan(agumon);
      },
    ],
  ])('N3, N4: is put in a box %s, and only later in the deck', async (_, add) => {
    await start(box('Box 1', gabumon), deck('Blue', 1, agumon));
    await add();
    expect(await look('Box 1')).toEqual(['1, Gabumon', '2, Agumon']);
    expect(await look('Blue')).toEqual(['1 of Agumon, 1 to take from Box 1']);
    expect(screen.getByText('To take from collections: 1 card')).toBeOnTheScreen();
    await longPress('Blue');
    await press('Take from Box 1');
    expect(await look('Blue')).toEqual(['1 of Agumon']);
    expect(await look('Box 1')).toEqual(['1, Gabumon']);
    expect(await countAgumon()).toBe('You have 1');
  });

  test('N5: goes to the deck that is chosen, if two miss it', async () => {
    await start(box('Box 1'), deck('Red', 1, agumon), deck('Blue', 2, agumon));
    await addByName('Box 1', 'agumon');
    expect(await look('Red')).toEqual(['1 of Agumon, 1 to take from Box 1']);
    await longPress('Blue');
    await press('Take from Box 1');
    expect(await look('Blue')).toEqual(['1 of Agumon']);
    expect(await look('Red')).toEqual(['1 of Agumon, 1 in another deck (Blue)']);
  });

  test('N6: ends the sharing of another copy', async () => {
    await start(box('Box 1', agumon), deck('Red', 1, agumon), deck('Blue', 2, agumon));
    await longPress('Blue');
    await press('Move from Red');
    await longPress('Red');
    await press('Add a card I bought');
    expect(await look('Red')).toEqual(['1 of Agumon']);
    expect(await look('Blue')).toEqual(['1 of Agumon']);
    expect(await countAgumon()).toBe('You have 2');
  });

  test('N7: does not replace another art by itself, but can be exchanged for it', async () => {
    await start(box('Box 1', otherArt), deck('Blue', 1, agumon));
    await addByName('Box 1', 'agumon');
    expect(await look('Box 1')).toEqual(['1, Agumon']);
    expect(await look('Blue')).toEqual(['1 of Agumon, 1 owned in another art']);
    await press('Remove one Agumon, BT1-010');
    await press(/^Box 1/);
    await addByName('Blue', 'agumon');
    expect(await look('Blue')).toEqual(['1 of Agumon']);
    expect(await look('Box 1')).toEqual(['1, Agumon, alternate art 1']);
  });

  test('N8: takes the right place after the camera misread it', async () => {
    await start(deck('Blue', 1, agumon, gabumon));
    await openCamera('Blue');
    await scan(agumon);
    await reread(gabumon);
    expect(await look('Blue')).toEqual([missing, '1 of Gabumon']);
  });

  test('N9: is one more copy if the deck does not list it', async () => {
    await start(scannedDeck('Blue', agumon));
    await openCamera('Blue');
    await scan(gabumon);
    expect(await look('Blue')).toEqual(['1 of Agumon', '1 of Gabumon']);
  });
});

describe('picking another art for a card in a deck', () => {
  async function swipeToArt(art: number) {
    const arts = () => screen.getByTestId('arts'); // Starts over once its width is known.
    await fireEvent(arts(), 'layout', { nativeEvent: { layout: { width: 300 } } });
    await fireEvent.scroll(arts(), { nativeEvent: { contentOffset: { x: 300 * art, y: 0 } } });
  }

  async function pickOtherArt(name: string, copies = /^Use this art for all/) {
    await look(name);
    await press(/^Show \d+ of Agumon/);
    await swipeToArt(1);
    await press(copies);
  }

  test('P1: exchanges it for the one in a box', async () => {
    await start(box('Box 1', agumon, otherArt), box('Box 2', gabumon), deck('Red', 1, agumon));
    await pickOtherArt('Red');
    await press(/^Box 2.*On top/);
    await press(/^Take from Box 1/);
    expect(await look('Red')).toEqual(['1 of Agumon, alternate art 1']);
    expect(await look('Box 1')).toEqual([]);
    expect(await look('Box 2')).toEqual(['1, Gabumon', '2, Agumon']);
    expect(await countAgumon()).toBe('You have 2');
  });

  test('P2: moves the one from another deck, if you say so', async () => {
    await start(box('Box 1', agumon, otherArt), deck('Red', 1, agumon), deck('Blue', 2, otherArt));
    await pickOtherArt('Red');
    await press(/^Box 1.*On top/);
    await press(/^Move from Blue/);
    expect(await look('Red')).toEqual(['1 of Agumon, alternate art 1']);
    expect(await look('Blue')).toEqual(['1 of Agumon, alternate art 1, 1 to take from Box 1']);
    expect(await look('Box 1')).toEqual(['1, Agumon']);
  });

  test.each([
    [
      'from a box',
      () => [box('Box 1', agumon, otherArt), deck('Red', 1, agumon, patamon)],
      ['1, Agumon, alternate art 1'],
    ],
    [
      'that was scanned',
      () => [box('Box 1', otherArt), scannedDeck('Red', agumon, patamon)],
      ['1, Agumon, alternate art 1'],
    ],
  ])('P3: keeps a card %s in the deck for now', async (_, collections, left) => {
    await start(...collections());
    await pickOtherArt('Red');
    await press(/^Still in the deck/);
    expect((await look('Red'))[0]).toBe('1 of Agumon, alternate art 1, 1 owned in another art');
    expect(await look('Box 1')).toEqual(left);
    // It is still the original card that leaves the deck.
    await look('Red');
    await press(/^Remove one Agumon/);
    await press(/^Box 1.*On top/);
    expect(await look('Box 1')).toEqual([...left, '2, Agumon']);
  });

  test.each([
    ['from a box', () => [box('Box 1', gabumon, agumon), deck('Red', 1, agumon)]],
    ['that was scanned', () => [box('Box 1', gabumon), scannedDeck('Red', agumon)]],
  ])('P4: corrects the art of a card %s', async (_, collections) => {
    await start(...collections());
    await pickOtherArt('Red');
    await press(/^It was this art all along/);
    expect(await look('Red')).toEqual(['1 of Agumon, alternate art 1']);
    expect(await look('Box 1')).toEqual(['1, Gabumon']);
    expect(await countAgumon()).toBe('You have 1');
    await look('Red');
    await press(/^Remove one Agumon/);
    await press(/^Box 1.*On top/);
    expect(await look('Box 1')).toEqual(['1, Gabumon', '2, Agumon, alternate art 1']);
  });

  test('P5: counts a bought one, and the original on top of its box', async () => {
    await start(box('Box 1', gabumon), scannedDeck('Red', agumon, patamon));
    await pickOtherArt('Red');
    await press(/^Box 1.*On top/);
    await press(/^Add a card I bought/);
    expect(await look('Red')).toEqual(['1 of Agumon, alternate art 1', '1 of Patamon']);
    expect(await look('Box 1')).toEqual(['1, Gabumon', '2, Agumon']);
    expect(await countAgumon()).toBe('You have 2');
  });

  test('P6: misses one that you do not have, and the original if you gave it away', async () => {
    await start(box('Box 1', agumon, gabumon), deck('Red', 1, agumon));
    await pickOtherArt('Red');
    await press(/^None/);
    await press(/^I don’t have it yet/);
    expect(await look('Red')).toEqual(['1 of Agumon, alternate art 1, 1 unowned']);
    expect(await look('Box 1')).toEqual(['1, Gabumon']);
    expect(await countAgumon()).toBe('You have none');
  });

  test('P7: asks again until all copies have one', async () => {
    await start(
      box('Box 1', agumon, agumon, agumon, otherArt),
      scannedDeck('Blue', otherArt),
      deck('Red', 1, agumon, agumon, agumon),
    );
    await pickOtherArt('Red');
    expect(screen.getByText(/BT1-010, 3 cards$/)).toBeOnTheScreen();
    await press(/^Box 1.*On top/);
    await press(/^Take from Box 1/);
    expect(has(/^Take from Box 1/)).toBe(false);
    expect(screen.getByText(/alternate art 1, 2 cards$/)).toBeOnTheScreen();
    await press(/^Move from Blue/);
    await press(/^Add a card I bought/);
    expect(await look('Red')).toEqual(['3 of Agumon, alternate art 1']);
    expect(await look('Blue')).toEqual(['1 of Agumon, alternate art 1, 1 to take from Box 1']);
    expect(await look('Box 1')).toEqual(['1, Agumon', '2, Agumon', '3, Agumon']);
    expect(await countAgumon()).toBe('You have 6');
  });

  test('P8: changes nothing if either question is canceled', async () => {
    await start(box('Box 1', agumon, otherArt), deck('Red', 1, agumon));
    await pickOtherArt('Red');
    await press('Cancel');
    await pickOtherArt('Red');
    await press(/^Box 1.*On top/);
    await press('Cancel');
    expect(await look('Red')).toEqual(['1 of Agumon']);
    expect(await look('Box 1')).toEqual(['1, Agumon, alternate art 1']);
  });

  test('P9: does not ask about a copy without a card', async () => {
    await start(box('Box 1', gabumon), deck('Red', 1, agumon));
    await pickOtherArt('Red', /^Use this art for 1 copy/);
    expect(screen.queryByText(/^What happened/)).toBeNull();
    expect(await look('Red')).toEqual(['1 of Agumon, alternate art 1, 1 unowned']);
  });

  test('P10: corrects the art of a card, and the others in its box stay where they are', async () => {
    await start(box('Box 1', otherArt, gabumon, agumon), deck('Red', 1, agumon));
    await pickOtherArt('Red');
    await press(/^It was this art all along/);
    expect(await look('Red')).toEqual(['1 of Agumon, alternate art 1']);
    expect(await look('Box 1')).toEqual(['1, Agumon, alternate art 1', '2, Gabumon']);
  });

  test('P11: corrects the art of a card in a box, which stays there', async () => {
    await start(box('Box 1', otherArt, gabumon, agumon), deck('Red', 1, agumon));
    await look('Box 1');
    await press(/^Show card 1, Agumon/);
    await swipeToArt(0);
    await press('Use this art');
    expect(await look('Box 1')).toEqual(['1, Agumon', '2, Gabumon']);
    expect(await look('Red')).toEqual(['1 of Agumon']);
  });
});

describe('from one box to another', () => {
  /** Selects cards by their place, and moves them. */
  async function moveCards(from: string, places: number[], to: RegExp) {
    await look(from);
    await press('Menu');
    await press('Move cards');
    for (const place of places) await fireEvent.press(checkbox(place));
    await press(`Move ${places.length} card${places.length === 1 ? '' : 's'}`);
    await press(to);
  }
  const checkbox = (place: number) =>
    screen.getByRole('checkbox', { name: new RegExp(`^Select card ${place},`) });

  test('M1: one card goes on top, and those above it move down', async () => {
    await start(box('Box 1', agumon, gabumon, patamon), box('Box 2', patamon));
    await longPress('Box 1', /^Show card 1, Agumon/);
    await press('Move card 1');
    await press(/^Box 2.*On top/);
    expect(await look('Box 1')).toEqual(['1, Gabumon', '2, Patamon']);
    expect(await look('Box 2')).toEqual(['1, Patamon', '2, Agumon']);
    expect(await countAgumon()).toBe('You have 1');
  });

  test('M2: several keep their order, however they were tapped', async () => {
    await start(box('Box 1', agumon, gabumon, patamon, otherArt), box('Box 2', patamon));
    await moveCards('Box 1', [4, 1, 2], /^Box 2.*On top/);
    expect(await look('Box 1')).toEqual(['1, Patamon']);
    expect(await look('Box 2')).toEqual([
      '1, Patamon',
      '2, Agumon',
      '3, Gabumon',
      '4, Agumon, alternate art 1',
    ]);
    expect(await countAgumon()).toBe('You have 2');
  });

  test('M3: cards that are in a deck stay there', async () => {
    await start(
      box('Box 1', agumon, gabumon, patamon),
      box('Box 2'),
      deck('Red', 1, agumon, patamon),
    );
    await moveCards('Box 1', [1], /^Box 2.*On top/);
    expect(await look('Box 1')).toEqual([]);
    expect(await look('Box 2')).toEqual(['1, Gabumon']);
    expect(await look('Red')).toEqual(['1 of Agumon', '1 of Patamon']);
    expect(await countAgumon()).toBe('You have 1');
  });

  test('M4: the deck keeps its copy when the one in the box moves', async () => {
    await start(box('Box 1', agumon, gabumon, agumon), box('Box 2'), deck('Red', 1, agumon));
    await moveCards('Box 1', [2], /^Box 2.*On top/);
    expect(await look('Box 1')).toEqual(['1, Gabumon']);
    expect(await look('Box 2')).toEqual(['1, Agumon']);
    expect(await look('Red')).toEqual(['1 of Agumon']);
    // It is still the one from Box 1.
    await look('Box 1');
    await press('Menu');
    await press('Delete');
    expect(jest.mocked(Alert.alert).mock.lastCall![1]).toMatch(/1 card from it is in a deck/);
  });

  test('M5: a card that a deck misses does not go there', async () => {
    await start(box('Box 1', gabumon), box('Box 2'), deck('Red', 1, agumon));
    await addByName('Box 1', 'agumon');
    await moveCards('Box 1', [2], /^Box 2.*On top/);
    expect(await look('Box 2')).toEqual(['1, Agumon']);
    expect(await look('Red')).toEqual(['1 of Agumon, 1 to take from Box 2']);
  });

  test('M6: a deck keeps its card when its box gets the art that it wants', async () => {
    await start(box('Box 1', gabumon), box('Box 2', otherArt), deck('Red', 1, agumon));
    await addByName('Box 1', 'agumon');
    await moveCards('Box 1', [2], /^Box 2.*On top/);
    expect(await look('Box 2')).toEqual(['1, Agumon']);
    expect(await look('Red')).toEqual(['1 of Agumon, 1 owned in another art']);
  });

  test('M7: nothing moves if that is canceled', async () => {
    await start(box('Box 1', agumon, gabumon), box('Box 2'));
    await look('Box 1');
    await press('Menu');
    await press('Move cards');
    await fireEvent.press(checkbox(1));
    await press('Move 1 card');
    // The button of the dialog, and not the one below the list.
    await fireEvent.press(screen.getAllByRole('button', { name: 'Cancel' })[0]);
    expect(checkbox(1)).toBeChecked();
    await press('Cancel');
    expect(rows()).toEqual(['1, Agumon', '2, Gabumon']);
    expect(await look('Box 2')).toEqual([]);
  });

  test('M8: a moved card can be taken for a deck', async () => {
    await start(box('Box 1', gabumon), box('Box 2'), deck('Red', 1, agumon));
    await addByName('Box 1', 'agumon');
    await moveCards('Box 1', [2], /^Box 2.*On top/);
    await longPress('Red');
    await press('Take from Box 2');
    expect(await look('Red')).toEqual(['1 of Agumon']);
    expect(await look('Box 1')).toEqual(['1, Gabumon']);
    expect(await look('Box 2')).toEqual([]);
    expect(await countAgumon()).toBe('You have 1');
  });

  test('M9: a card from a deck goes to a box, and then to another', async () => {
    await start(box('Box 1', agumon), box('Box 2', gabumon), deck('Red', 1, agumon));
    await look('Red');
    await press('Remove one Agumon, BT1-010');
    await press(/^Box 1/);
    await moveCards('Box 1', [1], /^Box 2.*On top/);
    expect(await look('Red')).toEqual([]);
    expect(await look('Box 1')).toEqual([]);
    expect(await look('Box 2')).toEqual(['1, Gabumon', '2, Agumon']);
  });

  test('M10: decks keep their cards when the emptied box is deleted', async () => {
    await start(
      box('Box 1', otherArt, gabumon, patamon),
      box('Box 2'),
      deck('Red', 1, agumon, patamon),
    );
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await moveCards('Box 1', [1], /^Box 2.*On top/);
    await deleteDeck('Box 1');
    await act(async () =>
      alert.mock.lastCall![2]!.find(({ text }) => text === 'Delete')!.onPress!(),
    );
    expect(await look('Red')).toEqual(['1 of Agumon, 1 owned in another art', '1 of Patamon']);
    expect(await look('Box 2')).toEqual(['1, Gabumon']);
    expect(await countAgumon()).toBe('You have 1');
  });
});

describe('on the camera screen', () => {
  test('C1: a card from a box that is removed from the deck goes where you say', async () => {
    await start(box('Box 1', agumon, gabumon), box('Box 2'), deck('Blue', 1, agumon));
    await openCamera('Blue');
    await press('Remove one Agumon');
    await press(/^Box 1/);
    expect(await look('Box 1')).toEqual(['1, Gabumon', '2, Agumon']);
    expect(await look('Blue')).toEqual([]);
  });

  test('C2: reading a removed card again does not change one that is in a deck', async () => {
    await start(box('Box 1', gabumon, agumon), deck('Red', 1, agumon));
    await openCamera('Box 1');
    await scan(agumon);
    await press('Remove one Agumon');
    await reread(patamon);
    expect(await look('Red')).toEqual(['1 of Agumon']);
    expect(await look('Box 1')).toEqual(['1, Gabumon']);
  });

  test('C3: nor the same card below it', async () => {
    await start(box('Box 1', gabumon));
    await openCamera('Box 1');
    await scan(agumon);
    await scan(agumon);
    await press('Remove one Agumon');
    await reread(patamon);
    expect(await look('Box 1')).toEqual(['1, Gabumon', '2, Agumon']);
  });

  test('C4: scans that are undone leave the copies that the deck missed', async () => {
    await start(deck('Blue', 1, agumon, agumon));
    await openCamera('Blue');
    await scan(agumon);
    await scan(agumon);
    await press('Remove one Agumon');
    expect(await look('Blue')).toEqual(['2 of Agumon, 1 unowned']);
    await openCamera('Blue');
    await press('Remove one Agumon');
    expect(await look('Blue')).toEqual(['2 of Agumon, 2 unowned']);
    await openCamera('Blue');
    await press('Remove one Agumon');
    expect(await look('Blue')).toEqual(['1 of Agumon, 1 unowned']);
  });
});

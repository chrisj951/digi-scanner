import { act, fireEvent } from '@testing-library/react-native';
import { renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { Alert, BackHandler, Dimensions, Keyboard, Linking, StyleSheet } from 'react-native';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';

import { readSavedCards, refreshCards } from '../cards/cardStore';
import { CardCatalog } from '../cards/CardCatalog';
import { preloadCardPhotos } from '../cards/preloadCardPhotos';
import type { Card, CardDetails, Stars } from '../cards/types';
import type { CardCatalogState } from '../cards/useCardCatalog';
import { copyText, readCopiedText } from '../collections/clipboard';
import { shareImage } from '../collections/shareImage';
import { changeCollection, createCollection, type Collection } from '../collections/collection';
import type { Prices } from '../prices/types';
import artAreas from '../scanner/fixtures/artAreas.json';

type Detection = { card: Card | null; scanCount: number };

const mockCamera = jest.fn();
const mockHandleThumbnail = jest.fn();
const mockRequestPermission = jest.fn();
const mockIdentifier = jest.fn();
const mockAwake = new Set<string>();
const mockLoad = jest.fn();
const mockSave = jest.fn();
let mockShowCollectionImages: boolean;
let mockShowDeckImages: boolean;
let mockShowPictures: boolean;
let mockLastTab: string;
let mockStars: Stars | null;
let mockArts: number[];
let mockPrices: Prices | null;
let mockDetect: (detection: Detection) => void;
let mockDevice: object | undefined;
let mockPermission: { hasPermission: boolean; canRequestPermission: boolean };
let mockCatalogState: CardCatalogState;

jest.mock('expo-keep-awake', () => ({
  useKeepAwake: (tag: string) => {
    const { useEffect } = jest.requireActual('react');
    useEffect(() => {
      mockAwake.add(tag);
      return () => mockAwake.delete(tag);
    }, [tag]);
  },
}));
jest.mock('react-native-vision-camera', () => ({
  useCameraDevice: () => mockDevice,
  useCameraPermission: () => ({ ...mockPermission, requestPermission: mockRequestPermission }),
}));
jest.mock('../scanner/TextScannerCamera', () => ({
  TextScannerCamera: (props: unknown) => {
    mockCamera(props);
    return null;
  },
}));
jest.mock('../scanner/useCardIdentifier', () => {
  const { useState } = jest.requireActual('react');
  return {
    useCardIdentifier: (catalog: unknown) => {
      const [detection, setDetection] = useState({ card: null, scanCount: 0 });
      mockIdentifier(catalog);
      mockDetect = setDetection;
      return { ...detection, handleRead: 'handleRead', handleThumbnail: mockHandleThumbnail };
    },
  };
});
jest.mock('../cards/tcgplayerArtNames.json', () => ({
  'BT1-010': { 2: 'Agumon (Floral Fun)' },
}));
jest.mock('../cards/cardPagesStore', () => ({ loadCardPages: jest.fn() }));
jest.mock('../prices/priceStore', () => ({
  getPrices: () => mockPrices,
  subscribeToPrices: () => () => {},
  updatePrices: async () => {},
}));
jest.mock('../scanner/knownArtsStore', () => ({ loadKnownArts: jest.fn() }));
jest.mock('../scanner/countStars', () => ({ countStars: () => mockStars }));
jest.mock('../cards/useCardCatalog', () => ({ useCardCatalog: () => mockCatalogState }));
jest.mock('../cards/cardArts', () => ({
  findArts: async () => mockArts,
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
  saveCollections: (collections: unknown) => mockSave(collections),
}));
jest.mock('../collections/viewSettings', () => ({
  loadShowCollectionImages: () => mockShowCollectionImages,
  saveShowCollectionImages: (showImages: boolean) => (mockShowCollectionImages = showImages),
  loadShowDeckImages: () => mockShowDeckImages,
  saveShowDeckImages: (showImages: boolean) => (mockShowDeckImages = showImages),
  loadShowPictures: () => mockShowPictures,
  saveShowPictures: (showPictures: boolean) => (mockShowPictures = showPictures),
  loadLastTab: () => mockLastTab,
  saveLastTab: (tab: string) => (mockLastTab = tab),
}));
jest.mock('../collections/clipboard', () => ({ copyText: jest.fn(), readCopiedText: jest.fn() }));
jest.mock('../collections/shareImage', () => ({ shareImage: jest.fn() }));
jest.mock('../drive/driveSettings', () => ({
  loadDriveSettings: () => ({ autoSave: false, saved: {}, deleted: [] }),
}));

const agumon = { number: 'BT1-010', name: 'Agumon' };
const gabumon = { number: 'BT1-029', name: 'Gabumon' };
const patamon = { number: 'BT1-048', name: 'Patamon' };
const catalog = new CardCatalog([agumon, gabumon]);

const collectionOf = (id: string, name: string, ...cards: Card[]) =>
  cards.reduce(
    (collection, card) => changeCollection(collection, { type: 'scanned', card }),
    createCollection(id, name),
  );
const box1 = collectionOf('box1', 'Box 1', agumon, gabumon, agumon);
const box2 = collectionOf('box2', 'Box 2', gabumon);

const open = (initialUrl = '/') => renderRouter('./src/app', { initialUrl });
let scanCount = 0;
const scan = (card: Card) => act(async () => mockDetect({ card, scanCount: ++scanCount }));
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.press(button(name));
const swipeTo = async (index: number) => {
  const arts = () => screen.getByTestId('arts'); // Starts over once its width is known.
  await fireEvent(arts(), 'layout', { nativeEvent: { layout: { width: 300 } } });
  await fireEvent.scroll(arts(), { nativeEvent: { contentOffset: { x: index * 300, y: 0 } } });
};
const choose = async (item: string) => {
  await press('Menu');
  await press(item);
};
const savedCards = (name: string) =>
  (mockSave.mock.lastCall![0] as Collection[])
    .find((collection) => collection.name === name)
    ?.scans.map(({ card }) => card.name);

/** Replaces Android's back gesture in the tests around it. */
function mockBackGesture() {
  const handlers = new Set<() => boolean | null | undefined>();
  /** Whether the app handles the gesture. If not, Android closes it. */
  const goBack = async () => {
    let isHandled = false;
    await act(async () => {
      isHandled = [...handlers].reverse().some((handler) => handler());
    });
    return isHandled;
  };

  beforeEach(() => {
    handlers.clear();
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, handler) => {
      handlers.add(handler as () => boolean);
      return { remove: () => handlers.delete(handler as () => boolean) };
    });
  });
  afterEach(() => jest.restoreAllMocks());
  return goBack;
}

beforeEach(() => {
  mockArts = [0];
  mockPrices = null;
  jest.clearAllMocks();
  scanCount = 0;
  mockShowCollectionImages = false;
  mockShowDeckImages = true;
  mockShowPictures = true;
  mockLastTab = 'index';
  mockLoad.mockReturnValue([box1, box2]);
  mockSave.mockReset();
  mockDevice = { id: 'back' };
  mockPermission = { hasPermission: true, canRequestPermission: false };
  mockCatalogState = { status: 'ready', catalog };
});

test.each([
  ['a collection', '/collection/box2', 'Show card 1, Gabumon, BT1-029'],
  ['a deck', '/collection/deck', 'Show 1 of Gabumon, BT1-029'],
  ['the search in collections', '/', 'Show Gabumon, BT1-029'],
  ['the search in decks', '/decks', 'Show Gabumon, BT1-029'],
  ['adding by name', '/collection/box2/add', 'Choose Gabumon, BT1-029'],
])('%s has an image in each row', async (_, url, row) => {
  mockShowDeckImages = false;
  mockLoad.mockReturnValue([box2, createCollection('deck', 'Deck', [gabumon], true)]);
  await open(url);
  const search = screen.queryByLabelText(/^Search/);
  if (search) await fireEvent.changeText(search, 'gabumon');
  const [image] = button(row).queryAll(({ type }) => type === 'Image');
  expect(image).toHaveProp('source', {
    uri: 'https://world.digimoncard.com/images/cardlist/card/BT1-029.png',
  });
});

describe('the estimated value', () => {
  test.each([
    ['a collection', false],
    ['a deck', true],
  ])('is at the top of %s', async (_, isDeck) => {
    mockPrices = { day: '2026-12-30', usd: { 'BT1-010': 1000.25, 'BT1-029': 0.5 } };
    mockLoad.mockReturnValue([{ ...box1, isDeck }]);
    await open('/collection/box1');
    expect(screen.getByText('Estimated value: $2,001.00')).toBeOnTheScreen();
  });

  describe('says how many cards have no price, and shows which', () => {
    beforeEach(() => {
      mockPrices = { day: '2026-12-30', usd: { 'BT1-010': 1.5 } };
    });

    test('with their places in a collection', async () => {
      await open('/collection/box1');
      expect(screen.getByText('Estimated value: $3.00')).toBeOnTheScreen();
      await press(/Without a price for 1 card/);
      expect(screen).toHavePathname('/collection/box1/unpriced');
      expect(screen.queryByRole('button', { name: /Agumon/ })).toBeNull();
      await press('Show card 2, Gabumon, BT1-029');
      expect(screen).toHavePathname('/card/BT1-029');
      expect(screen).toHaveSearchParams({ number: 'BT1-029', collectionId: 'box1', scanIds: '2' });
    });

    test('with their number of copies in a deck', async () => {
      mockLoad.mockReturnValue([
        createCollection('deck', 'Deck', [gabumon, agumon, gabumon, patamon], true),
      ]);
      await open('/collection/deck');
      await press(/Without a price for 3 cards/);
      expect(button('Show 1 of Patamon, BT1-048')).toBeOnTheScreen();
      await press('Show 2 of Gabumon, BT1-029');
      expect(screen).toHaveSearchParams({
        number: 'BT1-029',
        collectionId: 'deck',
        scanIds: '1,3',
      });
    });
  });

  test.each([
    ['all cards have a price', '/collection/box1/unpriced', 'All cards have a price.'],
    ['the collection is gone', '/collection/gone/unpriced', 'This collection no longer exists.'],
  ])('has a list of cards without a price that says if %s', async (_, url, message) => {
    mockPrices = { day: '2026-12-30', usd: { 'BT1-010': 1.5, 'BT1-029': 1 } };
    await open(url);
    expect(screen.getByText(message)).toBeOnTheScreen();
  });

  test('has an empty list of cards without a price if there are no prices', async () => {
    await open('/collection/box1/unpriced');
    expect(screen.queryByRole('button', { name: /Show card/ })).toBeNull();
  });

  test('is not there if no price is known', async () => {
    mockPrices = { day: '2026-12-30', usd: { 'BT1-010': 1.5 } };
    await open('/collection/box2');
    expect(screen.queryByText(/Estimated value/)).toBeNull();
  });
});

describe('the list of collections', () => {
  test('sorts collections by name, with numbers by their value', async () => {
    const box10 = collectionOf('box10', 'Box 10');
    mockLoad.mockReturnValue([box10, box2, box1]);
    await open();
    const names = screen.getAllByText(/^Box \d+$/).map(({ props }) => props.children);
    expect(names).toEqual(['Box 1', 'Box 2', 'Box 10']);
  });

  test('shows each collection with its size, and opens it', async () => {
    await open();
    expect(button(/Box 1.*3 cards/)).toBeOnTheScreen();
    await press(/Box 2.*1 card/);
    expect(screen).toHavePathname('/collection/box2');
    expect(mockSave).not.toHaveBeenCalled();
  });

  describe('has a menu on a long press', () => {
    const hold = (name: RegExp, pageX = 100, pageY = 200) =>
      fireEvent(button(name), 'longPress', { nativeEvent: { pageX, pageY } });

    test('that can be closed without choosing an action', async () => {
      await open();
      await hold(/Box 1/);
      expect(screen).toHavePathname('/');
      expect(button('Export')).toBeOnTheScreen();
      expect(button('Make a deck from this')).toBeOnTheScreen();
      await press('Close menu');
      expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
      expect(mockSave).not.toHaveBeenCalled();
    });

    test('that stays within the screen', async () => {
      const { width, height } = Dimensions.get('window');
      await open();
      await hold(/Box 2/, width, height - 10);
      const style = StyleSheet.flatten(button('Delete').parent!.props.style);
      expect(style).toMatchObject({ bottom: 10, left: width - style.width - 8 });
      expect(style.top).toBeUndefined();
    });

    test('that renames the collection and returns to the list', async () => {
      await open();
      await hold(/Box 2/);
      await press('Rename');
      await fireEvent.changeText(screen.getByLabelText('Collection name'), 'Binder');
      await press('Save');
      expect(screen).toHavePathname('/');
      expect(mockSave).toHaveBeenLastCalledWith([box1, { ...box2, name: 'Binder' }]);
    });

    test('that deletes the collection only after confirmation', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      await open();
      await hold(/Box 1/);
      await press('Delete');
      expect(alert.mock.lastCall![0]).toBe('Delete Box 1?');
      expect(mockSave).not.toHaveBeenCalled();
      const confirm = alert.mock.lastCall![2]!.find(({ text }) => text === 'Delete')!;
      await act(async () => confirm.onPress!());
      expect(screen).toHavePathname('/');
      expect(mockSave).toHaveBeenLastCalledWith([box2]);
    });
  });

  test.each([
    ['collection', '/', box1],
    ['deck', '/decks', createCollection('deck', 'Deck', [], true)],
  ])('deletes a %s that is swiped, but only after confirmation', async (kind, url, swiped) => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockLoad.mockReturnValue([swiped, box2]);
    await open(url);
    await act(async () => {
      fireGestureHandler(getByGestureTestId(`swipe-${swiped.id}`), [
        { state: State.BEGAN },
        { state: State.ACTIVE, translationX: 150 },
        { state: State.END, translationX: 150 },
      ]);
      jest.advanceTimersByTime(0); // The gesture calls back in a microtask, which is faked too.
    });
    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert.mock.lastCall![0]).toBe(`Delete ${swiped.name}?`);
    expect(alert.mock.lastCall![1]).toContain(`This removes the ${kind}`);
    expect(mockSave).not.toHaveBeenCalled();
    const confirm = alert.mock.lastCall![2]!.find(({ text }) => text === 'Delete')!;
    await act(async () => confirm.onPress!());
    expect(screen).toHavePathname(url);
    expect(mockSave).toHaveBeenLastCalledWith([box2]);
  });

  test('leads from a new name to scanning, and from there to the collection', async () => {
    mockLoad.mockReturnValue([]);
    await open();
    expect(screen.getByText(/No collections yet/)).toBeOnTheScreen();
    await press('New collection');
    await fireEvent.changeText(screen.getByLabelText('Collection name'), ' Binder ');
    await press('Start scanning');
    expect(screen.getByText('Place a card in view of the camera')).toBeOnTheScreen();
    await scan(agumon);
    await press('Done');
    expect(button('Remove card 1, Agumon')).toBeOnTheScreen();
    expect(savedCards('Binder')).toEqual(['Agumon']);

    await testRouter.back();
    expect(screen).toHavePathname('/');
  });

  test('requires a name that is not used yet', async () => {
    await open('/new');
    const field = screen.getByLabelText('Collection name');
    expect(button('Start scanning')).toBeDisabled();
    await fireEvent.changeText(field, 'box 1');
    expect(
      screen.getByText('You already have a collection or deck with this name.'),
    ).toBeOnTheScreen();
    await fireEvent(field, 'submitEditing');
    expect(screen).toHavePathname('/new');
    expect(mockSave).not.toHaveBeenCalled();
  });
});

describe('the primary picture', () => {
  const pictureOf = (name: RegExp) =>
    button(name).queryAll(({ type }) => type === 'Image')[0]?.props.source.uri;
  const urlOf = ({ number }: Card) =>
    `https://world.digimoncard.com/images/cardlist/card/${number}.png`;
  const hold = (name: string) =>
    fireEvent(button(name), 'longPress', { nativeEvent: { pageX: 100, pageY: 200 } });
  const levels = new CardCatalog(
    [agumon, gabumon].map((card, index) => ({
      ...card,
      details: {
        type: 'Digimon',
        level: 3 + index,
        colors: [],
        traits: [],
        effects: {},
        keywords: [],
      },
    })),
  );
  const deck = createCollection('deck', 'Deck', [agumon, agumon, gabumon], true);

  test('is the first card of a collection, and none if it is empty', async () => {
    mockLoad.mockReturnValue([box1, createCollection('empty', 'Empty')]);
    await open();
    expect(pictureOf(/Box 1/)).toBe(urlOf(agumon));
    expect(pictureOf(/Empty/)).toBeUndefined();
  });

  test('can be turned off in the settings, and on again', async () => {
    jest.mocked(readSavedCards).mockResolvedValue(null);
    await open();
    const toggle = () => screen.getByRole('switch', { name: 'Show pictures' });
    for (const isOn of [false, true]) {
      await press('Settings');
      expect(toggle()).toHaveProp('value', !isOn);
      await fireEvent(toggle(), 'valueChange', isOn);
      expect(toggle()).toHaveProp('value', isOn);
      await testRouter.back();
      expect(pictureOf(/Box 1/)).toBe(isOn ? urlOf(agumon) : undefined);
    }
    expect(mockShowPictures).toBe(true);
  });

  test('can be turned off by pressing anywhere in the row of the setting', async () => {
    jest.mocked(readSavedCards).mockResolvedValue(null);
    await open('/settings');
    for (const isOn of [false, true]) {
      await fireEvent.press(screen.getByTestId('switch-row'));
      expect(screen.getByRole('switch', { name: 'Show pictures' })).toHaveProp('value', isOn);
      expect(mockShowPictures).toBe(isOn);
    }
  });

  test('is the highest Digimon of a deck, once the card list is there', async () => {
    mockLoad.mockReturnValue([deck]);
    mockCatalogState = { status: 'loading' };
    await open('/decks');
    expect(pictureOf(/Deck, .* box/)).toBeUndefined();
    await screen.unmount();

    mockCatalogState = { status: 'ready', catalog: levels };
    await open('/decks');
    expect(pictureOf(/Deck, .* box/)).toBe(urlOf(gabumon));
    await screen.unmount();

    mockCatalogState = { status: 'error', retry: jest.fn() };
    await open('/decks');
    expect(pictureOf(/Deck, .* box/)).toBe(urlOf(agumon));
  });

  test.each([
    ['a collection', box1, 'Show card 2, Gabumon, BT1-029', 2, gabumon],
    ['a deck', deck, 'Show 2 of Agumon, BT1-010', 1, agumon],
  ])(
    'can be picked with a long press in %s, as a list or images',
    async (_, collection, listed, primaryScanId, card) => {
      mockCatalogState = { status: 'ready', catalog: levels };
      for (const showImages of [false, true]) {
        mockShowCollectionImages = showImages;
        mockShowDeckImages = showImages;
        mockSave.mockReset();
        mockLoad.mockReturnValue([collection]);
        const row = new RegExp(`${collection.name}.*3 cards`);
        await open(collection.isDeck ? '/decks' : '/');
        expect(pictureOf(row)).not.toBe(urlOf(card));
        await press(row);
        await hold(listed);
        await press('Set as primary picture');
        expect(mockSave).toHaveBeenLastCalledWith([{ ...collection, primaryScanId }]);
        await testRouter.back();
        expect(pictureOf(row)).toBe(urlOf(card));
        await screen.unmount();
      }
    },
  );
});

describe('searching', () => {
  const search = async (query: string) => {
    await open();
    await fireEvent.changeText(screen.getByLabelText('Search cards'), query);
  };

  test('shows which collections have the card, and then its places', async () => {
    await search('agumon');
    expect(screen.queryByText('Box 2')).toBeNull();
    await press(/Box 1.*2×/);
    expect(screen).toHavePathname('/collection/box1/card/BT1-010');
    expect(screen.getByText('Card 1')).toBeOnTheScreen();
    expect(screen.getByText('2 cards on top of it')).toBeOnTheScreen();
    expect(screen.getByText('Card 3')).toBeOnTheScreen();
    expect(screen.getByText('0 cards on top of it')).toBeOnTheScreen();
    expect(screen.queryByText('Card 2')).toBeNull();
  });

  describe('goes back', () => {
    const goBack = mockBackGesture();

    test('to all collections first, and only then out of the app', async () => {
      await search('agumon');
      expect(screen.queryByText('Box 2')).toBeNull();
      expect(await goBack()).toBe(true);
      expect(screen.getByLabelText('Search cards')).toHaveProp('value', '');
      expect(screen.getByText('Box 2')).toBeOnTheScreen();
      expect(await goBack()).toBe(false);
    });

    test('from a card without clearing the search', async () => {
      await search('agumon');
      await press(/Box 1.*2×/);
      expect(await goBack()).toBe(true);
      expect(screen).toHavePathname('/');
      expect(screen.getByLabelText('Search cards')).toHaveProp('value', 'agumon');
      expect(await goBack()).toBe(true);
      expect(screen.getByLabelText('Search cards')).toHaveProp('value', '');
    });
  });

  test('finds owned cards in decks, and not in the collection they are from', async () => {
    mockLoad.mockReturnValue([
      box1,
      box2,
      createCollection('red', 'Red', [agumon, gabumon, patamon], true, 1),
      createCollection('blue', 'Blue', [agumon, agumon], true, 2),
    ]);
    await search('gabumon');
    expect(button(/Red.*1×/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Blue/ })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Search cards'), 'patamon');
    expect(screen.getByText('You have no matching card.')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Search cards'), 'agumon');
    expect(screen.queryByRole('button', { name: /Box/ })).toBeNull();
    await press(/Blue.*1×/);
    expect(screen).toHavePathname('/collection/blue');
  });

  test('says when no collection has the card', async () => {
    await search('patamon');
    expect(screen.getByText('You have no matching card.')).toBeOnTheScreen();
  });

  test('says when the card has left the collection', async () => {
    await open('/collection/box2/card/BT1-010');
    expect(screen.getByText('This card is not in Box 2.')).toBeOnTheScreen();
  });
});

describe('the cards that are in decks', () => {
  const red = createCollection('red', 'Red', [agumon], true, 1);
  const openDecks = () => press(/^Decks.*1 card/);

  test.each([false, true])(
    'have left their collection for another (images: %s)',
    async (images) => {
      mockShowCollectionImages = images;
      mockLoad.mockReturnValue([box1, red]);
      await open();
      expect(button(/Box 1.*2 cards/)).toBeOnTheScreen();
      await openDecks();
      const inDeck = 'Show card 1, Agumon, BT1-010, In deck: Red';
      expect(screen.getByText('In deck: Red')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Add by name' })).toBeNull();
      await fireEvent(button(inDeck), 'longPress', { nativeEvent: { pageX: 1, pageY: 1 } });
      expect(screen.queryByRole('button', { name: 'Close menu' })).toBeNull();
      await press('Menu');
      expect(button('Export')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: /Delete|Rename|Invert/ })).toBeNull();
      await press('Close menu');
      await press(inDeck);
      expect(screen).toHavePathname('/card/BT1-010');
      await testRouter.back();
      await testRouter.back();

      await press(/Box 1.*2 cards/);
      expect(button('Show card 1, Gabumon, BT1-029')).toBeOnTheScreen();
      expect(button('Show card 2, Agumon, BT1-010')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: /^Show card 3/ })).toBeNull();
      expect(mockSave).not.toHaveBeenCalled();
    },
  );

  test('are not there without a deck', async () => {
    await open('/collection/in-decks');
    expect(screen.getByText('This collection no longer exists.')).toBeOnTheScreen();
  });

  test.each([
    [[agumon], '1 card from it is in a deck, and stays there.'],
    [[agumon, gabumon], '2 cards from it are in decks, and stay there.'],
  ])('are mentioned before their collection is deleted: %#', async (cards, message) => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockLoad.mockReturnValue([box1, createCollection('red', 'Red', cards, true, 1)]);
    await open('/collection/box1');
    await choose('Delete');
    expect(alert.mock.lastCall![1]).toContain(message);
  });

  test('do not count while scanning, but new cards do, even if a deck waits for them', async () => {
    const deck = createCollection('red', 'Red', [gabumon, agumon, agumon, patamon], true, 1);
    mockLoad.mockReturnValue([box1, box2, deck]);
    await open('/collection/box1/scan');
    expect(screen.getByText('Place a card in view of the camera')).toBeOnTheScreen();
    await scan(agumon);
    expect(screen.getByText('Box 1: 1 card')).toBeOnTheScreen();
    await scan(patamon);
    expect(screen.getByText('Box 1: 2 cards')).toBeOnTheScreen();
    expect(screen.getByLabelText('1 of Patamon')).toBeOnTheScreen();
    await press('Remove one Patamon');
    expect(savedCards('Box 1')).toEqual(['Agumon', 'Gabumon', 'Agumon', 'Agumon']);
  });
});

describe('a card for a deck that several collections have', () => {
  const both = [box1, collectionOf('box2', 'Box 2', gabumon, { ...agumon, art: 1 })];
  const deck = (...cards: Card[]) => createCollection('red', 'Red', cards, true, 1, 'box1');
  const question = 'Take Agumon from which collection?';
  const addAgumon = async () => {
    await fireEvent.changeText(screen.getByLabelText('Search all cards'), 'agumon');
    await press('Choose Agumon, BT1-010');
    await press('Add to deck');
  };
  const sources = () =>
    (mockSave.mock.lastCall![0] as Collection[])
      .find(({ id }) => id === 'red')!
      .scans.map(({ takenFromId }) => takenFromId);

  test('is taken from the one that is picked, when adding by name', async () => {
    mockLoad.mockReturnValue([...both, deck()]);
    await open('/collection/red/add');
    await addAgumon();
    expect(screen.getByRole('header', { name: question })).toBeOnTheScreen();
    expect(screen.getByText('2× Normal art\nTakes card 1 of 3')).toBeOnTheScreen();
    expect(screen.getByText('1× Alternate art 1\nTakes card 2 of 2')).toBeOnTheScreen();
    expect(mockSave).not.toHaveBeenCalled();
    await press(/^Box 2.*Takes/);
    expect(screen.queryByText(question)).toBeNull();
    expect(sources()).toEqual(['box2']);

    // Only one collection has it now.
    await press('Add by name');
    await addAgumon();
    expect(screen.queryByText(question)).toBeNull();
    expect(sources()).toEqual(['box2', 'box1']);
  });

  test('is not added if that is canceled, in the list of a deck', async () => {
    mockShowDeckImages = false;
    mockLoad.mockReturnValue([...both, deck(agumon)]);
    await open('/collection/red');
    await press('Add one Agumon, BT1-010');
    expect(screen.getByText('1× Normal art\nTakes card 2 of 2')).toBeOnTheScreen();
    await press('Cancel');
    expect(screen.queryByText(question)).toBeNull();
    expect(mockSave).not.toHaveBeenCalled();
    await press('Add one Agumon, BT1-010');
    await press(/^Box 1/);
    expect(sources()).toEqual(['box1', 'box1']);
  });
});

describe('cards that leave a deck', () => {
  const both = [box1, box2];
  const planned = (...cards: Card[]) => createCollection('red', 'Red', cards, true, 1, 'box1');
  const saved = () =>
    (mockSave.mock.lastCall![0] as Collection[]).map(({ name, scans }) => [
      name,
      ...scans.map(({ card }) => card.name),
    ]);
  const question = 'Put Agumon in which collection?';
  const remove = () => press('Remove one Agumon, BT1-010');

  beforeEach(() => {
    mockShowDeckImages = false;
  });

  test('are put on top of the collection that is picked', async () => {
    mockLoad.mockReturnValue([...both, planned(agumon)]);
    await open('/collection/red');
    await remove();
    expect(screen.getByRole('header', { name: question })).toBeOnTheScreen();
    await press('Cancel');
    expect(mockSave).not.toHaveBeenCalled();
    await remove();
    await press(/^Box 2/);
    expect(screen.queryByText(question)).toBeNull();
    expect(saved()).toEqual([
      ['Box 1', 'Gabumon', 'Agumon'],
      ['Box 2', 'Gabumon', 'Agumon'],
      ['Red'],
    ]);
  });

  test('are gone from everywhere with none', async () => {
    mockLoad.mockReturnValue([...both, planned(agumon)]);
    await open('/collection/red');
    await remove();
    await press(/^None/);
    expect(saved()).toEqual([['Box 1', 'Gabumon', 'Agumon'], ['Box 2', 'Gabumon'], ['Red']]);
  });

  test('are also asked about if they were scanned into the deck', async () => {
    mockLoad.mockReturnValue([...both, createCollection('red', 'Red', [agumon], true)]);
    await open('/collection/red');
    await remove();
    await press(/^Box 1/);
    expect(saved()[0]).toEqual(['Box 1', 'Agumon', 'Gabumon', 'Agumon', 'Agumon']);
  });

  test('are not asked about while there are unowned copies, which go first', async () => {
    mockLoad.mockReturnValue([...both, planned(agumon, agumon, agumon)]);
    await open('/collection/red');
    await remove();
    expect(screen.queryByText(question)).toBeNull();
    expect(saved().at(-1)).toEqual(['Red', 'Agumon', 'Agumon']);
    await remove();
    expect(screen.getByText(question)).toBeOnTheScreen();
  });

  describe('when it is deleted', () => {
    const openDelete = async (...cards: Card[]) => {
      mockLoad.mockReturnValue([...both, planned(...cards)]);
      await open('/decks');
      await fireEvent(button(/^Red/), 'longPress', { nativeEvent: { pageX: 1, pageY: 1 } });
      await press('Delete');
      expect(screen.getByRole('header', { name: 'Delete Red?' })).toBeOnTheScreen();
    };

    test('all go to the collection that is picked', async () => {
      await openDelete(gabumon, agumon, patamon);
      expect(screen.getByText('Choose where to put the 2 cards that you own.')).toBeOnTheScreen();
      await press(/^Box 2/);
      expect(saved()).toEqual([
        ['Box 1', 'Agumon'],
        ['Box 2', 'Gabumon', 'Gabumon', 'Agumon'],
      ]);
    });

    test('can be gone, but only after confirmation', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      await openDelete(agumon);
      expect(screen.getByText('Choose where to put Agumon, BT1-010.')).toBeOnTheScreen();
      await press(/^None/);
      expect(alert.mock.lastCall![1]).toMatch(/^Its owned cards are deleted/);
      expect(mockSave).not.toHaveBeenCalled();
      const confirm = alert.mock.lastCall![2]!.find(({ text }) => text === 'Delete')!;
      await act(async () => confirm.onPress!());
      expect(saved()).toEqual([
        ['Box 1', 'Gabumon', 'Agumon'],
        ['Box 2', 'Gabumon'],
      ]);
    });
  });
});

describe('a collection', () => {
  test('lists every card in order and removes only the chosen one', async () => {
    await open('/collection/box1');
    expect(screen.getByText('3 cards')).toBeOnTheScreen();
    await press('Remove card 1, Agumon');
    expect(button('Remove card 1, Gabumon')).toBeOnTheScreen();
    expect(button('Remove card 2, Agumon')).toBeOnTheScreen();
    expect(savedCards('Box 1')).toEqual(['Gabumon', 'Agumon']);
    expect(savedCards('Box 2')).toEqual(['Gabumon']);
  });

  test('can be inverted to show the top of the stack first, without changing the stack', async () => {
    mockLoad.mockReturnValue([collectionOf('box1', 'Box 1', agumon, gabumon, patamon)]);
    await open('/collection/box1');
    const rows = () =>
      screen
        .getAllByRole('button', { name: /^Show card/ })
        .map((row) => row.props.accessibilityLabel);
    const bottomFirst = [
      'Show card 1, Agumon, BT1-010',
      'Show card 2, Gabumon, BT1-029',
      'Show card 3, Patamon, BT1-048',
    ];
    expect(rows()).toEqual(bottomFirst);

    await choose('Invert list');
    expect(screen.getByText('Top of the stack first')).toBeOnTheScreen();
    expect(rows()).toEqual([...bottomFirst].reverse());
    expect(mockSave).not.toHaveBeenCalled();

    await press('Remove card 3, Patamon');
    expect(savedCards('Box 1')).toEqual(['Agumon', 'Gabumon']);
    expect(rows()).toEqual(['Show card 2, Gabumon, BT1-029', 'Show card 1, Agumon, BT1-010']);

    await choose('Invert list');
    expect(rows()).toEqual(bottomFirst.slice(0, 2));
  });

  test('can be shown as images in the order of the stack, which open the details', async () => {
    await open('/collection/box1');
    await choose('Show images');
    const tiles = screen.getAllByRole('button', { name: /^Show card/ });
    expect(tiles.map((tile) => tile.props.accessibilityLabel)).toEqual([
      'Show card 1, Agumon, BT1-010',
      'Show card 2, Gabumon, BT1-029',
      'Show card 3, Agumon, BT1-010',
    ]);
    const [image] = tiles[1].queryAll(({ type }) => type === 'Image');
    expect(image).toHaveProp('source', {
      uri: 'https://world.digimoncard.com/images/cardlist/card/BT1-029.png',
    });
    expect(screen.queryByRole('button', { name: /^Remove card/ })).toBeNull();

    await choose('Invert list');
    await press('Show card 2, Gabumon, BT1-029');
    expect(screen).toHavePathname('/card/BT1-029');
    await testRouter.back();

    await choose('Show list');
    expect(button('Remove card 3, Agumon')).toBeOnTheScreen();
    expect(mockSave).not.toHaveBeenCalled();
  });

  test('lets a card be removed from the images with a long press', async () => {
    await open('/collection/box1');
    await choose('Show images');
    const hold = (name: string) =>
      fireEvent(button(name), 'longPress', { nativeEvent: { pageX: 100, pageY: 200 } });
    await hold('Show card 2, Gabumon, BT1-029');
    expect(screen).toHavePathname('/collection/box1');
    await press('Close menu');
    expect(screen.queryByRole('button', { name: 'Remove card 2' })).toBeNull();
    expect(mockSave).not.toHaveBeenCalled();

    await choose('Invert list');
    await hold('Show card 3, Agumon, BT1-010');
    await press('Remove card 3');
    expect(savedCards('Box 1')).toEqual(['Agumon', 'Gabumon']);
    expect(screen.queryByRole('button', { name: 'Close menu' })).toBeNull();
  });

  describe('lets cards be selected to move them', () => {
    const goBack = mockBackGesture();
    const select = (name: string) =>
      fireEvent.press(screen.getByRole('checkbox', { name: `Select card ${name}` }));

    test.each(['list', 'images'])('in the %s, and only then', async (view) => {
      mockShowCollectionImages = view === 'images';
      await open('/collection/box1');
      await choose('Move cards');
      expect(screen.queryByRole('button', { name: /^(Remove card|Add by name|Scan)/ })).toBeNull();
      expect(button('Move 0 cards')).toBeDisabled();
      await select('1, Agumon, BT1-010');
      await select('2, Gabumon, BT1-029');
      await select('1, Agumon, BT1-010');
      expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(1);
      expect(screen).toHavePathname('/collection/box1');

      // The view can still be changed, but nothing else.
      await press('Menu');
      expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
      await press('Invert list');
      await press('Move 1 card');
      await press(/^Box 2.*On top/);
      expect(savedCards('Box 1')).toEqual(['Agumon', 'Agumon']);
      expect(savedCards('Box 2')).toEqual(['Gabumon', 'Gabumon']);
      expect(screen.queryByRole('checkbox')).toBeNull();
      expect(button('Scan cards')).toBeOnTheScreen();
    });

    test('until the back gesture', async () => {
      await open('/collection/box1');
      await choose('Move cards');
      await select('1, Agumon, BT1-010');
      expect(await goBack()).toBe(true);
      expect(screen.queryByRole('checkbox')).toBeNull();
      expect(screen).toHavePathname('/collection/box1');
      expect(await goBack()).toBe(false);
      expect(mockSave).not.toHaveBeenCalled();
    });

    test('unless there is no other collection', async () => {
      mockLoad.mockReturnValue([box1, { ...box2, isDeck: true }]);
      await open('/collection/box1');
      await press('Menu');
      expect(button('Invert list')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Move cards' })).toBeNull();
      await press('Close menu');
      await fireEvent(button('Show card 2, Gabumon, BT1-029'), 'longPress', {
        nativeEvent: { pageX: 1, pageY: 1 },
      });
      expect(button('Remove card 2')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Move card 2' })).toBeNull();
    });
  });

  test('is shown the way that was last chosen for any collection', async () => {
    await open('/collection/box1');
    await choose('Show images');
    await screen.unmount();

    await open('/collection/box2');
    expect(screen.queryByRole('button', { name: /^Remove card/ })).toBeNull();
    await choose('Show list');
    await screen.unmount();

    await open('/collection/box1');
    expect(button('Remove card 3, Agumon')).toBeOnTheScreen();
  });

  test('keeps its actions in a menu, which can be closed without choosing one', async () => {
    await open('/collection/box1');
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    await press('Menu');
    expect(button('Delete')).toBeOnTheScreen();
    await press('Close menu');
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    expect(mockSave).not.toHaveBeenCalled();
  });

  test('has its name cleared with the × while renaming', async () => {
    await open('/collection/box1');
    await choose('Rename');
    await press('Clear collection name');
    expect(screen.getByLabelText('Collection name').props.value).toBe('');
    expect(screen.queryByRole('button', { name: 'Clear collection name' })).toBeNull();
    expect(button('Save')).toBeDisabled();
  });

  test('can be renamed, but not to a name that is taken', async () => {
    await open('/collection/box1');
    await choose('Rename');
    const field = screen.getByLabelText('Collection name');
    expect(field.props.value).toBe('Box 1');
    await fireEvent.changeText(field, 'Box 2');
    expect(button('Save')).toBeDisabled();
    await fireEvent.changeText(field, 'BOX 1 ');
    await press('Save');
    expect(screen).toHavePathname('/collection/box1');
    expect(mockSave).toHaveBeenLastCalledWith([{ ...box1, name: 'BOX 1' }, box2]);
  });

  test('is deleted only after confirmation', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await open();
    await press(/Box 1/);
    await choose('Delete');
    expect(mockSave).not.toHaveBeenCalled();
    const confirm = alert.mock.lastCall![2]!.find(({ text }) => text === 'Delete')!;
    await act(async () => confirm.onPress!());
    expect(screen).toHavePathname('/');
    expect(screen.queryByText('Box 1')).toBeNull();
    expect(mockSave).toHaveBeenLastCalledWith([box2]);
  });

  test.each([
    '/collection/gone',
    '/collection/gone/rename',
    '/collection/gone/color',
    '/collection/gone/add',
    '/collection/gone/add/BT1-010',
    '/collection/gone/export',
    '/collection/gone/image',
    '/collection/gone/scan',
    '/collection/gone/card/BT1-010',
    '/collection/gone/statistics',
    '/collection/gone/unowned',
  ])('may no longer exist: %s', async (url) => {
    await open(url);
    expect(screen.getByText('This collection no longer exists.')).toBeOnTheScreen();
  });
});

test('loads the first images of the Cards tab before it is opened', async () => {
  await open();
  expect(preloadCardPhotos).toHaveBeenCalledTimes(1);
  const [photoIds] = jest.mocked(preloadCardPhotos).mock.lastCall!;
  expect(photoIds.slice(0, 2)).toEqual(['BT1-029', 'BT1-010']);
});

test('opening a collection loads the images of its cards, also of new ones', async () => {
  await open();
  await press(/Box 2.*1 card/);
  expect(preloadCardPhotos).toHaveBeenLastCalledWith(['BT1-029']);
  await press('Scan cards');
  await scan(agumon);
  expect(preloadCardPhotos).toHaveBeenLastCalledWith(['BT1-029', 'BT1-010']);
});

describe('card details', () => {
  const detailed = new CardCatalog([
    {
      ...agumon,
      details: {
        type: 'Digimon',
        colors: ['Red', 'Black'],
        level: 3,
        digivolveCost: 0,
        alternateDigivolutions: [
          { cost: 2, text: '[Digivolve] [Koromon]: Cost 2' },
          { text: '[Digivolve] Lv.2: Cost 1 for each of your security cards' },
          { cost: 0, text: '[App Fusion] [A] & [B]: Cost 0' },
        ],
        traits: ['Reptile'],
        effects: { main: '＜Blocker＞', inherited: '[Your Turn] Gain 1 memory.' },
        keywords: ['Blocker'],
      },
    },
  ]);

  test('open from a collection and show what is printed on the card', async () => {
    mockCatalogState = { status: 'ready', catalog: detailed };
    await open('/collection/box1');
    await press('Show card 3, Agumon, BT1-010');
    expect(screen).toHavePathname('/card/BT1-010');
    expect(screen.getByRole('header', { name: 'Agumon' })).toBeOnTheScreen();
    expect(screen.getByRole('image', { name: 'Image of BT1-010' })).toBeOnTheScreen();
    for (const fact of [
      'Color: Red, Black',
      'Level: 3',
      'Digivolve cost: 0',
      'Alternate digivolve cost: 2, 0',
      'DP: none',
      'Rarity: none',
      'Native effects: Blocker',
      'Keywords: Blocker',
    ]) {
      expect(screen.getByLabelText(fact)).toBeOnTheScreen();
    }
    expect(screen.getByRole('header', { name: 'Alternate digivolution' })).toBeOnTheScreen();
    expect(screen.getByText(/^\[Digivolve\] \[Koromon\]: Cost 2 /)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Inherited effect' })).toBeOnTheScreen();
    expect(screen.getByText('[Your Turn] Gain 1 memory.')).toBeOnTheScreen();
    expect(screen.queryByText('Security effect')).toBeNull();
    expect(mockSave).not.toHaveBeenCalled();
  });

  test('open from the search results, and may not be downloaded yet', async () => {
    await open();
    await fireEvent.changeText(screen.getByLabelText('Search cards'), 'gabumon');
    await press('Show Gabumon, BT1-029');
    expect(screen).toHavePathname('/card/BT1-029');
    expect(screen.getByText(/no details for this card yet/)).toBeOnTheScreen();
  });

  test('have the same name in lists and search results, as on TCGplayer', async () => {
    const examon = { number: 'BT20-045', name: 'Examon' };
    mockLoad.mockReturnValue([collectionOf('box', 'Box', examon)]);
    await open('/collection/box');
    expect(button('Show card 1, Examon ACE, BT20-045')).toBeOnTheScreen();
    expect(screen.getByText('Examon ACE')).toBeOnTheScreen();
    await open();
    await fireEvent.changeText(screen.getByLabelText('Search cards'), 'examon');
    expect(screen.getByText('Examon ACE')).toBeOnTheScreen();
    expect(button('Show Examon ACE, BT20-045')).toBeOnTheScreen();
  });

  test('show how many copies are owned, with links to where they are', async () => {
    mockLoad.mockReturnValue([box1, box2, createCollection('red', 'Red deck', [agumon], true)]);
    await open('/card/BT1-010');
    expect(screen.getByRole('header', { name: 'You have 3' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Box 2/ })).toBeNull();
    await press(/Box 1.*2×/);
    expect(screen).toHavePathname('/collection/box1/card/BT1-010');
    await testRouter.back();
    await press(/Red deck.*1×/);
    expect(screen).toHavePathname('/collection/red');
  });

  test('show how many copies of each art are owned, named like on TCGplayer', async () => {
    const floral = { ...agumon, art: 2 };
    mockLoad.mockReturnValue([collectionOf('box', 'Box', floral, agumon, floral)]);
    await open('/card/BT1-010');
    expect(screen.getByText('1× Normal art\n2× Agumon (Floral Fun)')).toBeOnTheScreen();
  });

  describe('have the market price', () => {
    beforeEach(() => {
      mockPrices = { day: '2026-12-30', usd: { 'BT1-010': 0.5, 'BT1-010_P2': 12.345 } };
    });

    test('of every art that has one', async () => {
      mockArts = [0, 1, 2];
      await open('/card/BT1-010');
      expect(await screen.findByText('TCGplayer, Dec 30, 2026')).toBeOnTheScreen();
      const rows = screen.getAllByText(/^\$/).map((price) => price.parent!);
      expect(rows).toHaveLength(2);
      expect(rows[0]).toHaveTextContent('Normal art$0.50');
      expect(rows[1]).toHaveTextContent(/^Agumon \(Floral Fun\)\$12\.3\d$/);
    });

    test('unless no art has one', async () => {
      await open('/card/BT1-029');
      expect(screen.queryByText('Market price')).toBeNull();
    });

    test('unless there are no prices at all', async () => {
      mockPrices = null;
      await open('/card/BT1-010');
      expect(screen.queryByText('Market price')).toBeNull();
    });
  });

  test('say when no copy is owned', async () => {
    await open('/card/BT1-048');
    expect(screen.getByRole('header', { name: 'You have none' })).toBeOnTheScreen();
  });

  test('explain that a card is not in the list', async () => {
    await open('/card/BT99-999');
    expect(screen.getByText('BT99-999')).toBeOnTheScreen();
    expect(screen.getByText(/no details for this card yet/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Open on TCGplayer' })).toBeNull();
  });

  test('open the card on TCGplayer', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await open('/card/BT1-010');
    await press('Open on TCGplayer');
    expect(openURL).toHaveBeenCalledWith(
      expect.stringMatching(/^https:\/\/www\.tcgplayer\.com\/.*q=Agumon$/),
    );
    openURL.mockRestore();
  });

  test('find tournament decks with the card', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await open('/card/BT1-010');
    await press('Find tournament decks');
    expect(openURL).toHaveBeenCalledWith(
      expect.stringMatching(/^https:\/\/digimon\.digilab\.cards\/decklists\?card=BT1-010&/),
    );
    openURL.mockRestore();
  });

  test('find meta decks named after a Digimon of level 6 or 7', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    const examon = {
      number: 'BT23-047',
      name: 'Examon',
      details: {
        type: 'Digimon' as const,
        colors: [],
        level: 6,
        traits: [],
        effects: {},
        keywords: [],
      },
    };
    mockCatalogState = { status: 'ready', catalog: new CardCatalog([examon]) };
    await open('/card/BT23-047');
    await press('Find meta decks');
    expect(openURL).toHaveBeenCalledWith(
      'https://digimon.digilab.cards/meta?search=Examon&format=all',
    );
    openURL.mockRestore();
  });

  test('leave out meta decks for other cards', async () => {
    mockCatalogState = { status: 'ready', catalog: detailed };
    await open('/card/BT1-010');
    expect(screen.getByRole('button', { name: 'Find tournament decks' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Find meta decks' })).toBeNull();
  });

  test('explain that TCGplayer could not be opened', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No browser'));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await open('/card/BT1-010');
    await press('Open on TCGplayer');
    expect(alert.mock.lastCall![0]).toBe('Could not open TCGplayer');
    openURL.mockRestore();
    alert.mockRestore();
  });

  test('show that the card list is loading', async () => {
    mockCatalogState = { status: 'loading' };
    await open('/card/BT1-010');
    expect(screen.getByText('Loading card list…')).toBeOnTheScreen();
  });

  test('offer a retry when the card list fails to download', async () => {
    const retry = jest.fn();
    mockCatalogState = { status: 'error', retry };
    await open('/card/BT1-010');
    await press('Try again');
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe('swapping the art', () => {
  // Has no stars or "SP", and there is no third alternate art.
  const boost = { number: 'P-035', name: 'Red Memory Boost!' };
  const openWith = async (...cards: Card[]) => {
    mockArts = [0, 1, 2, 4];
    mockLoad.mockReturnValue([collectionOf('box', 'Box', ...cards)]);
    await open('/collection/box');
  };
  const savedScans = () => (mockSave.mock.lastCall![0] as Collection[])[0].scans;

  test('changes one card of a collection, which keeps its place', async () => {
    await openWith(boost, agumon, boost);
    await press('Show card 1, Red Memory Boost!, P-035');
    expect(button('Use this art')).toBeDisabled();
    await swipeTo(3);
    await press('Use this art');
    expect(savedScans()).toEqual([
      { id: 1, card: { ...boost, art: 4 } },
      { id: 2, card: agumon },
      { id: 3, card: boost },
    ]);
    expect(button('Use this art')).toBeDisabled();
    expect(screen.getByText('P-035, alternate art 4')).toBeOnTheScreen();
    await act(async () => testRouter.back());
    expect(button('Show card 1, Red Memory Boost!, P-035, alternate art 4')).toBeOnTheScreen();
    expect(button('Show card 3, Red Memory Boost!, P-035')).toBeOnTheScreen();
  });

  test('names the card like its art on TCGplayer, with the stars that are known', async () => {
    await openWith(agumon, { ...agumon, stars: 2 });
    await press('Show card 2, Agumon, BT1-010 ★★');
    expect(screen.getByRole('header', { name: 'Agumon (Floral Fun)' })).toBeOnTheScreen();
    expect(screen.getByText('BT1-010 ★★')).toBeOnTheScreen();
    await act(async () => testRouter.back());
    await press('Show card 1, Agumon, BT1-010');
    expect(screen.getByRole('header', { name: 'Agumon' })).toBeOnTheScreen();
    await swipeTo(2);
    await press('Use this art');
    expect(screen.getByRole('header', { name: 'Agumon (Floral Fun)' })).toBeOnTheScreen();
    expect(screen.getByText('BT1-010')).toBeOnTheScreen();
  });

  test('changes the copies in a deck that are listed as one, but no other arts', async () => {
    mockArts = [0, 1, 2, 4];
    const cards = [{ ...boost, art: 1 }, boost, { ...boost, art: 2 }, boost];
    mockLoad.mockReturnValue([createCollection('deck', 'Deck', cards, true)]);
    await open('/collection/deck');
    const other = 'Show 1 of Red Memory Boost!, P-035, alternate art 2';
    for (const view of ['Show list', 'Show images', 'Show list']) {
      await choose(view);
      expect(button('Show 2 of Red Memory Boost!, P-035')).toBeOnTheScreen();
      expect(button('Show 1 of Red Memory Boost!, P-035, alternate art 1')).toBeOnTheScreen();
      expect(button(other)).toBeOnTheScreen();
    }
    await press('Show 2 of Red Memory Boost!, P-035');
    expect(button('Use this art for all copies (2)')).toBeDisabled();
    await swipeTo(1);
    await press('Use this art for all copies (2)');
    await press(/^It was this art all along/);
    expect(button('Use this art for all copies (2)')).toBeDisabled();
    expect(savedScans().map(({ card }) => card.art)).toEqual([1, 1, 2, 1]);
    await act(async () => testRouter.back());
    expect(button('Show 3 of Red Memory Boost!, P-035, alternate art 1')).toBeOnTheScreen();
    await press('Remove one Red Memory Boost!, P-035, alternate art 2');
    expect(savedScans().map(({ card }) => card.art)).toEqual([1, 1, 1]);
  });

  test('changes the copies in a deck one at a time', async () => {
    mockArts = [0, 1, 2, 4];
    mockLoad.mockReturnValue([createCollection('deck', 'Deck', [boost, boost, boost], true)]);
    await open('/collection/deck');
    await press('Show 3 of Red Memory Boost!, P-035');
    expect(button('Use this art for 1 copy')).toBeDisabled();
    await swipeTo(1);
    await press('Use this art for 1 copy');
    await press(/^It was this art all along/);
    expect(savedScans().map(({ card }) => card.art)).toEqual([undefined, undefined, 1]);
    // The others are still there to be swapped, but not the one that was.
    expect(button('Use this art for all copies (2)')).toBeEnabled();
    await swipeTo(2);
    await press('Use this art for 1 copy');
    await press(/^It was this art all along/);
    expect(savedScans().map(({ card }) => card.art)).toEqual([undefined, 2, 1]);
    // Both buttons stay, even for the last copy.
    expect(button('Use this art for all copies (1)')).toBeEnabled();
    await swipeTo(3);
    await press('Use this art for 1 copy');
    await press(/^It was this art all along/);
    expect(savedScans().map(({ card }) => card.art)).toEqual([4, 2, 1]);
    expect(button('Use this art for all copies (1)')).toBeDisabled();
    expect(button('Use this art for 1 copy')).toBeDisabled();
  });

  test('is disabled for a card without alternate arts', async () => {
    mockArts = [0];
    mockLoad.mockReturnValue([collectionOf('box', 'Box', boost)]);
    await open('/collection/box');
    await press('Show card 1, Red Memory Boost!, P-035');
    expect(button('Use this art')).toBeDisabled();
  });

  test('is not offered for a card that was not opened from a collection', async () => {
    mockArts = [0, 1];
    await open('/card/BT1-010');
    expect(button('Next art')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Use this art/ })).toBeNull();
  });
});

describe('adding by name', () => {
  const search = (query: string) =>
    fireEvent.changeText(screen.getByLabelText('Search all cards'), query);

  test('puts the chosen card on top of the stack, and leads back to it', async () => {
    await open();
    await press(/^Box 2/);
    await press('Add by name');
    expect(screen).toHavePathname('/collection/box2/add');
    await search('agu');
    expect(screen.queryByRole('button', { name: 'Choose Gabumon, BT1-029' })).toBeNull();
    await press('Choose Agumon, BT1-010');
    expect(screen).toHavePathname('/collection/box2/add/BT1-010');
    expect(screen.queryByLabelText('Search all cards')).toBeNull();
    expect(mockSave).not.toHaveBeenCalled();
    await press('Add to collection');
    expect(screen).toHavePathname('/collection/box2');
    expect(button('Show card 2, Agumon, BT1-010')).toBeOnTheScreen();
    expect(savedCards('Box 2')).toEqual(['Gabumon', 'Agumon']);
    expect(savedCards('Box 1')).toEqual(['Agumon', 'Gabumon', 'Agumon']);
    // The search is not in between.
    await act(async () => testRouter.back());
    expect(screen).toHavePathname('/');
  });

  test('shows how many copies of each card are owned', async () => {
    mockLoad.mockReturnValue([collectionOf('box', 'Box', agumon, { ...agumon, art: 1 })]);
    await open('/collection/box/add');
    await search('mon');
    expect(screen.getByText('2')).toBeOnTheScreen();
    expect(button('Choose Agumon, BT1-010')).toHaveProp('accessibilityHint', '2 owned');
    expect(button('Choose Gabumon, BT1-029')).not.toHaveProp('accessibilityHint', '0 owned');
    expect(screen.queryByText('0')).toBeNull();
  });

  test('goes back to the search without adding the card', async () => {
    await open('/collection/box2/add');
    await search('agu');
    await press('Choose Agumon, BT1-010');
    await act(async () => testRouter.back());
    expect(screen.getByLabelText('Search all cards')).toHaveProp('value', 'agu');
    expect(mockSave).not.toHaveBeenCalled();
  });

  test('adds the art that is picked, and leaves other copies alone', async () => {
    mockArts = [0, 1, 2];
    mockLoad.mockReturnValue([collectionOf('box', 'Box', agumon)]);
    await open('/collection/box/add/BT1-010');
    expect(screen.getByText('Normal art')).toBeOnTheScreen();
    await swipeTo(2);
    expect(screen.getByText('Agumon (Floral Fun)')).toBeOnTheScreen();
    expect(mockSave).not.toHaveBeenCalled();
    await press('Add to collection');
    const [box] = mockSave.mock.lastCall![0] as Collection[];
    expect(box.scans.map(({ card }) => card)).toEqual([agumon, { ...agumon, art: 2 }]);
  });

  test('shows the same about the card as the Cards tab', async () => {
    await open('/collection/box2/add/BT1-010');
    expect(screen.getByRole('header', { name: 'Agumon' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'You have 2' })).toBeOnTheScreen();
    expect(button('Open on TCGplayer')).toBeOnTheScreen();
  });

  test('adds as many copies as chosen, in the same art', async () => {
    mockArts = [0, 1];
    await open('/collection/box2/add/BT1-010');
    expect(button('One copy less')).toBeDisabled();
    await press('One copy more');
    await press('One copy more');
    await press('One copy more');
    await press('One copy less');
    expect(screen.getByLabelText('3 copies')).toBeOnTheScreen();
    await swipeTo(1);
    await press('Add to collection');
    expect(screen).toHavePathname('/collection/box2');
    const box = (mockSave.mock.lastCall![0] as Collection[]).find(({ id }) => id === 'box2')!;
    const copy = { ...agumon, art: 1 };
    expect(box.scans.map(({ card }) => card)).toEqual([gabumon, copy, copy, copy]);
  });

  test('works on an empty collection, and says when no card matches', async () => {
    mockLoad.mockReturnValue([createCollection('box', 'Box')]);
    await open('/collection/box/add');
    expect(screen.getByText(/added on top of the stack/)).toBeOnTheScreen();
    await search('patamon');
    expect(screen.getByText(/No matching card/)).toBeOnTheScreen();
    await search('bt1029');
    await press('Choose Gabumon, BT1-029');
    await press('Add to collection');
    expect(savedCards('Box')).toEqual(['Gabumon']);
  });

  test('says when the card is not in the list', async () => {
    await open('/collection/box1/add/BT99-999');
    expect(screen.getByText(/not in the card list/)).toBeOnTheScreen();
  });

  test.each(['add', 'add/BT1-010'])('shows that the card list is loading: %s', async (path) => {
    mockCatalogState = { status: 'loading' };
    await open(`/collection/box1/${path}`);
    expect(screen.getByText('Loading card list…')).toBeOnTheScreen();
  });

  test('offers a retry when the card list fails to download', async () => {
    const retry = jest.fn();
    mockCatalogState = { status: 'error', retry };
    await open('/collection/box1/add');
    await press('Try again');
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe('a deck', () => {
  const details = { colors: ['Red' as const], traits: [], effects: {}, keywords: [] };
  const egg = { number: 'BT1-001', name: 'Yokomon' };
  const numbered = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ number: `BT2-${10 + i}`, name: `Card ${i}` }));
  const known = new CardCatalog([
    { ...egg, details: { ...details, type: 'Digi-Egg' } },
    ...[agumon, gabumon, ...numbered(50)].map((card) => ({
      ...card,
      details: { ...details, type: 'Digimon' as const, level: 3 },
    })),
  ]);
  const deckOf = (...cards: Card[]) => createCollection('deck', 'Deck', cards, true);
  const openDeck = async (cards: Card[], path = '') => {
    mockLoad.mockReturnValue([deckOf(...cards)]);
    await open(`/collection/deck${path}`);
  };
  const rows = () =>
    screen
      .getAllByRole('button', { name: /^Show \d+ of/ })
      .map((row) => row.props.accessibilityLabel);
  const red = { color: '#ff9a8a' };

  beforeEach(() => {
    mockCatalogState = { status: 'ready', catalog: known };
  });

  test('is made from a collection, which stays as it is', async () => {
    const box = collectionOf('box1', 'Box 1', gabumon, agumon, egg, gabumon);
    mockLoad.mockReturnValue([box, createCollection('taken', 'box 1 Deck')]);
    await open('/collection/box1');
    await choose('Make a deck from this');
    expect(screen.getByLabelText('Deck, red box')).toBeOnTheScreen();
    expect(screen.getByText('4 cards')).toBeOnTheScreen();
    expect(rows()).toEqual([
      'Show 1 of Yokomon, BT1-001',
      'Show 1 of Agumon, BT1-010',
      'Show 2 of Gabumon, BT1-029',
    ]);
    expect(screen.getByText('Main deck: 3 of 50 cards')).toBeOnTheScreen();
    expect(screen.getByText('Digi-Eggs: 1 of at most 5')).toBeOnTheScreen();
    expect(screen.getByText('This deck is not valid yet.')).toBeOnTheScreen();
    expect(screen.getByText('In this deck: 4 of 4 cards')).toBeOnTheScreen();
    expect(savedCards('Box 1 deck (2)')).toEqual(['Gabumon', 'Agumon', 'Yokomon', 'Gabumon']);
    expect(mockSave.mock.lastCall![0][0]).toEqual(box);
  });

  describe('is copied to a collection', () => {
    test('without owning its scanned cards twice', async () => {
      await openDeck([gabumon, agumon]);
      await choose('Copy to a new collection');
      expect(screen.getByText('0 cards')).toBeOnTheScreen();
      expect(savedCards('Deck cards')).toEqual(['Gabumon', 'Agumon']);
      expect(savedCards('Deck')).toEqual(['Gabumon', 'Agumon']);
      await screen.unmount();
      mockLoad.mockReturnValue(mockSave.mock.lastCall![0]);
      await open('/card/BT1-029');
      expect(screen.getByRole('header', { name: 'You have 1' })).toBeOnTheScreen();
    });

    test.each([
      [[gabumon], '1 card in this deck was not scanned'],
      [[gabumon, agumon], '2 cards in this deck were not scanned'],
    ])('only after confirmation if some were not scanned: %#', async (cards, message) => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      mockLoad.mockReturnValue([createCollection('deck', 'Deck', cards, true, 1)]);
      await open('/collection/deck');
      await choose('Copy to a new collection');
      expect(alert.mock.lastCall![1]).toContain(message);
      expect(mockSave).not.toHaveBeenCalled();
      const confirm = alert.mock.lastCall![2]!.find(({ text }) => text === 'Copy')!;
      await act(async () => confirm.onPress!());
      expect(savedCards('Deck cards')).toEqual(cards.map(({ name }) => name));
    });
  });

  describe('lists its unowned cards', () => {
    const openBlue = async (cards: Card[], path = '') => {
      mockLoad.mockReturnValue([
        collectionOf('box', 'Box', agumon),
        createCollection('blue', 'Blue', cards, true, 1),
      ]);
      await open(`/collection/blue${path}`);
    };

    test('from its menu, and puts them in the cart on TCGplayer', async () => {
      const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
      await openBlue([gabumon, agumon, { ...gabumon, art: 99 }, agumon, agumon]);
      await choose('Unowned cards');
      expect(screen).toHavePathname('/collection/blue/unowned');
      expect(screen.getByText('4 cards in this deck that you do not own.')).toBeOnTheScreen();
      expect(rows()).toEqual([
        'Show 2 of Agumon, BT1-010',
        'Show 1 of Gabumon, BT1-029',
        expect.stringMatching(/^Show 1 of Gabumon, BT1-029.*, Not added to the cart/),
      ]);
      await press('Add to TCGplayer cart');
      expect(openURL).toHaveBeenCalledWith(
        'https://www.tcgplayer.com/massentry?productline=Digimon%20Card%20Game&c=2-229820%7C%7C1-229845',
      );
      openURL.mockRestore();
      await press('Show 2 of Agumon, BT1-010');
      expect(screen).toHaveSearchParams({
        number: 'BT1-010',
        collectionId: 'blue',
        scanIds: '4,5',
      });
    });

    test('with what their copies cost, and the total', async () => {
      mockPrices = { day: '2026-12-30', usd: { 'BT1-010': 1.5, 'BT1-029': 0.25 } };
      await openBlue([agumon, agumon, agumon, gabumon], '/unowned');
      expect(rows()).toEqual([
        'Show 2 of Agumon, BT1-010, $3.00',
        'Show 1 of Gabumon, BT1-029, $0.25',
      ]);
      expect(screen.getByText('Estimated total: $3.25')).toBeOnTheScreen();
      expect(screen.queryByText(/without a price/)).toBeNull();
    });

    test.each([
      ['what they cost', { 'BT1-010': 1.5, 'BT1-029': 1000 }, 'Unowned: 2 cards ($3.00)'],
      ['no price if none is known', { 'BT1-029': 1000 }, 'Unowned: 2 cards'],
    ])('at the top of the deck, with %s', async (_, usd, text) => {
      mockPrices = { day: '2026-12-30', usd };
      mockLoad.mockReturnValue([
        collectionOf('box', 'Box', gabumon),
        createCollection('blue', 'Blue', [agumon, gabumon, agumon], true, 1),
      ]);
      await open('/collection/blue');
      expect(screen.getByText(text)).toBeOnTheScreen();
    });

    test('and which of them have no price', async () => {
      mockPrices = { day: '2026-12-30', usd: { 'BT1-010': 1.5 } };
      await openBlue([agumon, agumon, gabumon], '/unowned');
      expect(rows()).toContain('Show 1 of Gabumon, BT1-029, No price');
      expect(screen.getByText('Estimated total: $1.50')).toBeOnTheScreen();
      expect(screen.getByText('Not included, without a price: 1 card')).toBeOnTheScreen();
    });

    test('also without the card list', async () => {
      mockCatalogState = { status: 'loading' };
      await openBlue([gabumon], '/unowned');
      expect(rows()).toEqual(['Show 1 of Gabumon, BT1-029']);
    });

    test('only if there are any', async () => {
      await openBlue([agumon]);
      await press('Menu');
      expect(screen.queryByRole('button', { name: 'Unowned cards' })).toBeNull();
      await screen.unmount();
      await openBlue([agumon], '/unowned');
      expect(screen.getByText('You own all cards in this deck.')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Add to TCGplayer cart' })).toBeNull();
    });
  });

  describe('says which cards are owned', () => {
    const planned = (id: string, at: number, ...cards: Card[]) =>
      createCollection(id, `${id} deck`, cards, true, at);
    const four = Array<Card>(4).fill(agumon);

    test.each([false, true])('in the deck (images: %s)', async (showImages) => {
      mockShowDeckImages = showImages;
      mockLoad.mockReturnValue([
        collectionOf('box', 'Box', agumon, agumon, { ...gabumon, art: 1 }),
        planned('Red', 1, agumon),
        planned('Blue', 2, agumon, agumon, agumon, gabumon),
      ]);
      await open('/collection/Blue');
      expect(rows()).toEqual([
        'Show 3 of Agumon, BT1-010, 1 in another deck (Red deck), 1 unowned',
        'Show 1 of Gabumon, BT1-029, 1 owned in another art',
      ]);
      expect(screen.getByText('1 in another deck (Red deck)\n1 unowned')).toBeOnTheScreen();
      expect(screen.getByText('In this deck: 2 of 4 cards')).toBeOnTheScreen();
      expect(screen.getByText('In other decks: 1 card')).toBeOnTheScreen();
      expect(screen.getByText('Unowned: 1 card')).toBeOnTheScreen();
    });

    test('when adding a card that is in another deck', async () => {
      mockLoad.mockReturnValue([
        collectionOf('box', 'Box', ...four),
        planned('Red', 1, ...four),
        planned('Blue', 2),
      ]);
      await open('/collection/Blue/add');
      const search = (query: string) =>
        fireEvent.changeText(screen.getByLabelText('Search all cards'), query);
      await search('gabumon');
      expect(screen.getByText('Unowned')).toBeOnTheScreen();
      await search('agumon');
      expect(screen.getByText('4 owned, 4 in another deck (Red deck)')).toBeOnTheScreen();
      await press('Choose Agumon, BT1-010');
      expect(screen.getByText('4 owned, 4 in another deck (Red deck)')).toBeOnTheScreen();
      await press('Add to deck');
      expect(screen.getByRole('header', { name: 'Agumon is in another deck' })).toBeOnTheScreen();
      await press('Cancel');
      expect(mockSave).not.toHaveBeenCalled();
      await press('Add to deck');
      await press(/^Add without moving/);
      expect(rows()).toEqual(['Show 1 of Agumon, BT1-010, 1 in another deck (Red deck)']);
      await screen.unmount();

      mockLoad.mockReturnValue(mockSave.mock.lastCall![0]);
      await open('/collection/Red');
      expect(rows()).toEqual(['Show 4 of Agumon, BT1-010']);
    });

    test('after moving a card from another deck', async () => {
      mockShowDeckImages = false;
      mockLoad.mockReturnValue([
        collectionOf('box', 'Box', agumon, { ...agumon, art: 1 }),
        planned('Red', 1, { ...agumon, art: 1 }, agumon),
        planned('Blue', 2, gabumon),
      ]);
      await open('/collection/Blue/add/BT1-010');
      await press('Add to deck');
      await press(/^Move from Red deck.*2×/);
      expect(rows()).toEqual([
        'Show 1 of Agumon, BT1-010',
        'Show 1 of Gabumon, BT1-029, 1 unowned',
      ]);
      const red = () =>
        (mockSave.mock.lastCall![0] as Collection[])
          .find(({ id }) => id === 'Red')!
          .scans.map(({ card }) => card.art ?? 0);
      expect(red()).toEqual([1, 0]);

      await press('Add one Agumon, BT1-010');
      await press(/^Move from Red deck.*1×/);
      expect(rows()[0]).toBe('Show 2 of Agumon, BT1-010, 1 owned in another art');
      expect(red()).toEqual([1, 0]);
      await screen.unmount();

      mockLoad.mockReturnValue(mockSave.mock.lastCall![0]);
      await open('/collection/Red');
      expect(screen.getByText('In other decks: 2 cards')).toBeOnTheScreen();
    });

    test.each([false, true])('after moving one by long press (images: %s)', async (images) => {
      mockShowDeckImages = images;
      mockLoad.mockReturnValue([
        collectionOf('box', 'Box', agumon, agumon, agumon),
        planned('Red', 1, agumon, agumon),
        planned('Green', 2, agumon),
        planned('Blue', 3, agumon, agumon, gabumon),
      ]);
      await open('/collection/Blue');
      const longPress = (name: RegExp) =>
        fireEvent(button(name), 'longPress', { nativeEvent: { pageX: 1, pageY: 1 } });
      await longPress(/^Show 1 of Gabumon/);
      expect(screen.queryByRole('button', { name: /^Move from/ })).toBeNull();
      await press('Close menu');

      await longPress(/^Show 2 of Agumon/);
      expect(button('Move from Green deck')).toBeOnTheScreen();
      await press('Move from Red deck');
      expect(rows()[0]).toBe('Show 2 of Agumon, BT1-010, 1 in other decks (Red deck, Green deck)');
      await longPress(/^Show 2 of Agumon/);
      await press('Move from Green deck');
      expect(rows()[0]).toBe('Show 2 of Agumon, BT1-010');
      await screen.unmount();

      mockLoad.mockReturnValue(mockSave.mock.lastCall![0]);
      await open('/collection/Red');
      expect(rows()).toEqual(['Show 2 of Agumon, BT1-010, 1 in another deck (Blue deck)']);
    });

    test('after moving one on the page of the card', async () => {
      mockShowDeckImages = false;
      mockLoad.mockReturnValue([
        collectionOf('box', 'Box', agumon),
        planned('Red', 1, agumon),
        planned('Blue', 2, agumon, gabumon),
      ]);
      await open('/collection/Blue');
      await press(/^Show 1 of Gabumon/);
      expect(screen.queryByRole('button', { name: /^Move from/ })).toBeNull();
      await testRouter.back();
      await press(/^Show 1 of Agumon/);
      await press('Move from Red deck');
      expect(screen.queryByRole('button', { name: /^Move from/ })).toBeNull();
      expect(savedCards('Red deck')).toEqual(['Agumon']);
      await testRouter.back();
      expect(rows()[0]).toBe('Show 1 of Agumon, BT1-010');
    });

    test('when adding a card that is free', async () => {
      mockLoad.mockReturnValue([box2, planned('Blue', 2)]);
      await open('/collection/Blue/add');
      await fireEvent.changeText(screen.getByLabelText('Search all cards'), 'gabumon');
      expect(screen.getByText('1 owned')).toBeOnTheScreen();
      await press('Choose Gabumon, BT1-029');
      expect(screen.getByText('1 owned')).toBeOnTheScreen();
      await press('Add to deck');
      expect(rows()).toEqual(['Show 1 of Gabumon, BT1-029']);
    });

    test('when copies are added in its list', async () => {
      mockShowDeckImages = false;
      mockLoad.mockReturnValue([box2, planned('Blue', 2, gabumon)]);
      await open('/collection/Blue');
      await press('Add one Gabumon, BT1-029');
      expect(rows()).toEqual(['Show 2 of Gabumon, BT1-029, 1 unowned']);
    });

    test('but not for collections, as all of their cards are', async () => {
      await open('/collection/box2/add');
      await fireEvent.changeText(screen.getByLabelText('Search all cards'), 'gabumon');
      expect(screen.queryByText(/owned/i)).toBeNull();
    });

    test('in the details of a card, which only count those', async () => {
      mockLoad.mockReturnValue([
        box2,
        planned('Red', 1, gabumon),
        planned('Blue', 2, gabumon),
        planned('Green', 3, gabumon),
      ]);
      await open('/card/BT1-029');
      expect(screen.getByRole('header', { name: 'You have 1' })).toBeOnTheScreen();
      expect(screen.getAllByText('1× Normal art\n1 in another deck (Red deck)')).toHaveLength(2);
    });

    test('in several other decks', async () => {
      mockLoad.mockReturnValue([
        box2,
        deckOf(gabumon),
        planned('Red', 1, gabumon),
        planned('Blue', 2, gabumon, gabumon),
      ]);
      await open('/collection/Blue');
      expect(rows()).toEqual(['Show 2 of Gabumon, BT1-029, 2 in other decks (Deck, Red deck)']);
    });
  });

  test('has a tab of its own, apart from collections', async () => {
    mockLoad.mockReturnValue([box1, deckOf(agumon)]);
    const { unmount } = await open();
    expect(screen.queryByLabelText(/^Deck, /)).toBeNull();
    await press(/^Decks, tab/);
    expect(screen).toHavePathname('/decks');
    expect(button(/Deck, red box.*1 card/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Box 1/ })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Search cards in decks'), 'gabumon');
    expect(screen.getByText('No matching card in any of your decks.')).toBeOnTheScreen();
    await unmount();

    mockLoad.mockReturnValue([]);
    await open();
    expect(screen).toHavePathname('/decks');
    expect(screen.getByText('No decks yet. Create one to start adding cards.')).toBeOnTheScreen();
  });

  test('is imported from a copied list, where missing cards are unowned', async () => {
    jest.mocked(readCopiedText).mockResolvedValue('2 Agumon BT1-010\n1 Gabumon BT1-029');
    mockLoad.mockReturnValue([box2]);
    await open('/decks');
    await press('Import');
    expect(screen.getByText(/It becomes a new deck/)).toBeOnTheScreen();
    await press('Paste card list');
    await fireEvent.changeText(screen.getByLabelText('Deck name'), 'Red');
    await press('Import 3 cards');
    expect(rows()).toEqual(['Show 2 of Agumon, BT1-010, 2 unowned', 'Show 1 of Gabumon, BT1-029']);
  });

  test('shows in red what breaks the rules', async () => {
    mockShowDeckImages = false;
    await openDeck([...Array(5).fill(agumon), ...Array(6).fill(egg), ...numbered(46)]);
    expect(screen.getByText('Main deck: 51 of 50 cards')).toHaveStyle(red);
    expect(screen.getByText('Digi-Eggs: 6 of at most 5')).toHaveStyle(red);
    expect(screen.getByText('The cards in red are not allowed like this.')).toBeOnTheScreen();
    expect(button('Show 5 of Agumon, BT1-010, At most 4 copies allowed')).toBeOnTheScreen();
    expect(screen.getByText('Agumon')).toHaveStyle(red);
    expect(screen.getByText('Card 0')).not.toHaveStyle(red);
  });

  test('is shown as images at first, one per card with its count', async () => {
    await openDeck([gabumon, ...Array(5).fill(agumon)]);
    expect(rows()).toEqual([
      'Show 5 of Agumon, BT1-010, At most 4 copies allowed',
      'Show 1 of Gabumon, BT1-029',
    ]);
    expect(screen.getByText('5×')).toHaveStyle(red);
    expect(screen.getByText('At most 4 copies allowed')).toBeOnTheScreen();
    expect(screen.getByText('1×')).not.toHaveStyle(red);
    await press('Show 1 of Gabumon, BT1-029');
    expect(screen).toHavePathname('/card/BT1-029');
  });

  test('lets one copy be removed from the images with a long press', async () => {
    await openDeck([agumon, gabumon, agumon]);
    const hold = (name: string) =>
      fireEvent(button(name), 'longPress', { nativeEvent: { pageX: 100, pageY: 200 } });
    await hold('Show 2 of Agumon, BT1-010');
    await press('Close menu');
    expect(mockSave).not.toHaveBeenCalled();
    await hold('Show 2 of Agumon, BT1-010');
    await press('Remove one copy');
    expect(rows()).toEqual(['Show 1 of Agumon, BT1-010', 'Show 1 of Gabumon, BT1-029']);
    expect(savedCards('Deck')).toEqual(['Agumon', 'Gabumon']);
  });

  test('keeps its view apart from that of collections', async () => {
    mockLoad.mockReturnValue([deckOf(agumon), box1]);
    await open('/collection/deck');
    await choose('Show list');
    await screen.unmount();

    await open('/collection/box1');
    await choose('Show images');
    await screen.unmount();

    await open('/collection/deck');
    expect(button('Remove one Agumon, BT1-010')).toBeOnTheScreen();
    await screen.unmount();

    await open('/collection/box1');
    expect(button('Show card 1, Agumon, BT1-010')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Remove card/ })).toBeNull();
  });

  test('says whether it is valid, and takes more cards anyway', async () => {
    mockShowDeckImages = false;
    await openDeck([...numbered(50), egg]);
    expect(screen.getByText('This deck is valid.')).toBeOnTheScreen();
    await press('Add one Card 0, BT2-10');
    expect(screen.getByText('Main deck: 51 of 50 cards')).toHaveStyle(red);
    expect(screen.getByText('This deck is not valid.')).toHaveStyle(red);
  });

  test('lets the copies of each card be changed, also past the rules', async () => {
    mockShowDeckImages = false;
    await openDeck([agumon, agumon, agumon, gabumon]);
    await press('Add one Agumon, BT1-010');
    await press('Add one Agumon, BT1-010');
    expect(button(/^Show 5 of Agumon, BT1-010, At most 4 copies allowed/)).toBeOnTheScreen();
    await press('Remove one Agumon, BT1-010');
    await press('Remove one Agumon, BT1-010');
    expect(savedCards('Deck')).toEqual(['Agumon', 'Agumon', 'Agumon', 'Gabumon']);
    await press('Remove one Gabumon, BT1-029');
    expect(rows()).toEqual(['Show 3 of Agumon, BT1-010']);
    await press('Show 3 of Agumon, BT1-010');
    expect(screen).toHavePathname('/card/BT1-010');
  });

  test('says when cards have no details', async () => {
    await openDeck([patamon]);
    expect(screen.getByText(/^1 card without details/)).toBeOnTheScreen();
  });

  test('is made from a new name', async () => {
    await open('/decks');
    await press('New deck');
    await fireEvent.changeText(screen.getByLabelText('Deck name'), 'Red');
    await press('Add cards');
    await fireEvent.changeText(screen.getByLabelText('Search all cards'), 'agumon');
    await press('Choose Agumon, BT1-010');
    await press('Add to deck');
    expect(screen.getByLabelText('Deck, red box')).toBeOnTheScreen();
    expect(screen.getByText('1 card')).toBeOnTheScreen();
  });

  test('takes scanned cards that break the rules', async () => {
    await openDeck([gabumon, agumon, agumon, agumon, agumon], '/scan');
    await scan(gabumon);
    expect(screen.queryByText(/^Breaks/)).toBeNull();
    await scan(agumon);
    expect(screen.getByText('Breaks the deck rules: At most 4 copies allowed')).toBeOnTheScreen();
    await press('Add one Agumon');
    expect(screen.getByLabelText('6 of Agumon')).toBeOnTheScreen();
    expect(savedCards('Deck')).toHaveLength(8);
    await press('Remove one Agumon');
    await press('Remove one Agumon');
    expect(screen.queryByText(/^Breaks/)).toBeNull();
  });

  test('takes cards added by name that break the rules', async () => {
    await openDeck([agumon, agumon, agumon], '/add/BT1-010');
    expect(screen.queryByText(/^Breaks/)).toBeNull();
    await press('One copy more');
    expect(screen.getByText('Breaks the deck rules: At most 4 copies allowed')).toBeOnTheScreen();
    await press('Add to deck');
    expect(screen).toHavePathname('/collection/deck');
    expect(savedCards('Deck')).toHaveLength(5);
    expect(button(/^Show 5 of Agumon.*At most 4 copies/)).toBeOnTheScreen();
    expect(screen.getByText('This deck is not valid.')).toBeOnTheScreen();
  });

  test.each([
    ['Black', 'black'],
    ['Red and black', 'red-black'],
  ])('can be marked with another box: %s', async (name, deckColor) => {
    mockLoad.mockReturnValue([deckOf(agumon)]);
    await open('/decks');
    const marked = (color: string, detail: string) =>
      button(new RegExp(`Deck, ${color} box.*${detail}`));
    await fireEvent(marked('red', '1 card'), 'longPress', {
      nativeEvent: { pageX: 100, pageY: 200 },
    });
    await press('Deck box color');
    expect(button(/^Automatic/)).toBeSelected();
    await press(name);
    expect(screen).toHavePathname('/decks');
    expect(mockSave).toHaveBeenLastCalledWith([{ ...deckOf(agumon), deckColor }]);
    expect(marked(name.toLowerCase(), '1 card')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Search cards in decks'), 'agumon');
    expect(marked(name.toLowerCase(), '1×')).toBeOnTheScreen();
  });

  test('gets its automatic color back by tapping its box', async () => {
    mockLoad.mockReturnValue([{ ...deckOf(agumon), deckColor: 'pink' }]);
    await open('/collection/deck');
    await press(/Deck, pink box/);
    expect(button('Pink')).toBeSelected();
    await press(/^Automatic/);
    expect(screen).toHavePathname('/collection/deck');
    expect(button(/Deck, red box/)).toBeOnTheScreen();
    expect(mockSave).toHaveBeenLastCalledWith([deckOf(agumon)]);
  });

  test('opens from the search results', async () => {
    mockLoad.mockReturnValue([deckOf(agumon)]);
    await open('/decks');
    expect(button(/Deck.*Deck.*1 card/)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Search cards in decks'), 'agumon');
    await press(/Deck.*1×/);
    expect(screen).toHavePathname('/collection/deck');
  });

  test('is deleted only after confirmation', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await openDeck([agumon]);
    await choose('Delete');
    expect(alert.mock.lastCall![1]).toBe('This removes the deck with 1 card.');
    expect(mockSave).not.toHaveBeenCalled();
  });

  describe('has statistics', () => {
    const noLevel = { number: 'BT3-001', name: 'No level' };
    const tamer = { number: 'BT3-002', name: 'Tamer' };
    const openStatistics = (...cards: Card[]) => openDeck(cards, '/statistics');

    beforeEach(() => {
      const catalog = new CardCatalog([
        { ...egg, details: { ...details, type: 'Digi-Egg' } },
        { ...agumon, details: { ...details, type: 'Digimon', level: 3, playCost: 3 } },
        { ...gabumon, details: { ...details, type: 'Digimon', level: 5, playCost: 5 } },
        { ...noLevel, details: { ...details, type: 'Digimon' } },
        { ...tamer, details: { ...details, type: 'Tamer', playCost: 3 } },
      ]);
      mockCatalogState = { status: 'ready', catalog };
    });

    test('that open from its menu', async () => {
      await openDeck([egg, agumon, agumon, gabumon, noLevel, tamer]);
      await choose('Statistics');
      expect(screen).toHavePathname('/collection/deck/statistics');
      expect(screen.getByText('Main deck: 5 cards, without Digi-Eggs')).toBeOnTheScreen();
      for (const label of [
        'Digimon: 4 cards',
        'Tamers: 1 card',
        'Options: 0 cards',
        'Level 3: 2 cards',
        'Level 4: 0 cards',
        'Level 5: 1 card',
        'No level: 1 card',
        'Red: 5 cards',
        'Cost 3: 3 cards',
        'Cost 4: 0 cards',
        'Cost 5: 1 card',
        'No cost: 1 card',
      ]) {
        expect(screen.getByLabelText(label)).toBeOnTheScreen();
      }
    });

    test('that are not offered for a collection', async () => {
      await open('/collection/box1');
      await press('Menu');
      expect(screen.queryByRole('button', { name: 'Statistics' })).toBeNull();
    });

    test('without levels if there are no Digimon', async () => {
      await openStatistics(tamer);
      expect(screen.getByText('Card types')).toBeOnTheScreen();
      expect(screen.queryByText('Digimon levels')).toBeNull();
    });

    test('that say when cards have no details', async () => {
      await openStatistics(patamon);
      expect(screen.getByText(/^1 card without details, not counted/)).toBeOnTheScreen();
      expect(screen.queryByText('Card types')).toBeNull();
    });

    test('that need the card list', async () => {
      mockCatalogState = { status: 'loading' };
      await openStatistics(agumon);
      expect(screen.getByText('Loading card list…')).toBeOnTheScreen();
    });

    test('that offer a retry when the card list fails to download', async () => {
      const retry = jest.fn();
      mockCatalogState = { status: 'error', retry };
      await openStatistics(agumon);
      await press('Try again');
      expect(retry).toHaveBeenCalledTimes(1);
    });
  });

  test('needs the card list', async () => {
    mockCatalogState = { status: 'loading' };
    await openDeck([agumon]);
    expect(screen.getByText('Loading card list…')).toBeOnTheScreen();
    await press('Menu');
    expect(button('Copy to a new collection')).toBeOnTheScreen();
  });

  test('offers a retry when the card list fails to download', async () => {
    const retry = jest.fn();
    mockCatalogState = { status: 'error', retry };
    await openDeck([agumon]);
    await press('Try again');
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe('exporting', () => {
  beforeEach(() => jest.mocked(copyText).mockReset().mockResolvedValue());

  test('copies the collection for each website', async () => {
    await open('/collection/box1');
    await choose('Export');
    expect(screen).toHavePathname('/collection/box1/export');
    await press('Copy for TCGplayer');
    expect(copyText).toHaveBeenLastCalledWith(
      '2 Agumon [BT01-03A] BT1-010\n1 Gabumon [BT01-03A] BT1-029',
    );
    expect(screen.getByText('Copied 3 cards.')).toBeOnTheScreen();
    await press('Copy as deck');
    expect(copyText).toHaveBeenLastCalledWith('2 Agumon BT1-010\n1 Gabumon BT1-029');
    await press('Copy as CSV');
    expect(copyText).toHaveBeenLastCalledWith(expect.stringContaining('BT1-010,2,Normal'));
    expect(mockSave).not.toHaveBeenCalled();
  });

  test('says which cards are left out, and copies nothing if no card remains', async () => {
    const future = { number: 'BT99-001', name: 'Futuremon' };
    mockLoad.mockReturnValue([collectionOf('box', 'Box', future)]);
    await open('/collection/box/export');
    await press('Copy for TCGplayer');
    expect(screen.getByText(/Nothing was copied.*Futuremon \(BT99-001\)/)).toBeOnTheScreen();
    expect(copyText).not.toHaveBeenCalled();
  });

  test('is not possible for an empty collection', async () => {
    mockLoad.mockReturnValue([createCollection('box', 'Box')]);
    await open('/collection/box/export');
    expect(button('Copy for TCGplayer')).toBeDisabled();
  });

  test('says when copying failed', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.mocked(copyText).mockRejectedValue(new Error('Denied'));
    await open('/collection/box1/export');
    await press('Copy as deck');
    expect(screen.getByText('Could not copy the cards.')).toBeOnTheScreen();
    warn.mockRestore();
  });
});

describe('exporting as an image', () => {
  const photos = () => screen.container.queryAll(({ type }) => type === 'Image');
  const loadPhotos = async () => {
    for (const photo of photos()) await fireEvent(photo, 'load');
  };
  beforeEach(() => jest.mocked(shareImage).mockReset().mockResolvedValue());

  test('shows each card once with its count, and shares that once all images are there', async () => {
    await open('/collection/box1/export');
    await press('Export as image');
    expect(screen).toHavePathname('/collection/box1/image');
    await fireEvent(screen.getByLabelText('Preview'), 'layout', {
      nativeEvent: { layout: { height: 500 } },
    });
    expect(screen.getByText('Box 1')).toBeOnTheScreen();
    expect(screen.getByLabelText('2 of Agumon, BT1-010')).toBeOnTheScreen();
    expect(screen.getByLabelText('1 of Gabumon, BT1-029')).toBeOnTheScreen();
    expect(button('Loading images…')).toBeDisabled();
    await loadPhotos();
    await press('Share image');
    expect(shareImage).toHaveBeenCalledTimes(1);
    expect(button('Share image')).toBeEnabled();
    expect(mockSave).not.toHaveBeenCalled();
  });

  test('says when sharing failed', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.mocked(shareImage).mockRejectedValue(new Error('No memory'));
    await open('/collection/box2/image');
    await loadPhotos();
    await press('Share image');
    expect(screen.getByText('Could not share the image.')).toBeOnTheScreen();
    warn.mockRestore();
  });

  test('says in words that it is a deck', async () => {
    mockLoad.mockReturnValue([createCollection('deck', 'Red', [agumon], true)]);
    await open('/collection/deck/image');
    expect(screen.getByText('Deck, 1 card')).toBeOnTheScreen();
  });

  test('puts many cards in one image', async () => {
    const cards = Array.from({ length: 101 }, (_, i) => ({
      number: `BT2-${100 + i}`,
      name: `Card ${i}`,
    }));
    mockLoad.mockReturnValue([createCollection('box', 'Box', cards)]);
    await open('/collection/box/image');
    expect(screen.getByText('101 cards')).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/^1 of Card/)).toHaveLength(101);
  });

  test('needs cards', async () => {
    mockLoad.mockReturnValue([createCollection('box', 'Box')]);
    await open('/collection/box/image');
    expect(screen.getByText('There are no cards to show.')).toBeOnTheScreen();
  });

  test('needs the card list', async () => {
    mockCatalogState = { status: 'loading' };
    await open('/collection/box1/image');
    expect(screen.getByText('Loading card list…')).toBeOnTheScreen();
  });

  test('offers a retry when the card list fails to download', async () => {
    const retry = jest.fn();
    mockCatalogState = { status: 'error', retry };
    await open('/collection/box1/image');
    await press('Try again');
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe('the cards tab', () => {
  const detailsOf = (details: Partial<CardDetails>): CardDetails => ({
    type: 'Digimon',
    colors: ['Red'],
    traits: [],
    effects: {},
    keywords: [],
    ...details,
  });
  const known = new CardCatalog([
    {
      ...agumon,
      details: detailsOf({ traits: ['Reptile'], keywords: ['Blocker'], dp: 2000, playCost: 3 }),
    },
    {
      ...gabumon,
      details: detailsOf({ colors: ['Blue'], traits: ['Reptile'], dp: 3000, playCost: 4 }),
    },
    { ...patamon, details: detailsOf({ colors: ['Yellow'], effects: { main: 'Gain 1 memory.' } }) },
  ]);
  const shown = () =>
    screen
      .queryAllByRole('button', { name: /^Show / })
      .map((tile) => tile.props.accessibilityLabel.split(' ')[1].replace(',', ''));
  const tab = (name: string) => press(new RegExp(`^${name}, tab`));

  beforeEach(() => {
    mockCatalogState = { status: 'ready', catalog: known };
  });

  test('shows how many copies of each card are owned', async () => {
    mockLoad.mockReturnValue([box1]);
    await open('/cards');
    expect(screen.getByText('2')).toBeOnTheScreen();
    expect(button('Show Agumon, BT1-010')).toHaveProp('accessibilityHint', '2 owned');
    expect(screen.getByText('1')).toBeOnTheScreen();
    expect(button('Show Gabumon, BT1-029')).toHaveProp('accessibilityHint', '1 owned');
    expect(screen.queryByText('0')).toBeNull();
  });

  test('shows all cards, searches them, and opens their details', async () => {
    await open();
    await tab('Cards');
    expect(screen).toHavePathname('/cards');
    expect(shown()).toEqual(['Patamon', 'Gabumon', 'Agumon']);
    await fireEvent.changeText(screen.getByLabelText('Search all cards'), 'bt1-0');
    expect(screen.getByText('3 cards')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Search all cards'), 'gabu');
    expect(shown()).toEqual(['Gabumon']);
    await fireEvent.changeText(screen.getByLabelText('Search all cards'), 'gain 1 MEMORY');
    expect(shown()).toEqual(['Patamon']);
    await fireEvent.changeText(screen.getByLabelText('Search all cards'), 'nothing');
    expect(screen.getByText(/^No matching card/)).toBeOnTheScreen();
    await press('Clear search all cards');
    await press('Show Agumon, BT1-010');
    expect(screen).toHavePathname('/card/BT1-010');
    await testRouter.back();
    await tab('Collection');
    expect(screen).toHavePathname('/');

    await tab('Cards');
    await testRouter.back();
    expect(screen).toHavePathname('/');
  });

  describe('goes back', () => {
    const goBack = mockBackGesture();

    test('to all cards first, and only then to the collections', async () => {
      await open('/cards');
      await fireEvent.changeText(screen.getByLabelText('Search all cards'), 'gabu');
      await press('Add filter');
      await press('Color');
      await press('Blue');
      expect(shown()).toEqual(['Gabumon']);
      expect(await goBack()).toBe(true);
      expect(screen).toHavePathname('/cards');
      expect(screen.getByLabelText('Search all cards')).toHaveProp('value', '');
      expect(screen.queryByRole('button', { name: /^Remove filter/ })).toBeNull();
      expect(shown()).toEqual(['Patamon', 'Gabumon', 'Agumon']);
      expect(await goBack()).toBe(true);
      expect(screen).toHavePathname('/');
    });

    test('from a filter without a search', async () => {
      await open('/cards');
      await press('Add filter');
      await press('Color');
      await press('Blue');
      expect(await goBack()).toBe(true);
      expect(screen).toHavePathname('/cards');
      expect(shown()).toEqual(['Patamon', 'Gabumon', 'Agumon']);
    });
  });

  test('the app opens on the tab that was last open', async () => {
    const { unmount } = await open();
    expect(screen).toHavePathname('/');
    await tab('Cards');
    await unmount();

    await open();
    expect(screen).toHavePathname('/cards');
    expect(mockLastTab).toBe('cards');
    await testRouter.back();
    expect(screen).toHavePathname('/');
    expect(mockLastTab).toBe('index');
  });

  test('a link to another screen is not replaced by the last tab', async () => {
    mockLastTab = 'cards';
    await open('/collection/box2');
    expect(screen).toHavePathname('/collection/box2');
  });

  test('combines filters with AND and OR', async () => {
    await open('/cards');
    await press('Add filter');
    await press('Red');
    expect(shown()).toEqual(['Agumon']);
    await press('Add a filter that cards can match instead');
    await press('Blue');
    expect(shown()).toEqual(['Gabumon', 'Agumon']);
    await press('Add a filter that cards must also match, group 2');
    await press('Red');
    expect(shown()).toEqual(['Agumon']);
    expect(screen.getByText('OR')).toBeOnTheScreen();
    expect(screen.getByText('AND')).toBeOnTheScreen();
    await press('Remove filter Color: Blue');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Remove filter Color: Red' })[0]);
    await press('Remove filter Color: Red');
    expect(shown()).toEqual(['Patamon', 'Gabumon', 'Agumon']);
  });

  test('negates filters with NOT', async () => {
    const negate = () =>
      fireEvent(
        screen.getByRole('switch', { name: 'NOT: only cards without this' }),
        'valueChange',
        true,
      );
    await open('/cards');
    await press('Add filter');
    await negate();
    await press('Blue');
    expect(shown()).toEqual(['Patamon', 'Agumon']);
    await press(/^Add a filter that cards must also match/);
    await press('Red');
    expect(shown()).toEqual(['Agumon']);
    await press(/^Add a filter that cards must also match/);
    await negate();
    await press('Trait');
    await press('Reptile');
    expect(shown()).toEqual([]);
    await press('Remove filter Color: Red');
    expect(shown()).toEqual(['Patamon']);
    await press('Remove filter NOT Trait: Reptile');
    await press('Remove filter NOT Color: Blue');
    expect(shown()).toHaveLength(3);
  });

  test('filters by part of a trait', async () => {
    await open('/cards');
    await press('Add filter');
    await press('Trait');
    expect(screen.queryByRole('button', { name: /^All containing/ })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Find a trait'), 'beast');
    expect(screen.queryByRole('button', { name: /^All containing/ })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Find a trait'), 'rep ');
    await press('All containing “rep”');
    expect(shown()).toEqual(['Gabumon', 'Agumon']);
    await press('Remove filter Trait contains: rep');
    expect(shown()).toHaveLength(3);
  });

  test('finds traits and keywords in the lists of all of them', async () => {
    await open('/cards');
    await press('Add filter');
    await press('Trait');
    await fireEvent.changeText(screen.getByLabelText('Find a trait'), 'beast');
    expect(screen.getByText('There is none with this name.')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Find a trait'), 'rep');
    await press('Reptile');
    expect(shown()).toEqual(['Gabumon', 'Agumon']);
    await press(/^Add a filter that cards must also match/);
    await press('Keyword');
    await press('Blocker');
    expect(shown()).toEqual(['Agumon']);
  });

  test('finds cards that have a keyword themselves, not those that give it', async () => {
    const withMain = (main: string) => detailsOf({ keywords: ['Blocker'], effects: { main } });
    const catalog = new CardCatalog([
      { ...agumon, details: withMain('＜Blocker＞ (This Digimon can block.)') },
      { ...gabumon, details: withMain('[Your Turn] Your Digimon gain ＜Blocker＞.') },
    ]);
    mockCatalogState = { status: 'ready', catalog };
    await open('/cards');
    await press('Add filter');
    await press('Native effect');
    await press('Blocker');
    expect(shown()).toEqual(['Agumon']);
    expect(button('Remove filter Native effect: Blocker')).toBeOnTheScreen();
  });

  test.each([
    ['Name', 'Part of the name', 'PATA', ['Patamon']],
    ['Text', 'Part of the text', 'gain 1', ['Patamon']],
  ])('filters by %s', async (field, label, value, found) => {
    await open('/cards');
    await press('Add filter');
    await press(field);
    await fireEvent.changeText(screen.getByLabelText(label), ' ');
    await fireEvent(screen.getByLabelText(label), 'submitEditing');
    expect(button('Add')).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText(label), value);
    await press('Add');
    expect(shown()).toEqual(found);
  });

  test('filters by a set from the list of all of them', async () => {
    const promo = { number: 'P-021', name: 'A New World' };
    mockCatalogState = {
      status: 'ready',
      catalog: new CardCatalog([agumon, gabumon, promo]),
    };
    await open('/cards');
    await press('Add filter');
    await press('Set number');
    expect(button('P')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Find a set number'), 'bt');
    expect(screen.queryByRole('button', { name: 'P' })).toBeNull();
    await press('BT1');
    expect(button('Remove filter Set number: BT1')).toBeOnTheScreen();
    expect(shown()).toEqual(['Gabumon', 'Agumon']);
  });

  test('filters by DP and card type', async () => {
    await open('/cards');
    await press('Add filter');
    await press('DP');
    await press('at least');
    await fireEvent.changeText(screen.getByLabelText('DP'), '2,500');
    await press('Add');
    expect(button('Remove filter DP: at least 2500')).toBeOnTheScreen();
    expect(shown()).toEqual(['Gabumon']);
    await press(/^Add a filter that cards must also match/);
    await press('Card type');
    await press('Tamer');
    expect(shown()).toEqual([]);
  });

  test('filters by level', async () => {
    const catalog = new CardCatalog([
      { ...agumon, details: detailsOf({ level: 3 }) },
      { ...gabumon, details: detailsOf({ level: 6 }) },
    ]);
    mockCatalogState = { status: 'ready', catalog };
    await open('/cards');
    await press('Add filter');
    await press('Level');
    expect(button('0')).toBeOnTheScreen();
    expect(button('7')).toBeOnTheScreen();
    await press('6');
    expect(button('Remove filter Level: 6')).toBeOnTheScreen();
    expect(shown()).toEqual(['Gabumon']);
  });

  test('filters by cost, without keeping what was typed for DP', async () => {
    await open('/cards');
    await press('Add filter');
    await press('DP');
    await fireEvent.changeText(screen.getByLabelText('DP'), '2000');
    await press('Play or use cost');
    expect(button('Add')).toBeDisabled();
    await press('at most');
    await fireEvent.changeText(screen.getByLabelText('Cost'), '3');
    await press('Add');
    expect(button('Remove filter Play or use cost: at most 3')).toBeOnTheScreen();
    expect(shown()).toEqual(['Agumon']);
  });

  test('leaves only what is being typed while the keyboard is open', async () => {
    const listeners = new Map<string, () => void>();
    const addListener = jest
      .spyOn(Keyboard, 'addListener')
      .mockImplementation((event, listener) => {
        listeners.set(event, listener as () => void);
        return { remove: () => listeners.delete(event) } as ReturnType<typeof Keyboard.addListener>;
      });
    const dismiss = jest
      .spyOn(Keyboard, 'dismiss')
      .mockImplementation(() => listeners.get('keyboardDidHide')?.());
    const isNegated = () => screen.queryByRole('switch', { name: 'NOT: only cards without this' });

    await open('/cards');
    await press('Add filter');
    await press('Trait');
    await act(async () => listeners.get('keyboardDidShow')?.());
    await fireEvent.changeText(screen.getByLabelText('Find a trait'), 'rep');
    expect(screen.getByRole('header', { name: 'Trait' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Keyword' })).toBeNull();
    expect(isNegated()).toBeNull();
    expect(button('Reptile')).toBeOnTheScreen();

    await press('All filters');
    expect(dismiss).toHaveBeenCalled();
    expect(button('Keyword')).toBeOnTheScreen();
    expect(screen.getByLabelText('Find a trait')).toHaveDisplayValue('rep');
    await fireEvent(isNegated()!, 'valueChange', true);
    await act(async () => listeners.get('keyboardDidShow')?.());
    expect(screen.getByRole('header', { name: 'NOT Trait' })).toBeOnTheScreen();
    await press('Reptile');
    expect(shown()).toEqual(['Patamon']);
    addListener.mockRestore();
    dismiss.mockRestore();
  });

  test('does not leave the keyboard open after choosing a filter', async () => {
    await open('/cards');
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    await press('Add filter');
    // The search field would otherwise get the keyboard back when the picker closes.
    expect(dismiss).toHaveBeenCalledTimes(1);
    await press('Trait');
    await fireEvent.changeText(screen.getByLabelText('Find a trait'), 'rep');
    await press('All containing “rep”');
    expect(dismiss).toHaveBeenCalledTimes(2);
    dismiss.mockRestore();
  });

  test('adds no filter when that is cancelled', async () => {
    await open('/cards');
    await press('Add filter');
    await press('Cancel');
    expect(button('Add filter')).toBeOnTheScreen();
    expect(shown()).toHaveLength(3);
  });

  test('needs the card list', async () => {
    mockCatalogState = { status: 'loading' };
    await open('/cards');
    expect(screen.getByText('Loading card list…')).toBeOnTheScreen();
  });

  test('offers a retry when the card list fails to download', async () => {
    const retry = jest.fn();
    mockCatalogState = { status: 'error', retry };
    await open('/cards');
    await press('Try again');
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe('importing', () => {
  const paste = async (text: string) => {
    jest.mocked(readCopiedText).mockResolvedValue(text);
    await press('Paste card list');
  };

  test('creates a collection from a copied list, without changing the others', async () => {
    await open();
    await press('Import');
    await paste('2 Agumon BT1-010\n1 Gabumon BT1-029');
    expect(screen.getByText('Found 3 cards.')).toBeOnTheScreen();
    expect(screen.queryByText(/not recognized/)).toBeNull();
    expect(mockSave).not.toHaveBeenCalled();
    expect(screen.getByText('What do you want to name it?')).toBeOnTheScreen();
    const field = screen.getByLabelText('Collection name');
    expect(field).toHaveDisplayValue('');
    await fireEvent.changeText(field, 'Box 1');
    expect(button('Import 3 cards')).toBeDisabled();
    await fireEvent.changeText(field, '2 Agumon BT1-010 1 Gabumon BT1-029');
    expect(screen.getByText(/This is a card list/)).toBeOnTheScreen();
    expect(button('Import 3 cards')).toBeDisabled();
    await fireEvent.changeText(field, 'Binder');
    await press('Import 3 cards');
    expect(button('Remove card 3, Gabumon')).toBeOnTheScreen();
    expect(savedCards('Binder')).toEqual(['Agumon', 'Agumon', 'Gabumon']);
    expect(mockSave.mock.lastCall![0].slice(0, 2)).toEqual([box1, box2]);
    await testRouter.back();
    expect(screen).toHavePathname('/');
  });

  test('shows what was not recognized', async () => {
    await open('/import');
    await paste('1 BT1-010\nmystery');
    expect(screen.getByText('mystery')).toBeOnTheScreen();
    expect(screen.queryByText(/ more$/)).toBeNull();
    await paste('a\nb\nc\nd\ne\nf\ng');
    expect(screen.getByText('No cards found.')).toBeOnTheScreen();
    expect(screen.queryByText('f')).toBeNull();
    expect(screen.getByText('and 2 more')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Collection name')).toBeNull();
  });

  test('says when the clipboard could not be read', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.mocked(readCopiedText).mockRejectedValue(new Error('Denied'));
    await open('/import');
    await press('Paste card list');
    expect(screen.getByText('Could not read what you copied.')).toBeOnTheScreen();
    warn.mockRestore();
  });

  test('needs the card list', async () => {
    mockCatalogState = { status: 'loading' };
    await open('/import');
    expect(screen.getByText('Loading card list…')).toBeOnTheScreen();
  });

  test('offers a retry when the card list fails to download', async () => {
    const retry = jest.fn();
    mockCatalogState = { status: 'error', retry };
    await open('/import');
    await press('Try again');
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe('scanning', () => {
  test('adds cards on top of an existing collection, skipping the top card in view', async () => {
    await open('/collection/box1');
    await press('Scan cards');
    expect(screen.getByLabelText('1 of Agumon')).toBeOnTheScreen();
    expect(mockIdentifier.mock.lastCall![0]).toBe(catalog);
    expect(mockCamera).toHaveBeenLastCalledWith(expect.objectContaining({ onRead: 'handleRead' }));
    await scan(agumon);
    expect(screen.getByText('Box 1: 3 cards')).toBeOnTheScreen();
    await scan(gabumon);
    expect(savedCards('Box 1')).toEqual(['Agumon', 'Gabumon', 'Agumon', 'Gabumon']);
  });

  test('shows around the picture when a card was scanned, until the picture moves', async () => {
    await open('/collection/box1/scan');
    const sendPicture = (brightness: number[]) =>
      act(async () => mockCamera.mock.lastCall![0].onThumbnail(brightness));
    expect(screen.getByLabelText('Waiting for a card')).toHaveStyle({ borderColor: '#ffffff' });
    await sendPicture([0, 0, 0, 0]);
    expect(mockHandleThumbnail).toHaveBeenLastCalledWith([0, 0, 0, 0]);

    await scan(agumon);
    expect(await screen.findByLabelText('Card scanned')).toHaveStyle({ borderColor: '#3ddc6f' });
    await sendPicture([0, 0, 0, 200]);
    expect(screen.getByLabelText('Waiting for a card')).toBeOnTheScreen();
  });

  test('keeps the screen on, but only while scanning', async () => {
    await open('/collection/box1');
    expect(mockAwake).not.toContain('scanning');
    await press('Scan cards');
    expect(mockAwake).toContain('scanning');
    await press('Done');
    expect(mockAwake).not.toContain('scanning');
  });

  test('lets only the copies on top be changed by hand', async () => {
    mockLoad.mockReturnValue([createCollection('box', 'Box')]);
    await open('/collection/box/scan');
    expect(screen.getByText('Place a card in view of the camera')).toBeOnTheScreen();
    for (const card of [agumon, gabumon, agumon]) await scan(card);
    await press('Remove one Agumon');
    expect(screen.getByLabelText('0 of Agumon')).toBeOnTheScreen();
    expect(button('Remove one Agumon')).toBeDisabled();
    await press('Add one Agumon');
    await press('Add one Agumon');
    expect(screen.getByLabelText('2 of Agumon')).toBeOnTheScreen();
    expect(savedCards('Box')).toEqual(['Agumon', 'Gabumon', 'Agumon', 'Agumon']);
  });

  test('notices an alternate art, and shows it in the collection and its details', async () => {
    mockLoad.mockReturnValue([createCollection('box', 'Box')]);
    await open('/collection/box');
    await press('Scan cards');
    await scan(agumon);
    await scan(agumon);
    mockStars = 1;
    await act(async () => {
      for (let i = 0; i < 3; i++) mockCamera.mock.lastCall![0].onStarArea('BT1-010', []);
    });
    expect(screen.getByText('BT1-010 ★')).toBeOnTheScreen();
    await press('Done');
    expect(button('Show card 1, Agumon, BT1-010')).toBeOnTheScreen();
    expect(preloadCardPhotos).toHaveBeenLastCalledWith(['BT1-010', 'BT1-010_P1']);
    await press('Show card 2, Agumon, BT1-010 ★');
    expect(screen.getByLabelText('Image of BT1-010 ★')).toHaveProp('source', {
      uri: 'https://world.digimoncard.com/images/cardlist/card/BT1-010_P1.png',
    });
  });

  test('notices "SP", and shows it in the collection and its details', async () => {
    mockLoad.mockReturnValue([createCollection('box', 'Box')]);
    await open('/collection/box');
    await press('Scan cards');
    await scan(agumon);
    mockStars = 'SP';
    await act(async () => {
      for (let i = 0; i < 3; i++) mockCamera.mock.lastCall![0].onStarArea('BT1-010', []);
    });
    await press('Done');
    await press('Show card 1, Agumon, BT1-010 SP');
    expect(screen.getByLabelText('Image of BT1-010 SP')).toHaveProp('source', {
      uri: 'https://world.digimoncard.com/images/cardlist/card/BT1-010_P2.png',
    });
  });

  test('recognizes an art without stars, and shows it in the collection', async () => {
    const boost = { number: 'P-036', name: 'Blue Memory Boost!' };
    mockCatalogState = { status: 'ready', catalog: new CardCatalog([boost]) };
    mockLoad.mockReturnValue([createCollection('box', 'Box')]);
    await open('/collection/box/scan');
    const readsArt = () => mockCamera.mock.lastCall![0].readsArt;
    expect(readsArt()).toBe(false);
    await scan({ number: 'BT99-001', name: 'Not listed' });
    expect(readsArt()).toBe(false);
    await scan(boost);
    expect(readsArt()).toBe(true);
    const { pixels } = artAreas.find(({ image }) => image === 'P-036_P3')!;
    await act(async () => {
      const { onArtArea } = mockCamera.mock.lastCall![0];
      for (let i = 0; i < 2; i++) onArtArea('P-036', Buffer.from(pixels, 'base64'));
    });
    expect(screen.getByText('P-036, alternate art 3')).toBeOnTheScreen();
    expect(mockSave.mock.lastCall![0][0].scans[1].card).toEqual({ ...boost, art: 3 });
    // It is known now, but the next copy can have another one.
    expect(readsArt()).toBe(false);
    await scan(boost);
    expect(readsArt()).toBe(true);
  });

  test('corrects a misread card', async () => {
    await open('/collection/box2/scan');
    await scan(patamon);
    await act(async () => mockDetect({ card: agumon, scanCount }));
    expect(savedCards('Box 2')).toEqual(['Gabumon', 'Agumon']);
  });

  test('asks for camera access on launch, and again on request', async () => {
    mockPermission = { hasPermission: false, canRequestPermission: true };
    await open('/collection/box1/scan');
    expect(mockRequestPermission).toHaveBeenCalledTimes(1);
    expect(mockCamera).not.toHaveBeenCalled();
    await press('Allow camera');
    expect(mockRequestPermission).toHaveBeenCalledTimes(2);
  });

  test('links to settings when camera access was denied', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    mockPermission = { hasPermission: false, canRequestPermission: false };
    await open('/collection/box1/scan');
    await press('Open settings');
    expect(openSettings).toHaveBeenCalledTimes(1);
  });

  test('explains when there is no back camera', async () => {
    mockDevice = undefined;
    await open('/collection/box1/scan');
    expect(screen.getByText('No back camera was found on this device.')).toBeOnTheScreen();
    expect(mockCamera).not.toHaveBeenCalled();
  });

  test('shows that the card list is loading', async () => {
    mockCatalogState = { status: 'loading' };
    await open('/collection/box1/scan');
    expect(screen.getByText('Loading card list…')).toBeOnTheScreen();
    expect(mockIdentifier.mock.lastCall![0]).toBeNull();
  });

  test('offers a retry when the card list fails to download', async () => {
    const retry = jest.fn();
    mockCatalogState = { status: 'error', retry };
    await open('/collection/box1/scan');
    await press('Try again');
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe('settings', () => {
  const day = (date: string) => new Date(`${date}T12:00:00Z`).getTime();
  const saved = { savedAt: day('2025-03-04'), cards: [agumon] };
  const refreshed = { savedAt: day('2026-12-28'), cards: [agumon, gabumon] };

  beforeEach(() => {
    jest.mocked(readSavedCards).mockReset().mockResolvedValue(saved);
    jest.mocked(refreshCards).mockReset();
  });

  test('refresh the card list, one download at a time', async () => {
    let finish!: () => void;
    jest
      .mocked(refreshCards)
      .mockReturnValue(new Promise((resolve) => (finish = () => resolve(refreshed))));
    await open();
    await press('Settings');
    expect(screen).toHavePathname('/settings');
    expect(screen.getByText(/^1 card, updated .*2025/)).toBeOnTheScreen();

    await press('Refresh card list');
    expect(button('Refreshing…')).toBeDisabled();
    await act(async () => finish());
    expect(screen.getByText(/^2 cards, updated .*2026/)).toBeOnTheScreen();
    expect(screen.getByText('The card list is up to date.')).toBeOnTheScreen();
    expect(button('Refresh card list')).toBeEnabled();
  });

  test('explain a failed refresh and keep showing the saved list', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.mocked(refreshCards).mockRejectedValue(new Error('Offline'));
    await open('/settings');
    await press('Refresh card list');
    expect(screen.getByText(/Could not refresh the card list/)).toBeOnTheScreen();
    expect(screen.getByText(/^1 card, updated/)).toBeOnTheScreen();
    expect(button('Refresh card list')).toBeEnabled();
    warn.mockRestore();
  });

  test('lead to Google Drive', async () => {
    await open('/settings');
    await press('Open Google Drive');
    expect(screen).toHavePathname('/drive');
    // Tests run as iOS, where it is not available.
    expect(screen.getByText(/Google Drive is not set up/)).toBeOnTheScreen();
  });

  test('say when no card list was downloaded yet', async () => {
    jest.mocked(readSavedCards).mockResolvedValue(null);
    await open('/settings');
    expect(screen.getByText('Not downloaded yet')).toBeOnTheScreen();
  });
});

describe('storage problems', () => {
  beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => {}));

  test('never overwrites collections that cannot be read', async () => {
    mockLoad.mockImplementation(() => {
      throw new Error('Damaged');
    });
    await open();
    expect(screen.getByText(/could not be read/)).toBeOnTheScreen();
    expect(screen.queryByText('New collection')).toBeNull();
    expect(mockSave).not.toHaveBeenCalled();
  });

  test('warns when a change could not be saved', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockSave.mockImplementation(() => {
      throw new Error('Disk full');
    });
    await open('/collection/box1');
    await press('Remove card 1, Agumon');
    expect(alert).toHaveBeenCalledWith('Could not save', expect.any(String));
  });
});

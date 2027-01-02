import { act, cleanup, fireEvent } from '@testing-library/react-native';
import { router, type Href } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { CardCatalog } from '../cards/CardCatalog';
import type { Card, CardDetails } from '../cards/types';
import type { CardCatalogState } from '../cards/useCardCatalog';
import { readCopiedText } from '../collections/clipboard';
import { putCollection, type Collection } from '../collections/collection';
import { loadCollections, saveCollections } from '../collections/collectionStore';
import { arrangeCards, countOwned, findCopySources, findOwnedIn } from '../collections/ownership';
import { sortCollections } from '../collections/sortCollections';
import { readCollectionFile, writeCollectionFile } from '../drive/collectionFile';
import { artOf, artPhotoId, photoIdOf } from '../cards/cardPhoto';
import { formatCardNumber } from '../components/formatCardNumber';

/**
 * Plays random people who open packs, build decks and move cards, on the real screens. After each
 * step, the app must say the same as a model of where every physical card lies, which follows the
 * rules of `docs/moving-cards.md`. Each seed is a story of its own, and a failure tells it.
 *
 * To search for new problems: `SEEDS=100-140 STEPS=60 npx jest simulation`.
 */

const mockDisk = new Map<string, string>();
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
jest.mock('../platform/documentFile', () => ({
  documentFile: (name: string) => ({
    name,
    get exists() {
      return mockDisk.has(name);
    },
    textSync: () => mockDisk.get(name),
    writeSync: (content: string) => mockDisk.set(name, content),
    moveSync(target: { name: string }) {
      mockDisk.set(target.name, mockDisk.get(name)!);
      mockDisk.delete(name);
    },
  }),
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

const details: CardDetails = { type: 'Digimon', colors: [], traits: [], effects: {}, keywords: [] };
const CARDS: Card[] = [
  { number: 'BT1-010', name: 'Agumon' },
  { number: 'BT1-029', name: 'Gabumon' },
  { number: 'BT1-048', name: 'Patamon' },
  { number: 'BT1-067', name: 'Palmon' },
];
const NAMES = [
  'Amber',
  'Birch',
  'Cedar',
  'Dune',
  'Ember',
  'Fjord',
  'Grove',
  'Heath',
  'Iris',
  'Jade',
];

/** What a card looks like. Cards that look the same are interchangeable. */
type Look = { number: string; art: number };
/** A copy that a deck lists, and the card that lies there for it. */
type Copy = {
  want: Look;
  held: Look | null;
  /** The box that the card was taken from, unless it was new. */
  boxId?: string;
};
type Box = { id: string; name: string; cards: Look[] };
type Deck = { id: string; name: string; copies: Copy[] };

const isSame = (a: Look, b: Look) => a.number === b.number && a.art === b.art;
const idOf = ({ number, art }: Look) => artPhotoId(number, art);
const nameOf = ({ number }: Look) => CARDS.find((card) => card.number === number)!.name;
const labelOf = (look: Look) =>
  `${nameOf(look)}, ${formatCardNumber(look.art ? look : { number: look.number })}`;

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.press(button(name));
const has = (name: string | RegExp) => screen.queryByRole('button', { name }) !== null;
const go = (path: string) =>
  act(async () => {
    jest.setSystemTime(Date.now() + 1000); // Time stands still otherwise, and ids are made of it.
    // Screens that stay open below would slow down each search for a button.
    if (router.canDismiss()) router.dismissAll();
    router.navigate(path as Href);
  });
/** For a pattern with the name of a box or deck, and not a longer one, as in "Birch deck". */
const exactly = (name: string) => `${name}(?! deck| cards)`;
const readApp = () => sortCollections(loadCollections());

let scanCount = 0;
const scan = (number: string, isNew = true) =>
  act(async () => {
    if (isNew) scanCount += 1;
    mockDetect({ card: CARDS.find((card) => card.number === number)!, scanCount });
  });

/** The same numbers for the same seed (mulberry32). */
function createRandom(seed: number) {
  let state = seed * 7919 + 1;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    upTo: (max: number) => 1 + Math.floor(next() * max),
    chance: (share: number) => next() < share,
    pick: <T,>(items: T[]): T => items[Math.floor(next() * items.length)],
  };
}

async function startApp() {
  await cleanup();
  scanCount = 0;
  await renderRouter('./src/app', { initialUrl: '/decks' });
}

/** Starts over with what the files on Google Drive have, in another order than they were made. */
function restoreBackups() {
  const files = readApp().map(writeCollectionFile);
  saveCollections(
    files
      .reverse()
      .map(readCollectionFile)
      .reduce(putCollection, [] as Collection[]),
  );
}

/** One person with their cards. Each step does the same with the real cards and in the app. */
function createPerson(seed: number) {
  const random = createRandom(seed);
  let boxes: Box[] = [];
  let decks: Deck[] = [];
  const story: string[] = [];
  const say = (line: string) => story.push(line);

  const byName = <T extends { name: string }>(all: T[]) =>
    [...all].sort((a, b) => a.name.localeCompare(b.name));
  const randomLook = (): Look => ({
    number: random.pick(CARDS).number,
    art: random.chance(0.3) ? 1 : 0,
  });
  const newName = () => {
    const taken = [...boxes, ...decks].map(({ name }) => name);
    const free = NAMES.filter((name) => !taken.some((other) => other.startsWith(name)));
    return free.length > 0 ? random.pick(free) : null;
  };
  /** The id of what was just made in the app. */
  const findNewId = () => {
    const known = [...boxes, ...decks].map(({ id }) => id);
    return readApp().find(({ id }) => !known.includes(id))!.id;
  };

  // What can be done with the cards themselves.

  /** Takes a card out of a box: the lowest one in the right art, or else the lowest one. */
  function takeFromBox(box: Box, look: Look): Look {
    const same = box.cards.findIndex((card) => isSame(card, look));
    const index = same >= 0 ? same : box.cards.findIndex(({ number }) => number === look.number);
    return box.cards.splice(index, 1)[0];
  }
  const heldIn = (deck: Deck, number: string) =>
    deck.copies.filter(({ held }) => held?.number === number);
  /** What a copy becomes that gets the card of another deck. */
  function takeFromDeck(deck: Deck, look: Look): Copy {
    const all = heldIn(deck, look.number);
    const copy = all.find(({ held }) => isSame(held!, look)) ?? all[0];
    const { held, boxId } = copy;
    copy.held = null;
    delete copy.boxId;
    // The app knows a card that was scanned by itself, and lists it as what it is.
    return boxId ? { want: look, held, boxId } : { want: held!, held };
  }
  function removeCopy(deck: Deck, copy: Copy) {
    deck.copies = deck.copies.filter((other) => other !== copy);
  }
  function putScanned(deck: Deck, number: string): { undo: () => void } {
    const look = { number, art: 0 };
    const missing = deck.copies.filter(({ want, held }) => !held && want.number === number);
    const filled = missing.find(({ want }) => isSame(want, look)) ?? missing[0];
    if (filled) removeCopy(deck, filled);
    const copy: Copy = { want: look, held: look };
    deck.copies.push(copy);
    return {
      undo() {
        removeCopy(deck, copy);
        if (filled) deck.copies.push(filled);
      },
    };
  }

  // Ways around the app.

  async function open(stack: Box | Deck) {
    await go(`/collection/${stack.id}`);
    const rows = screen
      .queryAllByRole('button', { name: /^Show (card )?\d/ })
      .map((row) => row.props.accessibilityLabel);
    if ('copies' in stack) {
      const counts = new Map<string, number>();
      for (const { want } of stack.copies) {
        counts.set(labelOf(want), (counts.get(labelOf(want)) ?? 0) + 1);
      }
      expect(rows.length).toBe(counts.size);
      for (const [label, count] of counts) {
        // The normal art is only told apart by what does not follow it.
        const starts = rows.filter((row) => row.startsWith(`Show ${count} of ${label}`));
        expect([label, count, starts.length > 0]).toEqual([label, count, true]);
      }
    } else {
      expect(rows).toEqual(
        stack.cards.slice(0, rows.length).map((card, i) => `Show card ${i + 1}, ${labelOf(card)}`),
      );
      expect(rows.length).toBeGreaterThanOrEqual(Math.min(10, stack.cards.length));
    }
  }
  const openMenu = async (stack: Box | Deck, item: string) => {
    await open(stack);
    await press('Menu');
    await press(item);
  };
  /** Presses a button of the last message that the app showed. */
  const answerAlert = (label: string) =>
    act(async () =>
      jest.mocked(Alert.alert).mock.lastCall![2]!.find(({ text }) => text === label)!.onPress!(),
    );
  const entryOf = (deck: Deck, look: Look) => deck.copies.filter(({ want }) => isSame(want, look));
  const openRow = (deck: Deck, look: Look) => {
    const end = look.art ? '' : '(?!, alternate art)';
    return button(new RegExp(`^Show ${entryOf(deck, look).length} of ${labelOf(look)}${end}`));
  };

  /** Where a card that leaves a deck goes. Null if that is canceled. */
  async function chooseBox(): Promise<Box | 'nowhere' | null> {
    for (const { name } of boxes) expect(has(new RegExp(`^${exactly(name)}.*On top`))).toBe(true);
    if (random.chance(0.1)) {
      await press('Cancel');
      return null;
    }
    if (random.chance(0.1)) {
      await press(/^None/);
      return 'nowhere';
    }
    const box = random.pick(boxes);
    await press(new RegExp(`^${exactly(box.name)}.*On top`));
    return box;
  }

  /** Answers where copies come from that are added to a deck. Returns false if it is canceled. */
  async function addFromSources(deck: Deck, want: Look, count: number): Promise<boolean> {
    let needed = count;
    let places = byName(boxes.filter(({ cards }) => cards.some((c) => c.number === want.number)));
    let others = byName(decks.filter((d) => d !== deck && heldIn(d, want.number).length > 0));
    // Nothing moves before all questions are answered.
    const takes: (() => Copy)[] = [];
    const takeBox = (box: Box) => {
      const available = box.cards.filter(({ number }) => number === want.number).length;
      const taken = Math.min(needed, available);
      for (let i = 0; i < taken; i++) {
        takes.push(() => ({ want, held: takeFromBox(box, want), boxId: box.id }));
      }
      needed -= taken;
      places = places.filter((other) => other !== box);
      say(`  ${taken} from ${box.name}`);
    };
    while (needed > 0 && places.length + others.length > 0) {
      if (places.length === 1) {
        takeBox(places[0]);
        continue;
      }
      if (random.chance(0.07)) {
        await press('Cancel');
        say('  canceled');
        return false;
      }
      if (places.length > 0) {
        for (const { name } of places)
          expect(has(new RegExp(`^${exactly(name)}.*Takes card`))).toBe(true);
        const box = random.pick(places);
        await press(new RegExp(`^${exactly(box.name)}.*Takes card`));
        takeBox(box);
        continue;
      }
      for (const { name } of others)
        expect(has(new RegExp(`^Move from ${exactly(name)}`))).toBe(true);
      if (random.chance(0.25)) {
        await press(/^Add without moving/);
        say('  the rest without moving');
        break;
      }
      const source = random.pick(others);
      await press(new RegExp(`^Move from ${exactly(source.name)}`));
      const taken = Math.min(needed, heldIn(source, want.number).length);
      for (let i = 0; i < taken; i++) takes.push(() => takeFromDeck(source, want));
      needed -= taken;
      others = others.filter((other) => other !== source);
      say(`  ${taken} from deck ${source.name}`);
    }
    for (const take of takes) deck.copies.push(take());
    for (let i = 0; i < needed; i++) deck.copies.push({ want, held: null });
    return true;
  }

  // The steps of a story. They return false if there is nothing to do it with.

  const steps: Record<string, [weight: number, step: () => Promise<boolean | void>]> = {
    openPack: [
      5,
      async () => {
        const box = random.pick(boxes);
        if (!box) return false;
        const pulls = Array.from({ length: random.upTo(6) }, () => random.pick(CARDS).number);
        say(`scan ${pulls.map((n) => nameOf({ number: n, art: 0 })).join()} into ${box.name}`);
        await open(box);
        await press('Scan cards');
        const top = box.cards.at(-1);
        if (top) await scan(top.number); // It is in view before the first new card.
        for (const number of pulls) {
          if (random.chance(0.2)) {
            const misread = random.pick(CARDS).number;
            await scan(misread);
            await scan(number, false);
            say(`  misread as ${nameOf({ number: misread, art: 0 })}`);
          } else await scan(number);
          const card = { number, art: 0 };
          box.cards.push(card);
          if (random.chance(0.15)) {
            await press(`Remove one ${nameOf(card)}`);
            box.cards.pop();
            say('  − once');
          } else if (random.chance(0.15)) {
            await press(`Add one ${nameOf(card)}`);
            box.cards.push(card);
            say('  + once');
          }
        }
      },
    ],
    buySingles: [
      3,
      async () => {
        const box = random.pick(boxes);
        if (!box) return false;
        const look = randomLook();
        const count = random.upTo(4);
        say(`add ${count} ${idOf(look)} to ${box.name} by name`);
        await open(box);
        await addByName(look, count, 'Add to collection');
        for (let i = 0; i < count; i++) box.cards.push(look);
      },
    ],
    newBox: [
      1,
      async () => {
        const name = newName();
        if (!name || boxes.length >= 4) return false;
        say(`new box ${name}`);
        await go('/');
        await press('New collection');
        await fireEvent.changeText(screen.getByLabelText('Collection name'), name);
        await press('Start scanning');
        boxes.push({ id: findNewId(), name, cards: [] });
      },
    ],
    newDeck: [
      2,
      async () => {
        const name = newName();
        if (!name || decks.length >= 4) return false;
        say(`new deck ${name}`);
        await go('/decks');
        await press('New deck');
        await fireEvent.changeText(screen.getByLabelText('Deck name'), name);
        await press('Add cards');
        decks.push({ id: findNewId(), name, copies: [] });
      },
    ],
    importDeck: [
      2,
      async () => {
        const name = newName();
        if (!name || decks.length >= 4) return false;
        const list = CARDS.filter(() => random.chance(0.6)).map((card) => ({
          card,
          count: random.upTo(random.chance(0.1) ? 6 : 4),
        }));
        if (list.length === 0) return false;
        const text = list.map(({ card, count }) => `${count} ${card.name} ${card.number}`);
        say(`import deck ${name}: ${text.join()}`);
        jest.mocked(readCopiedText).mockResolvedValue(text.join('\n'));
        await go('/decks');
        await press('Import');
        await press('Paste card list');
        await fireEvent.changeText(screen.getByLabelText('Deck name'), name);
        await press(/^Import \d/);
        const copies = list.flatMap(({ card, count }) => {
          const want = { number: card.number, art: 0 };
          return Array.from({ length: count }, (): Copy => {
            const places = byName(boxes);
            const box =
              places.find(({ cards }) => cards.some((other) => isSame(other, want))) ??
              places.find(({ cards }) => cards.some(({ number }) => number === want.number));
            return box
              ? { want, held: takeFromBox(box, want), boxId: box.id }
              : { want, held: null };
          });
        });
        decks.push({ id: findNewId(), name, copies });
      },
    ],
    deckFromBox: [
      1,
      async () => {
        const box = random.pick(boxes.filter(({ cards }) => cards.length > 0));
        if (!box || decks.length >= 4) return false;
        if (decks.some(({ name }) => name === `${box.name} deck`)) return false;
        say(`deck from box ${box.name}`);
        await openMenu(box, 'Make a deck from this');
        const copies = box.cards.map((card) => ({ want: card, held: card, boxId: box.id }));
        box.cards = [];
        decks.push({ id: findNewId(), name: `${box.name} deck`, copies });
      },
    ],
    addToDeck: [
      6,
      async () => {
        const deck = random.pick(decks);
        if (!deck) return false;
        const want = randomLook();
        const count = random.upTo(4);
        say(`add ${count} ${idOf(want)} to deck ${deck.name}`);
        await open(deck);
        await addByName(want, count, 'Add to deck');
        await addFromSources(deck, want, count);
      },
    ],
    plusInDeck: [
      3,
      async () => {
        const deck = random.pick(decks);
        const copy = deck && random.pick(deck.copies);
        if (!copy) return false;
        const { want } = copy;
        say(`+ ${idOf(want)} in deck ${deck.name}`);
        await open(deck);
        await press(`Add one ${labelOf(want)}`);
        await addFromSources(deck, want, 1);
      },
    ],
    minusInDeck: [
      4,
      async () => {
        const deck = random.pick(decks);
        const any = deck && random.pick(deck.copies);
        if (!any) return false;
        const copies = entryOf(deck, any.want);
        const copy = copies.findLast(({ held }) => !held) ?? copies.at(-1)!;
        say(`− ${idOf(any.want)} in deck ${deck.name}`);
        await open(deck);
        await press(`Remove one ${labelOf(any.want)}`);
        if (copy.held && boxes.length > 0) {
          const target = await chooseBox();
          say(`  to ${target && typeof target === 'object' ? target.name : target}`);
          if (!target) return;
          if (target !== 'nowhere') target.cards.push(copy.held);
        }
        removeCopy(deck, copy);
      },
    ],
    fillCopy: [
      6,
      async () => {
        const deck = random.pick(decks.filter(({ copies }) => copies.some(({ held }) => !held)));
        if (!deck) return false;
        const { want } = random.pick(deck.copies.filter(({ held }) => !held));
        const copy = entryOf(deck, want).findLast(({ held }) => !held)!;
        await open(deck);
        const row = openRow(deck, want);
        if (random.chance(0.5)) await fireEvent.press(row);
        else await fireEvent(row, 'longPress', { nativeEvent: { pageX: 1, pageY: 1 } });
        const places = boxes.filter(({ cards }) => cards.some((c) => c.number === want.number));
        const others = decks.filter((d) => d !== deck && heldIn(d, want.number).length > 0);
        expect(screen.queryAllByRole('button', { name: /^(Take|Move) from/ }).length).toBe(
          places.length + others.length,
        );
        const source = random.pick([...places, ...others, null]);
        say(`fill ${idOf(want)} in deck ${deck.name} from ${source?.name ?? 'the shop'}`);
        if (!source) {
          await press('Add a card I bought');
          copy.held = want;
        } else if ('cards' in source) {
          await press(`Take from ${source.name}`);
          Object.assign(copy, { held: takeFromBox(source, want), boxId: source.id });
        } else {
          await press(`Move from ${source.name}`);
          Object.assign(copy, takeFromDeck(source, want));
        }
      },
    ],
    getMissing: [
      3,
      async () => {
        const deck = random.pick(decks.filter(({ copies }) => copies.some(({ held }) => !held)));
        if (!deck) return false;
        const countIn = (source: Box | Deck) =>
          CARDS.reduce((total, { number }) => {
            const needed = deck.copies.filter((c) => !c.held && c.want.number === number).length;
            const available =
              'cards' in source
                ? source.cards.filter((card) => card.number === number).length
                : heldIn(source, number).length;
            return total + Math.min(needed, available);
          }, 0);
        const sources = [...boxes, ...decks.filter((other) => other !== deck)].filter(countIn);
        await open(deck);
        if (sources.length === 0) return expect(has('Get missing cards')).toBe(false);
        await press('Get missing cards');
        for (const source of sources) {
          const count = countIn(source);
          const cards = `${count} card${count === 1 ? '' : 's'}`;
          expect(has(new RegExp(`^${exactly(source.name)}.*[^\\d]${cards}`))).toBe(true);
        }
        const source = random.pick(sources);
        say(`get missing cards of ${deck.name} from ${source.name}`);
        await press(new RegExp(`^${exactly(source.name)}.*(Takes them|That deck)`));
        const looksIn = () =>
          'cards' in source
            ? source.cards
            : source.copies.flatMap(({ held }) => (held ? [held] : []));
        for (const isExact of [true, false]) {
          for (const copy of deck.copies.filter(({ held }) => !held)) {
            const { want } = copy;
            const fits = looksIn().some((look) =>
              isExact ? isSame(look, want) : look.number === want.number,
            );
            if (!fits) continue;
            if ('cards' in source) {
              Object.assign(copy, { held: takeFromBox(source, want), boxId: source.id });
            } else Object.assign(copy, takeFromDeck(source, want));
          }
        }
      },
    ],
    exchangeArt: [
      5,
      async () => {
        const deck = random.pick(decks);
        const any = deck && random.pick(deck.copies);
        if (!any) return false;
        const { number } = any.want;
        const art = 1 - any.want.art;
        const isAll = random.chance(0.6);
        const copies = entryOf(deck, any.want).slice(isAll ? 0 : -1);
        say(`art ${art} for ${copies.length} ${idOf(any.want)} in deck ${deck.name}`);
        await open(deck);
        await fireEvent.press(openRow(deck, any.want));
        await swipeTo(art);
        await press(isAll ? /^Use this art for all/ : 'Use this art for 1 copy');
        const originals = copies.filter(({ held }) => held && held.art !== art);
        const want = { number, art };
        const list = () => copies.forEach((copy) => (copy.want = want));
        if (originals.length === 0) return list();
        if (random.chance(0.2)) {
          say('  kept');
          await press(/^Still in the deck/);
          return list();
        }
        if (random.chance(0.25)) {
          say('  corrected');
          await press(/^It was this art all along/);
          originals.forEach((copy) => (copy.held = want));
          return list();
        }
        const target = await chooseBox();
        say(`  originals to ${target && typeof target === 'object' ? target.name : target}`);
        if (!target) return;
        const sources: (Box | Deck | null)[] = [];
        while (sources.length < originals.length) {
          const countIn = (source: Box | Deck) =>
            'cards' in source
              ? source.cards.filter((card) => isSame(card, want)).length
              : heldIn(source, number).filter(({ held }) => isSame(held!, want)).length;
          const left = [...boxes, ...decks].filter(
            (source) => source !== deck && countIn(source) > 0 && !sources.includes(source),
          );
          expect(screen.queryAllByRole('button', { name: /^(Take|Move) from .*\d×/ }).length).toBe(
            left.length,
          );
          if (random.chance(0.1)) {
            await press('Cancel');
            say('  canceled');
            return;
          }
          if (random.chance(0.2)) {
            await press(/^I don’t have it yet/);
            say('  the rest is missing');
            break;
          }
          const source = random.pick([...left, null]);
          say(`  from ${source?.name ?? 'the shop'}`);
          const needed = originals.length - sources.length;
          if (source) {
            await press(new RegExp(`^(Take|Move) from ${exactly(source.name)}.*\\d×`));
            for (let i = Math.min(needed, countIn(source)); i > 0; i--) sources.push(source);
          } else {
            await press(/^Add a card I bought.*It was in none/);
            for (let i = needed; i > 0; i--) sources.push(null);
          }
        }
        list();
        for (const copy of originals) {
          if (target !== 'nowhere') target.cards.push(copy.held!);
          copy.held = null;
          delete copy.boxId;
        }
        sources.forEach((source, index) => {
          const copy = originals[index];
          if (!source) copy.held = want;
          else if ('cards' in source) {
            Object.assign(copy, { held: takeFromBox(source, want), boxId: source.id });
          } else Object.assign(copy, takeFromDeck(source, want));
        });
      },
    ],
    artInBox: [
      2,
      async () => {
        const box = random.pick(boxes.filter(({ cards }) => cards.length > 0));
        if (!box) return false;
        const index = random.upTo(Math.min(10, box.cards.length)) - 1;
        const card = box.cards[index];
        say(`other art for card ${index + 1} in ${box.name}`);
        await open(box);
        await press(`Show card ${index + 1}, ${labelOf(card)}`);
        await swipeTo(1 - card.art);
        await press('Use this art');
        box.cards[index] = { ...card, art: 1 - card.art };
      },
    ],
    moveToBox: [
      4,
      async () => {
        const box = random.pick(boxes.filter(({ cards }) => cards.length > 0));
        if (!box || boxes.length < 2) return false;
        const target = random.pick(boxes.filter((other) => other !== box));
        // Only the first rows are on screen.
        const places = box.cards.slice(0, 10).map((_, index) => index + 1);
        const picked = places.filter(() => random.chance(0.4));
        if (picked.length === 0) picked.push(random.pick(places));
        say(`move cards ${picked.join()} of ${box.name} to ${target.name}`);
        const labelAt = (place: number) => `card ${place}, ${labelOf(box.cards[place - 1])}`;
        if (picked.length === 1 && random.chance(0.5)) {
          await open(box);
          const row = button(`Show ${labelAt(picked[0])}`);
          await fireEvent(row, 'longPress', { nativeEvent: { pageX: 1, pageY: 1 } });
          await press(`Move card ${picked[0]}`);
        } else {
          await openMenu(box, 'Move cards');
          // The order in which they are tapped does not matter.
          for (const place of random.chance(0.5) ? picked : [...picked].reverse()) {
            await fireEvent.press(
              screen.getByRole('checkbox', { name: `Select ${labelAt(place)}` }),
            );
          }
          await press(`Move ${picked.length} card${picked.length === 1 ? '' : 's'}`);
        }
        if (random.chance(0.1)) {
          await fireEvent.press(screen.getAllByRole('button', { name: 'Cancel' })[0]);
          say('  canceled');
          return;
        }
        await press(new RegExp(`^${exactly(target.name)}.*On top`));
        target.cards.push(...picked.map((place) => box.cards[place - 1]));
        box.cards = box.cards.filter((_, index) => !picked.includes(index + 1));
      },
    ],
    sellFromBox: [
      2,
      async () => {
        const box = random.pick(boxes.filter(({ cards }) => cards.length > 0));
        if (!box) return false;
        const index = random.upTo(Math.min(10, box.cards.length)) - 1;
        say(`remove card ${index + 1} of ${box.name}`);
        await open(box);
        await press(`Remove card ${index + 1}, ${nameOf(box.cards[index])}`);
        box.cards.splice(index, 1);
      },
    ],
    scanIntoDeck: [
      4,
      async () => {
        const deck = random.pick(decks);
        if (!deck) return false;
        say(`scan into deck ${deck.name}`);
        await open(deck);
        await press('Scan cards');
        const top = deck.copies.at(-1);
        if (top?.held && !top.boxId) await scan(top.want.number);
        for (let i = random.upTo(4); i > 0; i--) {
          const { number } = random.pick(CARDS);
          const name = nameOf({ number, art: 0 });
          const misread = random.chance(0.25) ? random.pick(CARDS).number : number;
          await scan(misread);
          let scanned = putScanned(deck, misread);
          if (misread !== number) {
            scanned.undo();
            await scan(number, false);
            scanned = putScanned(deck, number);
            say(`  misread as ${nameOf({ number: misread, art: 0 })}`);
          }
          say(`  ${name}`);
          if (random.chance(0.2)) {
            await press(`Remove one ${name}`);
            scanned.undo();
            say('  − once');
          } else if (random.chance(0.2)) {
            await press(`Add one ${name}`);
            putScanned(deck, number);
            say('  + once');
          }
        }
      },
    ],
    takeApart: [
      2,
      async () => {
        const deck = random.pick(decks);
        if (!deck || decks.length < 2) return false;
        say(`delete deck ${deck.name}`);
        await openMenu(deck, 'Delete');
        const held = deck.copies.flatMap((copy) => (copy.held ? [copy.held] : []));
        if (held.length > 0 && boxes.length > 0) {
          const target = await chooseBox();
          say(`  to ${target && typeof target === 'object' ? target.name : target}`);
          if (!target) return;
          if (target === 'nowhere') await answerAlert('Delete');
          else target.cards.push(...held);
        } else await answerAlert('Delete');
        decks = decks.filter((other) => other !== deck);
      },
    ],
    sellBox: [
      0.5,
      async () => {
        const box = random.pick(boxes);
        if (!box || boxes.length < 2) return false;
        say(`delete box ${box.name}`);
        await openMenu(box, 'Delete');
        await answerAlert('Delete');
        boxes = boxes.filter((other) => other !== box);
        for (const copy of decks.flatMap(({ copies }) => copies)) {
          if (copy.boxId === box.id) delete copy.boxId; // The card stays in the deck.
        }
      },
    ],
    rename: [
      1,
      async () => {
        const stack = random.pick([...boxes, ...decks]);
        const name = newName();
        if (!stack || !name) return false;
        say(`rename ${stack.name} to ${name}`);
        await openMenu(stack, 'Rename');
        const isDeck = 'copies' in stack;
        const field = screen.getByLabelText(isDeck ? 'Deck name' : 'Collection name');
        await fireEvent.changeText(field, name);
        await press('Save');
        stack.name = name;
      },
    ],
    copyToBox: [
      0.5,
      async () => {
        const deck = random.pick(decks.filter(({ copies }) => copies.length > 0));
        if (!deck || boxes.length >= 4) return false;
        const name = `${deck.name} cards`;
        if ([...boxes, ...decks].some((other) => other.name === name)) return false;
        say(`copy deck ${deck.name} to a box`);
        await openMenu(deck, 'Copy to a new collection');
        if (deck.copies.some(({ held, boxId }) => !held || boxId)) await answerAlert('Copy');
        const id = findNewId();
        const scanned = deck.copies.filter(({ held, boxId }) => held && !boxId);
        const box = {
          id,
          name,
          cards: deck.copies.map((copy) => (scanned.includes(copy) ? copy.held! : copy.want)),
        };
        // Those that were scanned are in the box for the app from now on, but lie in the deck.
        for (const copy of scanned) {
          takeFromBox(box, copy.held!);
          copy.boxId = id;
        }
        boxes.push(box);
      },
    ],
    restart: [
      2,
      async () => {
        say('restart the app');
        await startApp();
      },
    ],
    newPhone: [
      1,
      async () => {
        say('restore the backups on a new phone');
        restoreBackups();
        await startApp();
      },
    ],
  };

  async function addByName(look: Look, count: number, label: string) {
    await press('Add by name');
    await fireEvent.changeText(screen.getByLabelText('Search all cards'), nameOf(look));
    await press(/^Choose /);
    if (look.art) await swipeTo(look.art);
    for (let copies = 1; copies < count; copies++) await press('One copy more');
    await press(label);
  }

  async function swipeTo(art: number) {
    const arts = () => screen.getByTestId('arts'); // Starts over once its width is known.
    await fireEvent(arts(), 'layout', { nativeEvent: { layout: { width: 300 } } });
    await fireEvent.scroll(arts(), { nativeEvent: { contentOffset: { x: 300 * art, y: 0 } } });
  }

  /**
   * If a deck has several copies of a card that lists them in the same art, it does not matter which
   * of its cards is for which copy. This follows what the app chose, as it removes the last one.
   */
  function matchCopies() {
    const collections = readApp();
    for (const { id, copies } of decks) {
      const { scans } = collections.find((other) => other.id === id)!;
      const arts = new Map(
        findOwnedIn(
          collections,
          id,
          scans.map((scan) => scan.id),
        ).map(({ scanId, card, takenFrom }) => [
          scanId,
          { art: artOf(card), boxId: takenFrom?.collection.id },
        ]),
      );
      copies.forEach((copy, index) => {
        const inApp = scans[index] && arts.get(scans[index].id);
        const match = copies.findIndex(
          ({ want, held, boxId }, other) =>
            other >= index &&
            isSame(want, copy.want) &&
            held?.art === inApp?.art &&
            boxId === inApp?.boxId,
        );
        if (match < 0) return;
        const { held, boxId } = copies[match];
        copies[match] = { ...copies[match], held: copy.held, boxId: copy.boxId };
        copies[index] = { ...copy, held, boxId };
      });
    }
  }

  /** What the app says about where each card is, in the same form as the cards themselves. */
  function describeApp() {
    const collections = readApp();
    const { stacks } = arrangeCards(collections);
    return {
      boxes: Object.fromEntries(
        stacks
          .filter(({ isDeck }) => !isDeck)
          .map(({ name, scans }) => [name, scans.map(({ card }) => photoIdOf(card))]),
      ),
      decks: Object.fromEntries(
        stacks
          .filter(({ isDeck }) => isDeck)
          .map((deck) => [deck.name, describeDeck(collections, deck)]),
      ),
      owned: CARDS.map(({ number }) => countOwned(collections, number).count),
    };
  }
  function describeDeck(collections: Collection[], deck: Collection) {
    const owned = new Map(
      findOwnedIn(
        collections,
        deck.id,
        deck.scans.map(({ id }) => id),
      ).map(({ scanId, card }) => [scanId, artOf(card)]),
    );
    const sources = [...findCopySources(collections, deck)].map(([scanId, { from }]) => {
      const { number } = deck.scans.find(({ id }) => id === scanId)!.card;
      return `${number} ${from === 'otherArt' ? 'owned' : from}`;
    });
    return {
      copies: deck.scans.map(
        ({ id, card }) => `${photoIdOf(card)} has ${owned.get(id) ?? 'nothing'}`,
      ),
      sources: sources.sort(),
    };
  }

  function describeReality() {
    const isHere = (number: string) => (look: Look | null) => look?.number === number;
    const spare = (number: string) =>
      boxes.flatMap(({ cards }) => cards).filter(isHere(number)).length;
    const inDecks = (number: string, all: Deck[]) =>
      all.flatMap((deck) => heldIn(deck, number)).length;
    return {
      boxes: Object.fromEntries(boxes.map(({ name, cards }) => [name, cards.map(idOf)])),
      decks: Object.fromEntries(
        decks.map((deck) => {
          const others = decks.filter((other) => other !== deck);
          const sources = CARDS.flatMap(({ number }) => {
            const copies = deck.copies.filter(({ want }) => want.number === number);
            const missing = copies.filter(({ held }) => !held).length;
            const inBoxes = Math.min(missing, spare(number));
            const elsewhere = Math.min(missing - inBoxes, inDecks(number, others));
            return [
              ...Array(copies.length - missing).fill(`${number} owned`),
              ...Array(inBoxes).fill(`${number} collection`),
              ...Array(elsewhere).fill(`${number} otherDeck`),
              ...Array(missing - inBoxes - elsewhere).fill(`${number} unowned`),
            ];
          });
          return [
            deck.name,
            {
              copies: deck.copies.map(
                ({ want, held }) => `${idOf(want)} has ${held?.art ?? 'nothing'}`,
              ),
              sources: sources.sort(),
            },
          ];
        }),
      ),
      owned: CARDS.map(({ number }) => spare(number) + inDecks(number, decks)),
    };
  }

  async function live(stepCount: number) {
    await startApp();
    await steps.newBox[1]();
    await steps.openPack[1]();
    await steps.newDeck[1]();
    const names = Object.keys(steps);
    const weighted = names.flatMap((name) => Array(steps[name][0] * 2).fill(name) as string[]);
    for (let done = 0; done < stepCount;) {
      try {
        if ((await steps[random.pick(weighted)][1]()) === false) continue;
        done += 1;
        matchCopies();
        expect(describeApp()).toEqual(describeReality());
      } catch (error) {
        const { message } = error as Error;
        throw new Error(`Seed ${seed}:\n${story.slice(-25).join('\n')}\n\n${message}`);
      }
    }
  }
  return { live };
}

const stepCount = Number(process.env.STEPS ?? 30);
const [firstSeed, lastSeed] = (process.env.SEEDS ?? '1-4').split('-').map(Number);
const seeds = Array.from({ length: lastSeed - firstSeed + 1 }, (_, index) => firstSeed + index);

beforeEach(() => {
  mockDisk.clear();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const cards = CARDS.map((card) => ({ ...card, details }));
  mockCatalogState = { status: 'ready', catalog: new CardCatalog(cards) };
});

test.each(seeds)(
  'the app knows where all cards are, in story %i',
  async (seed) => {
    await createPerson(seed).live(stepCount);
  },
  stepCount * 5_000,
);

test('a booster box, two decks of 50 cards, and a new phone', async () => {
  const cards = Array.from({ length: 48 }, (_, index) => ({
    number: `BT1-${String(index + 10).padStart(3, '0')}`,
    name: `Digimon ${index + 10}`,
  }));
  const catalog = new CardCatalog(cards.map((card) => ({ ...card, details })));
  mockCatalogState = { status: 'ready', catalog };
  const idNamed = (name: string) => readApp().find((stack) => stack.name === name)!.id;
  const shown = (name: string) =>
    arrangeCards(readApp()).stacks.find((stack) => stack.name === name)!;
  const numbersIn = (name: string) => shown(name).scans.map(({ card }) => card.number);
  /** How many cards lie in a deck, as opposed to how many it lists. */
  const countHeld = (name: string) =>
    [...findCopySources(readApp(), shown(name)).values()].filter(({ from }) => from === 'owned')
      .length;
  const countAll = () =>
    cards.reduce((total, { number }) => total + countOwned(readApp(), number).count, 0);
  const importDeck = async (name: string, list: Card[]) => {
    const lines = list.map((card, index) => `${index < 2 ? 1 : 4} ${card.name} ${card.number}`);
    jest.mocked(readCopiedText).mockResolvedValue(lines.join('\n'));
    await go('/decks');
    await press('Import');
    await press('Paste card list');
    await fireEvent.changeText(screen.getByLabelText('Deck name'), name);
    await press('Import 50 cards');
  };

  // 24 packs of 12 cards, so there are 6 of each.
  await startApp();
  await go('/');
  await press('New collection');
  await fireEvent.changeText(screen.getByLabelText('Collection name'), 'Binder');
  await press('Start scanning');
  const pulls = Array.from({ length: 24 * 12 }, (_, index) => cards[(index * 5) % 48].number);
  await act(async () => {}); // The camera is ready.
  for (const number of pulls) {
    scanCount += 1;
    const card = cards.find((other) => other.number === number)!;
    await act(async () => mockDetect({ card, scanCount }));
  }
  expect(numbersIn('Binder')).toEqual(pulls);

  // Both decks have 14 cards, of which they share 7. There are not enough of those for both.
  await importDeck('Red', cards.slice(0, 14));
  await importDeck('Blue', cards.slice(7, 21));
  expect(countHeld('Red')).toBe(50);
  // Blue needs 1 of two cards, and 4 of five that only have 2 left after Red took 4.
  expect(countHeld('Blue')).toBe(50 - 5 * 2);
  expect(numbersIn('Binder')).toHaveLength(288 - 50 - 40);
  const needed = [...numbersIn('Red'), ...numbersIn('Blue')];
  const left = [...pulls];
  for (const number of needed) {
    const index = left.indexOf(number); // The lowest one goes into a deck.
    if (index >= 0) left.splice(index, 1);
  }
  expect(numbersIn('Binder')).toEqual(left);

  // Blue is played today, so it gets its cards from Red.
  await go(`/collection/${idNamed('Blue')}`);
  await press('Get missing cards');
  await press(/^Red.*10 cards/);
  expect(countHeld('Blue')).toBe(50);
  expect(countHeld('Red')).toBe(40);
  expect(numbersIn('Binder')).toEqual(left);

  restoreBackups();
  await startApp();
  expect([countHeld('Blue'), countHeld('Red'), countAll()]).toEqual([50, 40, 288]);

  // Red is taken apart. Its cards go on top, in the order of its list.
  const inRed = findOwnedIn(
    readApp(),
    idNamed('Red'),
    shown('Red').scans.map(({ id }) => id),
  ).map(({ card }) => card.number);
  await go(`/collection/${idNamed('Red')}`);
  await press('Menu');
  await press('Delete');
  await press(/^Binder.*On top/);
  expect(numbersIn('Binder')).toEqual([...left, ...inRed]);
  expect([countHeld('Blue'), countAll()]).toEqual([50, 288]);
}, 60_000);

import {
  createContext,
  use,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, View } from 'react-native';

import type { Card } from '../cards/types.ts';
import { Notice } from '../components/Notice';
import { showAlert } from '../platform/showAlert.ts';
import {
  changeCollection,
  createCollection,
  putCollection,
  type Collection,
  type CollectionChange,
} from './collection.ts';
import { loadCollections, saveCollections } from './collectionStore.ts';
import {
  arrangeCards,
  IN_DECKS_ID,
  deleteCollection,
  exchangeArt,
  fillAll,
  fillCopy,
  isTopInDeck,
  moveCards,
  putHeldBelow,
  recordHeld,
  takeOutOfDeck,
  type Arrangement,
  type ArtExchange,
  type Destination,
  type FillSource,
} from './ownership.ts';
import { sortCollections } from './sortCollections.ts';

/** The cards of a new deck were not scanned into it, so they are not more owned cards. */
type NewCollection = {
  cards?: Card[];
  isDeck?: boolean;
  /** The collection that the cards of a new deck are taken from. */
  takenFromId?: string;
};

type Action =
  | { type: 'created'; id: string; name: string; options: NewCollection; now: number }
  | { type: 'loaded'; collection: Collection }
  | { type: 'deleted'; id: string }
  | { type: 'takenOut'; id: string; scanIds: number[]; destination: Destination }
  | { type: 'moved'; id: string; scanIds: number[]; toId: string }
  | { type: 'allFilled'; id: string; from: Collection; now: number }
  | { type: 'filled'; id: string; scanId: number; source: FillSource; now: number }
  | { type: 'artExchanged'; id: string; exchange: ArtExchange; now: number }
  | { type: 'changed'; id: string; change: CollectionChange };

type Collections = {
  /** As they are saved, sorted by name. Collections also have their cards that are in decks. */
  collections: Collection[];
  /** Where the cards are now, which is what to show. */
  arrangement: Arrangement;
  /** Finds a collection or deck to show by its id, including the one of cards in decks. */
  findShown: (id: string) => Collection | undefined;
  /**
   * Creates a collection, empty unless cards are given, and returns its id. Gets a number behind
   * its name if that is taken.
   */
  create: (name: string, options: NewCollection) => string;
  /** Adds a collection from elsewhere, or replaces the one with the same id. */
  load: (collection: Collection) => void;
  remove: (id: string) => void;
  /** Removes cards from a deck and puts the owned ones somewhere else. */
  takeOut: (deckId: string, scanIds: number[], destination: Destination) => void;
  /** Moves cards from one collection on top of another. */
  move: (fromId: string, scanIds: number[], toId: string) => void;
  /** Puts all cards in a deck that it misses and that this collection or other deck has. */
  fillAllFrom: (deckId: string, from: Collection) => void;
  /** Puts a card in a deck for a copy without one. */
  fill: (deckId: string, scanId: number, source: FillSource) => void;
  /** Picks another art for copies in a deck that have a card. */
  exchange: (deckId: string, exchange: ArtExchange) => void;
  change: (id: string, change: CollectionChange) => void;
};

const CollectionsContext = createContext<Collections | null>(null);

function reducer(saved: Collection[], action: Action): Collection[] {
  // Loading restores decks and collections one by one, so the cards may only come with the next.
  // Otherwise, they are written down as shown: the first collection by name gives its cards first.
  const collections = action.type === 'loaded' ? saved : recordHeld(sortCollections(saved));
  switch (action.type) {
    case 'created': {
      const { cards, isDeck, takenFromId } = action.options;
      const created = createCollection(
        action.id,
        action.name,
        cards,
        isDeck,
        action.now,
        takenFromId,
      );
      return putCollection(collections, created);
    }
    case 'loaded':
      return putCollection(collections, action.collection);
    case 'takenOut':
      return takeOutOfDeck(collections, action.id, action.scanIds, action.destination);
    case 'moved':
      return moveCards(collections, action.id, action.scanIds, action.toId);
    case 'allFilled': {
      const { id, isDeck } = action.from;
      const source = { type: isDeck ? 'deck' : 'collection', id } as const;
      return fillAll(collections, action.id, source, action.now);
    }
    case 'filled':
      return fillCopy(collections, action.id, action.scanId, action.source, action.now);
    case 'artExchanged':
      return exchangeArt(collections, action.id, action.exchange, action.now);
    case 'deleted':
      return deleteCollection(collections, action.id);
    case 'changed': {
      const { id, change } = action;
      const isReading =
        change.type === 'corrected' ||
        change.type === 'starsCounted' ||
        change.type === 'artRecognized';
      if (isReading && isTopInDeck(collections, id)) return collections;
      const changed = collections.find((collection) => collection.id === id);
      const swapped =
        change.type === 'artSwapped' &&
        !changed?.isDeck &&
        changed?.scans.find((scan) => change.scanIds.includes(scan.id));
      const ready = swapped ? putHeldBelow(collections, swapped.card.number) : collections;
      return ready.map((collection) =>
        collection.id === id ? changeCollection(collection, change) : collection,
      );
    }
  }
}

/** Loads the saved collections and shares them between screens. */
export function CollectionsProvider({ children }: { children: ReactNode }) {
  const [saved] = useState(() => {
    try {
      return loadCollections();
    } catch (error) {
      console.warn('Could not read the saved collections', error);
      return null;
    }
  });
  if (!saved) {
    // Continuing would overwrite collections that may still be recoverable.
    return (
      <View style={styles.error}>
        <Notice message="Your saved collections could not be read. Restart the app to try again." />
      </View>
    );
  }
  return <LoadedCollections saved={saved}>{children}</LoadedCollections>;
}

function LoadedCollections({ saved, children }: { saved: Collection[]; children: ReactNode }) {
  const [collections, dispatch] = useReducer(reducer, saved);

  const lastSaved = useRef(saved);
  useEffect(() => {
    if (collections === lastSaved.current) return;
    lastSaved.current = collections;
    try {
      saveCollections(collections);
    } catch (error) {
      console.warn('Could not save the collections', error);
      showAlert('Could not save', 'Your last change is not saved. Is the storage full?');
    }
  }, [collections]);

  const sorted = useMemo(() => sortCollections(collections), [collections]);
  const arrangement = useMemo(() => arrangeCards(sorted), [sorted]);
  const value: Collections = {
    collections: sorted,
    arrangement,
    findShown: (id) =>
      id === IN_DECKS_ID
        ? (arrangement.inDecks ?? undefined)
        : arrangement.stacks.find((stack) => stack.id === id),
    create: (name, options) => {
      const now = Date.now();
      const id = now.toString(36);
      dispatch({ type: 'created', id, name, options, now });
      return id;
    },
    load: (collection) => dispatch({ type: 'loaded', collection }),
    remove: (id) => dispatch({ type: 'deleted', id }),
    takeOut: (id, scanIds, destination) => dispatch({ type: 'takenOut', id, scanIds, destination }),
    move: (id, scanIds, toId) => dispatch({ type: 'moved', id, scanIds, toId }),
    fillAllFrom: (id, from) => dispatch({ type: 'allFilled', id, from, now: Date.now() }),
    fill: (id, scanId, source) => dispatch({ type: 'filled', id, scanId, source, now: Date.now() }),
    exchange: (id, exchange) => dispatch({ type: 'artExchanged', id, exchange, now: Date.now() }),
    change: (id, change) => dispatch({ type: 'changed', id, change }),
  };
  return <CollectionsContext value={value}>{children}</CollectionsContext>;
}

export function useCollections(): Collections {
  const value = use(CollectionsContext);
  if (!value) throw new Error('useCollections must be used inside a CollectionsProvider');
  return value;
}

const styles = StyleSheet.create({
  error: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: '#10141c' },
});

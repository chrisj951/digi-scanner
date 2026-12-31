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
import { sortCollections } from './sortCollections.ts';

type NewCollection = { cards?: Card[]; isDeck?: boolean };

type Action =
  | { type: 'created'; id: string; name: string; options: NewCollection }
  | { type: 'loaded'; collection: Collection }
  | { type: 'deleted'; id: string }
  | { type: 'changed'; id: string; change: CollectionChange };

type Collections = {
  /** Sorted by name. */
  collections: Collection[];
  /** Creates a collection, empty unless cards are given, and returns its id. */
  create: (name: string, options: NewCollection) => string;
  /** Adds a collection from elsewhere, or replaces the one with the same id. */
  load: (collection: Collection) => void;
  remove: (id: string) => void;
  change: (id: string, change: CollectionChange) => void;
};

const CollectionsContext = createContext<Collections | null>(null);

function reducer(collections: Collection[], action: Action): Collection[] {
  switch (action.type) {
    case 'created': {
      const { cards, isDeck } = action.options;
      return [...collections, createCollection(action.id, action.name, cards, isDeck)];
    }
    case 'loaded':
      return putCollection(collections, action.collection);
    case 'deleted':
      return collections.filter(({ id }) => id !== action.id);
    case 'changed':
      return collections.map((collection) =>
        collection.id === action.id ? changeCollection(collection, action.change) : collection,
      );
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
  const value: Collections = {
    collections: sorted,
    create: (name, options) => {
      const id = Date.now().toString(36);
      dispatch({ type: 'created', id, name, options });
      return id;
    },
    load: (collection) => dispatch({ type: 'loaded', collection }),
    remove: (id) => dispatch({ type: 'deleted', id }),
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

import { useMemo, useState } from 'react';

import type { Collection } from './collection.ts';
import { useCollections } from './CollectionsProvider';

/**
 * The stack that cards are being added to: without those that were in decks before. Cards that are
 * added now stay, even if a deck waits for one, as they are put on the stack first.
 */
export function useStackInHand(collection: Collection): Collection {
  const { findShown } = useCollections();
  const [goneIds] = useState(() => {
    const shownIds = new Set(findShown(collection.id)!.scans.map(({ id }) => id));
    return new Set(collection.scans.map(({ id }) => id).filter((id) => !shownIds.has(id)));
  });
  return useMemo(
    () => ({ ...collection, scans: collection.scans.filter(({ id }) => !goneIds.has(id)) }),
    [collection, goneIds],
  );
}

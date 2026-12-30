import { useRef, useState } from 'react';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import type { Collection, CollectionChange } from './collection.ts';
import { applyDeckRules, type Refusal } from './deck.ts';

/**
 * Keeps changes to a deck within the rules. Other collections have none. Without a card list no
 * cards can be found to add, so there is nothing to check until it is loaded.
 */
export function useDeckRules(
  collection: Collection,
  catalog: CardCatalog | null,
  onChange: (change: CollectionChange) => void,
) {
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  /** Up to date at once, as a card and its stars can be reported before the next render. */
  const lastRefusal = useRef<Refusal | null>(null);

  /** Returns whether the change was made as asked. */
  function change(requested: CollectionChange): boolean {
    if (!collection.isDeck || !catalog) {
      onChange(requested);
      return true;
    }
    const result = applyDeckRules(collection, requested, lastRefusal.current, (cardNumber) =>
      catalog.findDetails(cardNumber),
    );
    lastRefusal.current = result.refusal;
    setRefusal(result.refusal);
    if (result.change) onChange(result.change);
    return !result.refusal;
  }

  return { change, refusal };
}

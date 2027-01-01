import { useState } from 'react';

import type { Collection } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { findSuppliers, type Supplier } from '../collections/ownership.ts';
import { ChoiceDialog } from './ChoiceDialog';
import { formatCards } from './formatCount.ts';

/**
 * Asks which collection or other deck to take all cards from that a deck misses. Render `picker`
 * for the question.
 */
export function useSupplierPicker(deck: Collection) {
  const { collections, fillAllFrom } = useCollections();
  const [suppliers, setSuppliers] = useState<Supplier[] | null>(null);

  const picker = suppliers && (
    <ChoiceDialog
      title="Get missing cards from where?"
      message={`This puts all cards in ${deck.name} that it misses and that are there.`}
      choices={suppliers.map(({ collection, count }) => ({
        key: collection.id,
        title: collection.name,
        detail: formatCards(count),
        note: collection.isDeck
          ? 'That deck still lists them, as being in another deck'
          : 'Takes them out of the collection',
        onPress: () => fillAllFrom(deck.id, collection),
      }))}
      onClose={() => setSuppliers(null)}
    />
  );
  return { pickSupplier: () => setSuppliers(findSuppliers(collections, deck)), picker };
}

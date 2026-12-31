import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useCollections } from '../collections/CollectionsProvider';
import { DECK_SIZE, MAX_DIGI_EGGS } from '../collections/deck.ts';
import { CollectionNameForm } from '../components/CollectionNameForm';
import { SwitchRow } from '../components/SwitchRow';
import { isWindowsApp } from '../platform/isWindowsApp.ts';

export function NewCollectionScreen() {
  const router = useRouter();
  const { collections, create } = useCollections();
  const [isDeck, setIsDeck] = useState(false);

  function start(name: string) {
    const id = create(name, { isDeck });
    // Adding cards leads back to the collection.
    router.replace(`/collection/${id}`);
    router.push(`/collection/${id}/${isWindowsApp ? 'add' : 'scan'}`);
  }

  return (
    <CollectionNameForm
      takenNames={collections.map(({ name }) => name)}
      submitLabel={isWindowsApp ? 'Add cards' : 'Start scanning'}
      onSubmit={start}
    >
      <SwitchRow
        label="Make it a deck"
        description={`${DECK_SIZE} cards and up to ${MAX_DIGI_EGGS} Digi-Eggs, following the limits for each card`}
        value={isDeck}
        onChange={setIsDeck}
      />
    </CollectionNameForm>
  );
}

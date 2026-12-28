import { useRouter } from 'expo-router';

import { useCollections } from '../collections/CollectionsProvider';
import { CollectionNameForm } from '../components/CollectionNameForm';

export function NewCollectionScreen() {
  const router = useRouter();
  const { collections, create } = useCollections();

  function startScanning(name: string) {
    const id = create(name);
    // Scanning leads back to the collection.
    router.replace(`/collection/${id}`);
    router.push(`/collection/${id}/scan`);
  }

  return (
    <CollectionNameForm
      takenNames={collections.map(({ name }) => name)}
      submitLabel="Start scanning"
      onSubmit={startScanning}
    />
  );
}

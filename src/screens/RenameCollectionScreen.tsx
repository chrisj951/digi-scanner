import { useLocalSearchParams, useRouter } from 'expo-router';

import { useCollections } from '../collections/CollectionsProvider';
import { CollectionNameForm } from '../components/CollectionNameForm';
import { MissingCollection } from '../components/MissingCollection';

export function RenameCollectionScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections, change } = useCollections();
  const collection = collections.find((other) => other.id === id);
  if (!collection) return <MissingCollection />;

  return (
    <CollectionNameForm
      initialName={collection.name}
      takenNames={collections.filter((other) => other !== collection).map(({ name }) => name)}
      isDeck={collection.isDeck}
      submitLabel="Save"
      onSubmit={(name) => {
        change(id, { type: 'renamed', name });
        router.back();
      }}
    />
  );
}

import { useRouter } from 'expo-router';

import type { Collection } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { useDrive } from '../drive/DriveProvider';
import { showAlert } from '../platform/showAlert.ts';
import type { MenuItem } from './FlyoutMenu';
import { formatCards } from './formatCount.ts';

/** Gives what can be done with a whole collection or deck, wherever that is offered. */
export function useCollectionActions() {
  const router = useRouter();
  const { change, remove } = useCollections();
  const drive = useDrive();

  function confirmDelete({ id, name, scans, isDeck }: Collection, beforeDelete?: () => void) {
    const kind = isDeck ? 'deck' : 'collection';
    const message =
      `This removes the ${kind} with ${formatCards(scans.length)}.` +
      (drive.hasOwnFile(id) ? ' Its copy on Google Drive goes to the trash there.' : '');
    showAlert(`Delete ${name}?`, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          beforeDelete?.();
          remove(id);
          drive.collectionDeleted(id);
        },
      },
    ]);
  }

  function menuItemsFor(collection: Collection, beforeDelete?: () => void): MenuItem[] {
    const { id, isDeck = false } = collection;
    return [
      ...(isDeck
        ? [
            { label: 'Statistics', onPress: () => router.push(`/collection/${id}/statistics`) },
            { label: 'Deck box color', onPress: () => router.push(`/collection/${id}/color`) },
          ]
        : []),
      { label: 'Export', onPress: () => router.push(`/collection/${id}/export`) },
      { label: 'Rename', onPress: () => router.push(`/collection/${id}/rename`) },
      // Needs no confirmation, as it can be converted back without losing anything.
      {
        label: isDeck ? 'Convert to collection' : 'Convert to deck',
        onPress: () => change(id, { type: 'converted', isDeck: !isDeck }),
      },
      {
        label: 'Delete',
        isDestructive: true,
        onPress: () => confirmDelete(collection, beforeDelete),
      },
    ];
  }

  return { menuItemsFor, confirmDelete };
}

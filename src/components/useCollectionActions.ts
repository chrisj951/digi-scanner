import { useRouter } from 'expo-router';

import { ownedCardOf, type Collection } from '../collections/collection.ts';
import { IN_DECKS_ID, type Destination } from '../collections/ownership.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { useDrive } from '../drive/DriveProvider';
import { showAlert } from '../platform/showAlert.ts';
import type { MenuItem } from './FlyoutMenu';
import { useDestinationPicker } from './useDestinationPicker';
import { formatCards } from './formatCount.ts';

/** Gives what can be done with a whole collection or deck, wherever that is offered. */
export function useCollectionActions() {
  const router = useRouter();
  const { collections, change, create, remove, takeOut } = useCollections();
  const { askDestination, picker } = useDestinationPicker();
  const drive = useDrive();

  function confirmDelete({ id, name, scans, isDeck }: Collection, beforeDelete?: () => void) {
    const scanIds = scans.map(({ id }) => id);
    const removeAll = (destination?: Destination) => {
      beforeDelete?.();
      if (destination) takeOut(id, scanIds, destination);
      remove(id);
      drive.collectionDeleted(id);
    };
    const title = `Delete ${name}?`;
    const isAsked =
      isDeck &&
      askDestination({
        deckId: id,
        scanIds,
        title,
        onPick: (destination) => {
          if (destination.type !== 'nowhere') return removeAll(destination);
          // Unlike the other choices, this one loses cards.
          const message = 'Its owned cards are deleted as well, also from their collections.';
          showAlert(title, message, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => removeAll(destination) },
          ]);
        },
      });
    if (isAsked) return;
    // Those that are in decks are not shown, but are deleted as well.
    const inDecks = collections.find((saved) => saved.id === id)!.scans.length - scans.length;
    const kind = isDeck ? 'deck' : 'collection';
    const message =
      `This removes the ${kind} with ${formatCards(scans.length)}.` +
      (inDecks > 0
        ? ` It also removes ${formatCards(inDecks)} from it that ${inDecks === 1 ? 'is' : 'are'} in decks, where you no longer own ${inDecks === 1 ? 'it' : 'them'}.`
        : '') +
      (drive.hasOwnFile(id) ? ' Its copy on Google Drive goes to the trash there.' : '');
    showAlert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => removeAll(),
      },
    ]);
  }

  /** The new deck only plans with the cards, as they still lie in the collection. */
  function copyToDeck({ id, name, scans }: Collection) {
    const cards = scans.map(({ card }) => card);
    router.push(`/collection/${create(`${name} deck`, { cards, isDeck: true, takenFromId: id })}`);
  }

  /** All cards of a collection are owned, so the deck must not count as having them too. */
  function copyToCollection({ id, name, scans }: Collection) {
    const copy = () => {
      const cards = scans.map(ownedCardOf);
      const toId = create(`${name} cards`, { cards });
      change(id, { type: 'cardsMovedOut', toId });
      router.push(`/collection/${toId}`);
    };
    const planned = scans.filter(({ plannedAt }) => plannedAt !== undefined).length;
    if (planned === 0) return copy();
    showAlert(
      `Copy ${name} to a collection?`,
      `All cards in a collection count as owned. ${formatCards(planned)} in this deck ` +
        `${planned === 1 ? 'was' : 'were'} not scanned, and would count as additional owned cards.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Copy', onPress: copy },
      ],
    );
  }

  function menuItemsFor(collection: Collection, beforeDelete?: () => void): MenuItem[] {
    const { id, isDeck = false } = collection;
    const exportItem = {
      label: 'Export',
      onPress: () => router.push(`/collection/${id}/export`),
    };
    // It only shows what is in the decks.
    if (id === IN_DECKS_ID) return [exportItem];
    return [
      ...(isDeck
        ? [
            { label: 'Statistics', onPress: () => router.push(`/collection/${id}/statistics`) },
            { label: 'Deck box color', onPress: () => router.push(`/collection/${id}/color`) },
          ]
        : []),
      exportItem,
      { label: 'Rename', onPress: () => router.push(`/collection/${id}/rename`) },
      isDeck
        ? { label: 'Copy to a new collection', onPress: () => copyToCollection(collection) }
        : { label: 'Make a deck from this', onPress: () => copyToDeck(collection) },
      {
        label: 'Delete',
        isDestructive: true,
        onPress: () => confirmDelete(collection, beforeDelete),
      },
    ];
  }

  /** `dialog` has to be rendered, as deleting a deck asks where its cards go. */
  return { menuItemsFor, confirmDelete, dialog: picker };
}

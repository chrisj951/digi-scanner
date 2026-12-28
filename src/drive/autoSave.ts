import type { Collection } from '../collections/collection.ts';
import { writeCollectionFile } from './collectionFile.ts';
import { isStoredIn, saveToDrive, type DriveFile } from './driveFiles.ts';

/** What this phone last saved to, or loaded from, a file on Drive. */
export type SavedVersion = { savedAt: number; content: string };

/** The last saved versions by collection id. */
export type SavedVersions = Record<string, SavedVersion>;

export function toSavedVersion(collection: Collection, { savedAt }: DriveFile): SavedVersion {
  return { savedAt, content: writeCollectionFile(collection) };
}

/** Whether a collection is known to be the same on this phone and on Drive. */
export function isMatched(collection: Collection, file: DriveFile, saved: SavedVersions): boolean {
  const version = saved[collection.id];
  return version?.savedAt === file.savedAt && version.content === writeCollectionFile(collection);
}

/** The collections that changed on this phone since they were last saved or loaded. */
export function findUnsaved(collections: Collection[], saved: SavedVersions): Collection[] {
  return collections.filter(
    (collection) => saved[collection.id]?.content !== writeCollectionFile(collection),
  );
}

/**
 * Saves the given collections, but never replaces a file that something else has changed.
 * Returns the ids of the collections that were left alone for that reason.
 */
export async function saveUnsaved(
  unsaved: Collection[],
  saved: SavedVersions,
  files: DriveFile[],
  onSaved: (collection: Collection, file: DriveFile) => void,
): Promise<string[]> {
  const conflicts: string[] = [];
  for (const collection of unsaved) {
    const file = files.find(({ collectionId }) => collectionId === collection.id) ?? null;
    if (!file || file.savedAt === saved[collection.id]?.savedAt) {
      onSaved(collection, await saveToDrive(collection, file));
    } else if (await isStoredIn(file, collection)) {
      // For example because the app was closed before it knew that saving had worked.
      onSaved(collection, file);
    } else {
      conflicts.push(collection.id);
    }
  }
  return conflicts;
}

import { File, Paths } from 'expo-file-system';

import type { Collection } from './collection.ts';

type StoredCollections = { version: 1; collections: Collection[] };

const mainFile = () => new File(Paths.document, 'collections.json');
/** Written completely before it replaces the main file, so one of them is always intact. */
const newFile = () => new File(Paths.document, 'collections.new.json');

/** Reads the saved collections. Fails if there are some but they can't be read. */
export function loadCollections(): Collection[] {
  const files = [mainFile(), newFile()].filter((file) => file.exists);
  let failure: unknown;
  for (const file of files) {
    try {
      const { collections }: StoredCollections = JSON.parse(file.textSync());
      if (!Array.isArray(collections)) throw new Error('Unexpected content');
      return collections;
    } catch (error) {
      failure = error;
    }
  }
  if (files.length > 0) throw failure;
  return [];
}

export function saveCollections(collections: Collection[]) {
  const stored: StoredCollections = { version: 1, collections };
  const file = newFile();
  file.writeSync(JSON.stringify(stored));
  file.moveSync(mainFile(), { overwrite: true });
}

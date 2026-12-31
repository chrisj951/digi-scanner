import type { Collection } from './collection.ts';

/** Sorts collections by name, where numbers count as a whole, so that Box 2 comes before Box 10. */
export function sortCollections(collections: Collection[]): Collection[] {
  return [...collections].sort((a, b) => compareNames(a.name, b.name));
}

function compareNames(a: string, b: string): number {
  const partsOfA = splitNumbers(a);
  const partsOfB = splitNumbers(b);
  for (let i = 0; i < Math.min(partsOfA.length, partsOfB.length); i++) {
    const isNumber = i % 2 === 1;
    const difference = isNumber
      ? Number(partsOfA[i]) - Number(partsOfB[i])
      : partsOfA[i].localeCompare(partsOfB[i]);
    if (difference !== 0) return difference;
  }
  return partsOfA.length - partsOfB.length;
}

/** Splits a name into text and numbers in turn, always starting with a text, which may be empty. */
const splitNumbers = (name: string) => name.trim().toLowerCase().split(/(\d+)/);

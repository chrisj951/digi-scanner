import type { Card } from '../cards/types.ts';

/** A card that is in only one of two stacks, with its place there, counted from the bottom. */
export type CardDifference = { side: 'left' | 'right'; position: number; card: Card };

const isSame = (a: Card, b: Card) =>
  a.number === b.number && a.name === b.name && a.stars === b.stars && a.art === b.art;

/**
 * Finds the fewest cards that explain how two stacks differ, from the bottom up. A card that
 * moved is listed for both.
 */
export function diffCards(left: Card[], right: Card[]): CardDifference[] {
  // Most of two versions of a stack is the same, which makes the slow part below small.
  let start = 0;
  while (start < left.length && start < right.length && isSame(left[start], right[start])) start++;
  let leftEnd = left.length;
  let rightEnd = right.length;
  while (leftEnd > start && rightEnd > start && isSame(left[leftEnd - 1], right[rightEnd - 1])) {
    leftEnd--;
    rightEnd--;
  }

  // The most cards that can be paired up in order, from each pair of places onwards.
  const width = rightEnd - start + 1;
  const paired = new Uint32Array((leftEnd - start + 1) * width);
  const at = (l: number, r: number) => (l - start) * width + (r - start);
  for (let l = leftEnd - 1; l >= start; l--) {
    for (let r = rightEnd - 1; r >= start; r--) {
      paired[at(l, r)] = isSame(left[l], right[r])
        ? paired[at(l + 1, r + 1)] + 1
        : Math.max(paired[at(l + 1, r)], paired[at(l, r + 1)]);
    }
  }

  const differences: CardDifference[] = [];
  let l = start;
  let r = start;
  while (l < leftEnd || r < rightEnd) {
    if (l < leftEnd && r < rightEnd && isSame(left[l], right[r])) {
      l++;
      r++;
    } else if (r === rightEnd || (l < leftEnd && paired[at(l + 1, r)] >= paired[at(l, r + 1)])) {
      differences.push({ side: 'left', position: l + 1, card: left[l++] });
    } else {
      differences.push({ side: 'right', position: r + 1, card: right[r++] });
    }
  }
  return differences;
}

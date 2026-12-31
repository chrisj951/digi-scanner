import { CARD_COLORS, type CardColor, type CardDetails } from '../cards/types.ts';
import type { Collection } from './collection.ts';
import { readStatistics } from './deckStatistics.ts';

/** How each color is shown on the app's dark background. */
export const BOX_COLORS = {
  gray: '#8a93a3',
  red: '#e5484d',
  blue: '#4a8cf0',
  yellow: '#f7d154',
  green: '#4cb563',
  black: '#000000',
  purple: '#9b6bdf',
  white: '#ffffff',
  orange: '#f5853f',
  pink: '#f59ac8',
  brown: '#94623c',
};

type BoxColor = keyof typeof BOX_COLORS;

/** The color of a deck box, or both for one with two, such as "red-blue". */
export type DeckColor = BoxColor | `${Lowercase<CardColor>}-${Lowercase<CardColor>}`;

const toBoxColor = (color: CardColor) => color.toLowerCase() as Lowercase<CardColor>;

/** Every color to pick from, with all pairs of card colors in the order of `CARD_COLORS`. */
export const DECK_COLORS: DeckColor[] = [
  ...(Object.keys(BOX_COLORS) as BoxColor[]),
  ...CARD_COLORS.flatMap((first, index) =>
    CARD_COLORS.slice(index + 1).map(
      (second) => `${toBoxColor(first)}-${toBoxColor(second)}` as const,
    ),
  ),
];

export const isDeckColor = (value: unknown): value is DeckColor =>
  DECK_COLORS.some((color) => color === value);

/** The one or two colors of a deck box. */
export const splitDeckColor = (color: DeckColor) => color.split('-') as BoxColor[];

/** For example "red" or "red and blue". */
export const nameDeckColor = (color: DeckColor) => splitDeckColor(color).join(' and ');

/**
 * The color that was picked for a deck, or else the one that most of its cards have. If several
 * are equally common, it is the first two of them. Gray if nothing is known about the cards.
 */
export function findDeckColor(
  { scans, deckColor }: Pick<Collection, 'scans' | 'deckColor'>,
  findDetails: (cardNumber: string) => CardDetails | undefined,
): DeckColor {
  if (deckColor) return deckColor;
  const { colors } = readStatistics({ scans }, findDetails);
  const most = Math.max(...colors.map(({ count }) => count));
  const [first, second] = colors
    .filter(({ count }) => count === most)
    .map(({ value }) => toBoxColor(value));
  if (!first) return 'gray';
  return second ? `${first}-${second}` : first;
}

import { setOf } from './cardNumber.ts';
import { findNativeKeywords } from './keywords.ts';
import { toTcgplayerName } from './tcgplayer.ts';
import type { Card, CardColor, CardDetails, CardType } from './types.ts';

export type Comparison = 'exactly' | 'at least' | 'at most';

/** One thing that a card can be or have. */
type Criterion =
  /** Part of the name, or of any effect on the card. */
  | { field: 'name' | 'text'; value: string }
  /** The whole trait, as there are both "Beast" and "Holy Beast", or part of one. */
  | { field: 'trait'; value: string; isPartial?: boolean }
  /** The whole keyword, which the card may also give to others or only refer to. */
  | { field: 'keyword'; value: string }
  /** A keyword that the card itself always has, with its number, such as "Security A. +1". */
  | { field: 'native'; value: string }
  | { field: 'color'; value: CardColor }
  | { field: 'type'; value: CardType }
  | { field: 'level'; value: number }
  /** The cost is the one to play the card, or to use it for options and dual cards. */
  | { field: 'cost' | 'dp'; value: number; comparison: Comparison }
  /** A whole set, such as "BT1". */
  | { field: 'set'; value: string };

/** What a card has to be or have, or must not when negated. */
export type Condition = Criterion & { isNegated?: boolean };

export type ConditionField = Condition['field'];

/**
 * Groups of conditions, none of them empty. A card has to meet all conditions of at least one
 * group, so conditions in a group are combined with AND, and the groups with OR.
 */
export type CardFilter = Condition[][];

export const FIELD_LABELS: Record<ConditionField, string> = {
  name: 'Name',
  color: 'Color',
  type: 'Card type',
  level: 'Level',
  trait: 'Trait',
  native: 'Native effect',
  keyword: 'Keyword',
  text: 'Text',
  cost: 'Play or use cost',
  dp: 'DP',
  set: 'Set number',
};

export function describeCondition(condition: Condition): string {
  const value =
    'comparison' in condition ? `${condition.comparison} ${condition.value}` : condition.value;
  const isPartial = condition.field === 'trait' && condition.isPartial;
  const label = `${FIELD_LABELS[condition.field]}${isPartial ? ' contains' : ''}`;
  return `${condition.isNegated ? 'NOT ' : ''}${label}: ${value}`;
}

/** Adds a condition to a group, or in a new group if there is none at that index. */
export function addCondition(filter: CardFilter, group: number, condition: Condition): CardFilter {
  if (group >= filter.length) return [...filter, [condition]];
  return filter.map((conditions, i) => (i === group ? [...conditions, condition] : conditions));
}

export function removeCondition(filter: CardFilter, group: number, index: number): CardFilter {
  return filter
    .map((conditions, i) => (i === group ? conditions.filter((_, j) => j !== index) : conditions))
    .filter((conditions) => conditions.length > 0);
}

/** An empty filter matches every card. */
export function matchesFilter(filter: CardFilter, card: Card, details?: CardDetails): boolean {
  return (
    filter.length === 0 ||
    filter.some((conditions) =>
      conditions.every((condition) => meetsCondition(condition, card, details)),
    )
  );
}

function meetsCondition(condition: Condition, card: Card, details?: CardDetails): boolean {
  const isMet = meetsCriterion(condition, card, details);
  // A card with missing details matches neither the condition nor its negation.
  return isMet !== undefined && isMet !== Boolean(condition.isNegated);
}

/** Returns undefined if that takes details that are missing. */
function meetsCriterion(
  condition: Criterion,
  card: Card,
  details?: CardDetails,
): boolean | undefined {
  if (condition.field === 'name') {
    return [card.name, toTcgplayerName(card)].some((name) => contains(name, condition.value));
  }
  if (condition.field === 'set') return setOf(card.number) === condition.value;
  if (!details) return undefined;
  switch (condition.field) {
    case 'color':
      return details.colors.includes(condition.value);
    case 'type':
      return (
        details.type === condition.value ||
        // Dual cards are both.
        (details.type === 'Dual' && ['Digimon', 'Option'].includes(condition.value))
      );
    case 'trait':
      return condition.isPartial
        ? details.traits.some((trait) => contains(trait, condition.value))
        : details.traits.includes(condition.value);
    case 'keyword':
      return details.keywords.includes(condition.value);
    case 'native':
      return findNativeKeywords(details).includes(condition.value);
    case 'text':
      return createTextMatcher(condition.value)(details);
    case 'level':
      return details.level === condition.value;
    case 'cost':
      return compare(details.playCost, condition);
    case 'dp':
      return compare(details.dp, condition);
  }
}

/** Cards without the number never match. */
function compare(
  actual: number | undefined,
  { comparison, value }: { comparison: Comparison; value: number },
): boolean {
  if (actual === undefined) return false;
  if (comparison === 'at least') return actual >= value;
  if (comparison === 'at most') return actual <= value;
  return actual === value;
}

/** Tells whether any effect on a card, or a special way to digivolve into it, contains the text. */
export function createTextMatcher(text: string): (details: CardDetails) => boolean {
  const part = simplify(text);
  return (details) => simplifiedTexts(details).some((text) => text.includes(part));
}

/** Kept, as simplifying the texts of thousands of cards on each key press would be slow. */
const textsByDetails = new WeakMap<CardDetails, string[]>();

function simplifiedTexts(details: CardDetails): string[] {
  let texts = textsByDetails.get(details);
  if (!texts) {
    texts = [
      ...Object.values(details.effects),
      ...(details.alternateDigivolutions ?? []).map(({ text }) => text),
    ].map(simplify);
    textsByDetails.set(details, texts);
  }
  return texts;
}

function contains(text: string, part: string): boolean {
  return simplify(text).includes(simplify(part));
}

/** Ignores case and extra spaces, and that cards use wide angle brackets that keyboards lack. */
function simplify(text: string): string {
  return text.toLowerCase().replace(/＜/g, '<').replace(/＞/g, '>').replace(/\s+/g, ' ').trim();
}

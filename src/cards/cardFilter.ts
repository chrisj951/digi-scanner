import type { Card, CardColor, CardDetails, CardType } from './types.ts';

export type DpComparison = 'exactly' | 'at least' | 'at most';

/** One thing that a card can be or have. */
type Criterion =
  /** Part of the name, or of any effect on the card. */
  | { field: 'name' | 'text'; value: string }
  /** The whole trait, as there are both "Beast" and "Holy Beast", or part of one. */
  | { field: 'trait'; value: string; isPartial?: boolean }
  /** The whole keyword. */
  | { field: 'keyword'; value: string }
  | { field: 'color'; value: CardColor }
  | { field: 'type'; value: CardType }
  | { field: 'dp'; value: number; comparison: DpComparison }
  /** A set such as "BT1", or a card number or the start of one. */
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
  trait: 'Trait',
  keyword: 'Keyword',
  text: 'Text',
  dp: 'DP',
  set: 'Set number',
};

export function describeCondition(condition: Condition): string {
  const value =
    condition.field === 'dp' ? `${condition.comparison} ${condition.value}` : condition.value;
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
  if (condition.field === 'name') return contains(card.name, condition.value);
  if (condition.field === 'set') return isInSet(card.number, condition.value);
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
    case 'text':
      return [
        ...Object.values(details.effects),
        ...(details.alternateDigivolutions ?? []).map(({ text }) => text),
      ].some((text) => contains(text, condition.value));
    case 'dp':
      return details.dp !== undefined && compareDp(details.dp, condition);
  }
}

function compareDp(dp: number, { comparison, value }: Extract<Criterion, { field: 'dp' }>) {
  if (comparison === 'at least') return dp >= value;
  if (comparison === 'at most') return dp <= value;
  return dp === value;
}

function contains(text: string, part: string): boolean {
  return simplify(text).includes(simplify(part));
}

/** Ignores case and extra spaces, and that cards use wide angle brackets that keyboards lack. */
function simplify(text: string): string {
  return text.toLowerCase().replace(/＜/g, '<').replace(/＞/g, '>').replace(/\s+/g, ' ').trim();
}

/** "BT1" is a whole set and must not find BT10, while "BT" stands for all of them. */
function isInSet(cardNumber: string, value: string): boolean {
  const wanted = value.trim().toUpperCase();
  const set = cardNumber.split('-')[0];
  // Some write sets as "BT-01", which can also be the start of a number, such as "P-01".
  if (wanted.includes('-') && cardNumber.startsWith(wanted)) return true;
  const code = wanted.replace(/[^A-Z0-9]/g, '');
  const withoutZeros = (text: string) => text.replace(/^([A-Z]+)0+(?=\d)/, '$1');
  return (
    withoutZeros(code) === withoutZeros(set) ||
    code === set.replace(/\d+$/, '') ||
    code === cardNumber.replace('-', '')
  );
}

import { STATS_SOURCES, TEXT_SOURCES } from './sourceOrder.ts';
import type { CardDetails, CardSource, ListedCard } from './types.ts';

type CardsByNumber = Map<string, ListedCard>;
type Stats = Omit<CardDetails, 'effects' | 'keywords' | 'alternateDigivolutions'>;

/** The card list of the app: all cards of all sources, combined as `sourceOrder.ts` says. */
export const cardSource: CardSource = {
  async fetchCards(saved = []): Promise<ListedCard[]> {
    const lists = new Map(
      await Promise.all(
        TEXT_SOURCES.map(
          async (source, index) =>
            [source, await fetchList(source, index === 0 ? null : saved)] as const,
        ),
      ),
    );
    const statsLists = STATS_SOURCES.map((source) => lists.get(source)!);

    const merged: CardsByNumber = new Map();
    for (const cards of lists.values()) {
      for (const card of cards.values()) {
        if (!merged.has(card.number)) merged.set(card.number, withStats(card, statsLists));
      }
    }
    return [...merged.values()];
  },
};

/** Without a fallback, the source is required. */
async function fetchList(
  source: CardSource,
  fallback: ListedCard[] | null,
): Promise<CardsByNumber> {
  try {
    return byNumber(await source.fetchCards());
  } catch (error) {
    if (!fallback) throw error;
    console.warn('Could not load one of the card lists', error);
    return byNumber(fallback);
  }
}

function byNumber(cards: ListedCard[]): CardsByNumber {
  return new Map(cards.map((card) => [card.number, card]));
}

/** Takes each value from the first list that has it. */
function withStats(card: ListedCard, lists: CardsByNumber[]): ListedCard {
  const { details } = card;
  if (!details) return card;
  const all = lists.flatMap((cards) => cards.get(card.number)?.details ?? []);
  const first = <Key extends keyof Stats>(key: Key) =>
    all.find((stats) => stats[key] !== undefined)?.[key];
  const stats: Stats = {
    type: all[0].type,
    colors: all[0].colors,
    level: first('level'),
    dp: first('dp'),
    playCost: first('playCost'),
    digivolveCost: first('digivolveCost'),
    linkDp: first('linkDp'),
    attribute: first('attribute'),
    traits: all.find(({ traits }) => traits.length > 0)?.traits ?? [],
    rarity: first('rarity'),
  };
  return { ...card, details: { ...details, ...stats } };
}

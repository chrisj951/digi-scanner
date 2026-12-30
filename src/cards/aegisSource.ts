import { AEGIS_FILES_URL } from './aegisPhotos.ts';
import { DIGIVOLUTION, toAlternateDigivolution } from './digimonCardIoDetails.ts';
import { findKeywords } from './keywords.ts';
import type { CardColor, CardDetails, CardSource, CardType, ListedCard } from './types.ts';

const CARDS_URL = `${AEGIS_FILES_URL}/packages/shared/src/cards/data/cards.json`;

/** Aegis has cards of these sets that are only in the digital game Digimon Alysion. */
const DIGITAL_SET = /^(?:BD|ED|SD)\d/;
const REQUIREMENT = /^[[＜](?:Assembly|DigiXros)\b/;

/** The parts of a card that this app uses. */
type AegisCard = {
  cardId: string;
  nameEn: string;
  colors: CardColor[];
  kinds: ('Digimon' | 'DigiEgg' | 'Tamer' | 'Option')[];
  level?: number;
  /** -1 for Digi-Eggs, which have none. */
  playCost: number;
  /** 0 for cards that have none. */
  dp: number;
  evoCosts: { memoryCost: number }[];
  attributes?: string[];
  types?: string[];
  rarity: string;
  effectText?: string;
  inheritedEffectText?: string;
  securityEffectText?: string;
  optionEffect?: string;
  linkEffect?: string;
  linkRequirement?: string;
  linkDp?: number;
  overflowMemory?: number;
};

/**
 * The card list of the Aegis simulator. It has newly revealed cards sooner than digimoncard.io, but
 * the effects of older cards in outdated wording and without line breaks. It is in the same GitHub
 * repository as the images in `aegisPhotos.ts`.
 */
export const aegisSource: CardSource = {
  async fetchCards(): Promise<ListedCard[]> {
    const response = await fetch(CARDS_URL);
    if (!response.ok) throw new Error(`Aegis card list request failed (${response.status})`);
    const cards: AegisCard[] = await response.json();
    return cards
      .filter(({ cardId }) => !DIGITAL_SET.test(cardId))
      .map((card) => ({ number: card.cardId, name: card.nameEn, details: toDetails(card) }));
  },
};

function toDetails(card: AegisCard): CardDetails {
  const lines = readLines(card.effectText);
  const digivolutions = lines.filter((line) => DIGIVOLUTION.test(line));
  const requirements = lines.filter((line) => REQUIREMENT.test(line));
  const own = lines.filter((line) => !digivolutions.includes(line) && !requirements.includes(line));
  const isSecurity = (line: string) => line.startsWith('[Security]');

  const linesByKind: [keyof CardDetails['effects'], string[]][] = [
    ['main', own.filter((line) => !isSecurity(line))],
    ['inherited', readLines(card.inheritedEffectText)],
    ['security', [...own.filter(isSecurity), ...readLines(card.securityEffectText)]],
    ['option', readLines(card.optionEffect)],
    ['link', readLines(card.linkEffect)],
    ['overflow', card.overflowMemory ? [`＜-${card.overflowMemory}＞`] : []],
    ['requirements', [...requirements, ...readLines(card.linkRequirement)]],
  ];
  const effects = linesByKind.filter(([, texts]) => texts.length > 0);
  return {
    type: toType(card.kinds),
    colors: card.colors,
    level: card.level,
    dp: card.dp || undefined,
    playCost: card.playCost < 0 ? undefined : card.playCost,
    digivolveCost: card.evoCosts[0]?.memoryCost,
    alternateDigivolutions:
      digivolutions.length > 0 ? digivolutions.map(toAlternateDigivolution) : undefined,
    linkDp: card.linkDp,
    attribute: card.attributes?.find(isLabel),
    traits: card.types?.filter(isLabel) ?? [],
    rarity: card.rarity,
    effects: Object.fromEntries(effects.map(([kind, texts]) => [kind, texts.join('\n')])),
    keywords: findKeywords(
      effects.filter(([kind]) => kind !== 'requirements').flatMap(([, texts]) => texts),
    ),
  };
}

/** Some cards have "-" or a stray number instead. */
function isLabel(label: string): boolean {
  return !/^(?:-|\d+)$/.test(label);
}

function toType(kinds: AegisCard['kinds']): CardType {
  if (kinds.length > 1) return 'Dual';
  return kinds[0] === 'DigiEgg' ? 'Digi-Egg' : kinds[0];
}

function readLines(text = ''): string[] {
  return text
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

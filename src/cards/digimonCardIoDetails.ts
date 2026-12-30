import { findKeywords } from './keywords.ts';
import type {
  AlternateDigivolution,
  CardColor,
  CardDetails,
  CardType,
  EffectKind,
} from './types.ts';

type Optional<T> = T | null | undefined;

/** The parts of a card from the digimoncard.io API that describe what is printed on it. */
export type ApiCardDetails = {
  type: CardType;
  color?: Optional<CardColor>;
  color2?: Optional<CardColor>;
  level?: Optional<number>;
  dp?: Optional<number>;
  play_cost?: Optional<number>;
  evolution_cost?: Optional<number>;
  link_dp?: Optional<number>;
  attribute?: Optional<string>;
  digi_type?: Optional<string>;
  digi_type2?: Optional<string>;
  digi_type3?: Optional<string>;
  digi_type4?: Optional<string>;
  digi_type5?: Optional<string>;
  rarity?: Optional<string>;
  main_effect?: Optional<string>;
  source_effect?: Optional<string>;
  xros_req?: Optional<string>;
  alt_effect?: Optional<string>;
  link_requirements?: Optional<string>;
};

export function toCardDetails(card: ApiCardDetails): CardDetails {
  const effects = toEffects(card);
  const { requirements, ...ownEffects } = effects;
  const traits = [
    card.digi_type,
    card.digi_type2,
    card.digi_type3,
    card.digi_type4,
    card.digi_type5,
  ];
  const rarity = card.rarity?.toUpperCase();
  return {
    type: card.type,
    colors: unique([card.color, card.color2]),
    level: card.level ?? undefined,
    dp: card.dp ?? undefined,
    playCost: card.play_cost ?? undefined,
    digivolveCost: card.evolution_cost ?? undefined,
    alternateDigivolutions: toAlternateDigivolutions(card),
    linkDp: card.link_dp ?? undefined,
    attribute: cleanLabel(card.attribute) || undefined,
    // Some cards have a stray number as a trait.
    traits: unique(traits.map(cleanLabel)).filter((trait) => !/^\d+$/.test(trait)),
    rarity: rarity === 'UNKNOWN' ? undefined : rarity,
    effects,
    keywords: findKeywords(Object.values(ownEffects)),
  };
}

/** Headings that the API leaves in front of some texts, and what they say about them. */
const HEADINGS: [RegExp, EffectKind][] = [
  [/^Inherited Effect\s+/, 'inherited'],
  [/^Security Effect\s+/, 'security'],
  [/^(?:Link|DigiXros|Assembly) Requirements\s+/, 'requirements'],
  [/^Ace Overflow\s+/, 'overflow'],
];

function toEffects(card: ApiCardDetails): CardDetails['effects'] {
  const main = readText(card.main_effect, 'main');
  let source = readText(card.source_effect, sourceKind(card));
  // The API then repeats the inherited effect, often with words missing.
  if (main.kind === 'inherited' && source.kind === 'inherited') source = { ...source, lines: [] };
  const requirements = readRequirements(card).map(({ kind, lines }) => ({
    kind,
    lines: splitRequirements(lines).others,
  }));

  const linesByKind = new Map<EffectKind, Set<string>>();
  for (const { kind, lines } of [main, source, ...requirements]) {
    for (const line of lines) {
      // Security effects are often listed among the main ones.
      const lineKind = line.startsWith('[Security]') ? 'security' : kind;
      // A set, as the API lists most requirements twice.
      linesByKind.set(lineKind, (linesByKind.get(lineKind) ?? new Set()).add(line));
    }
  }
  return Object.fromEntries([...linesByKind].map(([kind, lines]) => [kind, [...lines].join('\n')]));
}

/** The API lists most of these twice, but some only in one of its fields. */
function readRequirements(card: ApiCardDetails) {
  return [card.xros_req, card.alt_effect, card.link_requirements].map((text) =>
    readText(text, 'requirements'),
  );
}

export const DIGIVOLUTION = /^\[(?:(?:DNA |Burst )?Digivolve|App Fusion)\]/;

/** Separates the ways to digivolve, with the lines that explain them, from other requirements. */
function splitRequirements(lines: string[]) {
  const digivolutions: string[][] = [];
  const others: string[] = [];
  let current = others;
  for (const line of lines) {
    if (DIGIVOLUTION.test(line)) digivolutions.push((current = []));
    else if (line.startsWith('[')) current = others;
    current.push(line);
  }
  return { digivolutions, others };
}

function toAlternateDigivolutions(card: ApiCardDetails): AlternateDigivolution[] | undefined {
  const texts = readRequirements(card).flatMap(({ lines }) =>
    splitRequirements(lines).digivolutions.map((digivolution) => digivolution.join('\n')),
  );
  if (texts.length === 0) return undefined;
  return unique(texts).map(toAlternateDigivolution);
}

export function toAlternateDigivolution(text: string): AlternateDigivolution {
  // One card has a "Cost 1 for each of your security cards".
  const cost = /\bcost (\d+)(?! for each)/i.exec(text)?.[1];
  return cost === undefined ? { text } : { cost: Number(cost), text };
}

/** What the API's "source effect" is if it has no heading. */
function sourceKind(card: ApiCardDetails): EffectKind {
  if (card.type === 'Dual') return 'option';
  return card.link_dp || card.link_requirements ? 'link' : 'inherited';
}

function readText(text: Optional<string>, defaultKind: EffectKind) {
  // Some texts consist of a leftover of the API's own markup.
  const content = (text ?? '').replace(/\|applinkdp =/g, '').trim();
  const [heading, kind] = HEADINGS.find(([pattern]) => pattern.test(content)) ?? ['', defaultKind];
  const lines = content
    .replace(heading, '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return { kind, lines };
}

/** Removes markup that the API leaves behind some words. */
function cleanLabel(label: Optional<string>): string {
  return (label ?? '').replace(/\}+$/, '').trim();
}

function unique<T extends string>(values: Optional<T>[]): T[] {
  return [...new Set(values.filter((value): value is T => Boolean(value)))];
}

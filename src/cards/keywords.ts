import type { CardDetails } from './types.ts';

/** Keywords are printed in angle brackets. The parentheses around them are explanations. */
const TOKENS = /[<＜]([^>＞]+)[>＞]|[()]/g;

/** The name, up to a value such as "2", "+1 (Deck)" or "([Puppet] trait)". */
const KEYWORD_NAME = /^[A-Za-z][A-Za-z.-]*(?: (?!up to\b)[A-Za-z][A-Za-z.-]*)*/;

/** Finds the keywords in effect texts, skipping those that only occur in explanations. */
export function findKeywords(texts: string[]): string[] {
  const keywords = new Set<string>();
  // Line by line, so that a missing parenthesis can't hide the keywords of other effects.
  for (const line of texts.flatMap((text) => text.split('\n'))) {
    for (const content of readLine(line).keywords) {
      const name = KEYWORD_NAME.exec(content)?.[0];
      if (name) keywords.add(name === 'Security A.' ? withSign(name, content) : name);
    }
  }
  return [...keywords];
}

/** Where Blast Digivolve works. Some cards have it in braces. */
const HAND_COUNTER = /^[[{]Hand[\]}] \[Counter\]/;

/** Kept, as filtering reads those of thousands of cards on each key press. */
const nativeByDetails = new WeakMap<CardDetails, string[]>();

/**
 * Finds the keywords that a card itself always has, such as "Blocker" or "Security A. +1". Those
 * stand alone on a line, while any that are given, conditional or activated are part of a sentence
 * or follow a timing such as "[Main]". Inherited, link and security effects don't count.
 */
export function findNativeKeywords(details: CardDetails): string[] {
  let native = nativeByDetails.get(details);
  if (!native) {
    native = readNativeKeywords(details);
    nativeByDetails.set(details, native);
  }
  return native;
}

function readNativeKeywords({ effects }: CardDetails): string[] {
  const lines = [effects.main, effects.option].flatMap((text) => text?.split('\n') ?? []);
  const native = lines
    .map((line) => readLine(line.replace(HAND_COUNTER, '')))
    .filter(({ rest }) => /^[\s.,]*$/.test(rest))
    // Without details such as "([Puppet] trait)", which are long and part of the effect text.
    .flatMap(({ keywords }) => keywords.map((content) => content.replace(/\(.*/, '').trim()));
  return [...new Set(native)];
}

/** Separates the keywords in a line from its other text, without the explanations of either. */
function readLine(line: string): { keywords: string[]; rest: string } {
  const keywords: string[] = [];
  let rest = '';
  let depth = 0;
  let end = 0;
  for (const { 0: token, 1: content, index } of line.matchAll(TOKENS)) {
    if (depth === 0) rest += line.slice(end, index);
    end = index + token.length;
    if (token === '(') depth += 1;
    else if (token === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0) keywords.push(content);
  }
  if (depth === 0) rest += line.slice(end);
  return { keywords, rest };
}

/** More and fewer security checks are opposites, so they are kept apart. */
function withSign(name: string, content: string): string {
  const sign = /[+-]/.exec(content)?.[0];
  return sign ? `${name} ${sign}` : name;
}

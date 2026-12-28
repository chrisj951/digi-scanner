/** Keywords are printed in angle brackets. The parentheses around them are explanations. */
const TOKENS = /[<＜]([^>＞]+)[>＞]|[()]/g;

/** The name, up to a value such as "2", "+1 (Deck)" or "([Puppet] trait)". */
const KEYWORD_NAME = /^[A-Za-z][A-Za-z.-]*(?: (?!up to\b)[A-Za-z][A-Za-z.-]*)*/;

/** Finds the keywords in effect texts, skipping those that only occur in explanations. */
export function findKeywords(texts: string[]): string[] {
  const keywords = new Set<string>();
  // Line by line, so that a missing parenthesis can't hide the keywords of other effects.
  for (const line of texts.flatMap((text) => text.split('\n'))) {
    let depth = 0;
    for (const [token, content] of line.matchAll(TOKENS)) {
      if (token === '(') depth += 1;
      else if (token === ')') depth = Math.max(0, depth - 1);
      else if (depth === 0) {
        const name = KEYWORD_NAME.exec(content)?.[0];
        if (name) keywords.add(name === 'Security A.' ? withSign(name, content) : name);
      }
    }
  }
  return [...keywords];
}

/** More and fewer security checks are opposites, so they are kept apart. */
function withSign(name: string, content: string): string {
  const sign = /[+-]/.exec(content)?.[0];
  return sign ? `${name} ${sign}` : name;
}

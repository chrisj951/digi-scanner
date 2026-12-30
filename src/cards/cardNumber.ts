/** Characters that text recognition commonly confuses, mapped to one stand-in. */
const LOOKALIKES: Record<string, string> = {
  O: '0',
  Q: '0',
  D: '0',
  C: '0',
  I: '1',
  L: '1',
  '|': '1',
  Z: '2',
  S: '5',
  G: '6',
  B: '8',
};

/**
 * Set code, dash, then a lookahead for the 2-3 character number. The lookahead
 * leaves the number unconsumed so it can also start another match.
 */
const CARD_NUMBER_PATTERN = /([A-Z0-9|]{1,5}) ?[-\u2010-\u2015\u2212~_] ?(?=([A-Z0-9|]{2,3}))/g;

/** Reduces a card number to a form where look-alike characters are equal. */
export function toLookupKey(cardNumber: string): string {
  return cardNumber
    .toUpperCase()
    .replace(/[^A-Z0-9|]/g, '')
    .replace(/[OQDCIL|ZSGB]/g, (character) => LOOKALIKES[character]);
}

/** Finds everything in the text that might be a card number, as lookup keys. */
export function extractLookupKeys(text: string): string[] {
  const keys = new Set<string>();
  for (const [, setCode, digits] of text.toUpperCase().matchAll(CARD_NUMBER_PATTERN)) {
    if (!/[A-Z]/.test(setCode)) continue;
    keys.add(toLookupKey(setCode + digits));
    // Starter decks use two digits, so a third character may be a stray neighbor.
    if (digits.length === 3) keys.add(toLookupKey(setCode + digits.slice(0, 2)));
  }
  return [...keys];
}

/** The set that a card is from, such as "BT1" for "BT1-010". */
export function setOf(cardNumber: string): string {
  return cardNumber.split('-')[0];
}

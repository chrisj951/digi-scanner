/** The name of a set in addresses on TCGplayer, such as "hackers-slumber" for "Hackers' Slumber". */
export function toSetPage(setName: string): string {
  return setName
    .toLowerCase()
    .replace(/['.]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** The pages of all sets that a card is sold in, each once and in a fixed order. */
export function listSetPages(products: { setName: string }[]): string[] {
  return [...new Set(products.map(({ setName }) => toSetPage(setName)))].sort();
}

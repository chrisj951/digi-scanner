import type { Product } from './matchByName.ts';

/**
 * What TCGplayer calls each art of a card, such as "Omnimon ACE (Textured)", by the number of the
 * art. `known` has the art of each product by its ID, and text for those where it is unclear.
 */
export function nameArts(
  number: string,
  products: Pick<Product, 'id' | 'name' | 'setCode'>[],
  known: Record<string, number | string>,
): Record<string, string> {
  const byArt = new Map<number, (typeof products)[number]>();
  // A few arts were sold several times. The oldest one names them, so that the name stays the same.
  for (const product of [...products].sort((a, b) => a.id - b.id)) {
    const art = known[product.id];
    if (typeof art === 'number' && !byArt.has(art)) byArt.set(art, product);
  }
  // Some names have the card number, which is on screen anyway.
  const shorten = (name: string) => name.replace(` - ${number}`, '');
  const names = [...byArt.values()].map(({ name }) => shorten(name));
  return Object.fromEntries(
    [...byArt].map(([art, { name, setCode }]) => {
      const short = shorten(name);
      // Different sets can each have an "Alternate Art".
      const isShared = names.filter((other) => other === short).length > 1;
      return [art, isShared ? `${short}, ${setCode}` : short];
    }),
  );
}

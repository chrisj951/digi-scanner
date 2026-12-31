import { isLimitedSet, type Product } from './matchByName.ts';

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
  const named = [...byArt].map(([art, { name, setCode }]) => {
    // Some names have the card number, which is on screen anyway.
    const short = name.replace(` - ${number}`, '');
    // The normal art can be sold there again, and their own cards have a normal art there.
    const isLimitedArt = art !== 0 && isLimitedSet(setCode) && !number.startsWith('LM-');
    return { art, setCode, name: isLimitedArt ? addLimitedSet(short, setCode) : short };
  });
  return Object.fromEntries(
    named.map(({ art, setCode, name }) => {
      // Different sets can each have an "Alternate Art".
      const isShared = named.filter((other) => other.name === name).length > 1;
      return [art, isShared ? `${name}, ${setCode}` : name];
    }),
  );
}

/** Says which limited set an art is from, such as "Jesmon (LM-09)", as its name doesn't. */
function addLimitedSet(name: string, setCode: string): string {
  const version = /\((Alternate Art|Limited Foil)\)/;
  if (version.test(name)) return name.replace(version, `(${setCode})`);
  // Others already say where they are from, such as "Galemon (Event Pack 8)".
  return name.replace('(X Antibody)', '').includes('(') ? name : `${name} (${setCode})`;
}

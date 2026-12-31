import type { Match, Product } from './matchByName.ts';

/**
 * All products of a card on TCGplayer by their number, with their art. "?" means that it is not
 * known, and null that the rules in `matchByName.ts` left the product out.
 */
export type CardProducts = Record<string, number | '?' | null>;
export type ProductList = Record<string, CardProducts>;

/** `known` has the art of each product by its ID, and text for those where it is unclear. */
export function listProducts(
  products: Pick<Product, 'id'>[],
  known: Record<string, number | string>,
  matches: Map<number, Match>,
): CardProducts {
  return Object.fromEntries(
    products.map(({ id }) => {
      const art = known[id];
      if (typeof art === 'number') return [id, art];
      // Those whose image was not compared yet are not in `known`.
      return [id, art === undefined && matches.get(id) === 'leftOut' ? null : '?'];
    }),
  );
}

export function isProductList(value: unknown): value is ProductList {
  const cards = Object.values(value ?? {});
  return (
    cards.length > 0 &&
    cards.every(
      (products) =>
        products !== null &&
        typeof products === 'object' &&
        Object.values(products).every(
          (art) => art === null || art === '?' || typeof art === 'number',
        ),
    )
  );
}

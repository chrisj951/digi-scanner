import { matchByName, type Match, type Product } from './matchByName';

/** Real products from December 2026, some with other prices. */
const product = (
  name: string,
  price: number | null,
  setCode = 'BT-17',
  other: Partial<Product> = {},
): Product => ({ id: 0, name, price, setCode, setName: 'Set', hasImage: true, ...other });

function match(number: string, arts: number[], products: Product[]): Match[] {
  const numbered = products.map((entry, id) => ({ ...entry, id }));
  return [...matchByName(number, numbered, arts).values()];
}

test('knows the regular card and its Alternate Art, and compares the others', () => {
  const products = [
    product('Omnimon ACE', 1.1),
    product('Omnimon ACE (Alternate Art)', 15.82),
    product('Omnimon ACE (Textured)', 599.96),
    product('Omnimon ACE (Omnimon Binder Set)', 0.9),
    product('Omnimon ACE (Championship)', null),
  ];
  expect(match('BT17-078', [0, 1, 2, 3, 4], products)).toEqual([
    0,
    1,
    'compare',
    'leftOut',
    'compare',
  ]);
});

test('knows both of two products with two arts', () => {
  const products = [
    product('SkullSatamon', 0.1, 'EX-10'),
    product('SkullSatamon (Limited Foil)', 3.75, 'EX-10'),
  ];
  expect(match('EX10-049', [0, 1], products)).toEqual([0, 1]);
});

test('compares products that all have a plain name', () => {
  const products = [product('Tenkomon', 0.15, 'BD02'), product('Tenkomon', 10, 'WTP3')];
  expect(match('ST26-03', [0, 1], products)).toEqual(['leftOut', 'compare']);
});

test('does not take "(X Antibody)" for a version', () => {
  const products = [
    product('Greymon (X Antibody)', 5),
    product('Greymon (X Antibody) (Textured)', 9),
  ];
  expect(match('BT17-001', [0, 1, 2], products)).toEqual([0, 'compare']);
});

describe('compares an Alternate Art', () => {
  test('from a later set', () => {
    const products = [
      product('Gallantmon: Crimson Mode ACE', 1.14),
      product('Gallantmon: Crimson Mode ACE (Alternate Art)', 27.06),
      product('Gallantmon: Crimson Mode ACE (Alternate Art)', 5.12, 'AD-01'),
    ];
    expect(match('BT17-018', [0, 1, 2, 3, 4], products)).toEqual([0, 1, 'compare']);
  });

  test('if its set has two', () => {
    const alternate = product('Agumon (Alternate Art)', 5);
    expect(match('BT17-007', [0, 1, 2], [alternate, alternate])).toEqual(['compare', 'compare']);
  });

  test('if its set has a Limited Foil too', () => {
    const products = [
      product('DarkKnightmon', 0.2, 'EX-10'),
      product('DarkKnightmon (Limited Foil)', 1.66, 'EX-10'),
      product('DarkKnightmon (Alternate Art)', 8.33, 'EX-10'),
    ];
    expect(match('EX10-031', [0, 1, 2], products)).toEqual([0, 'compare', 'compare']);
  });

  test('if another art comes before the one with a star', () => {
    const products = [product('Knight', 1), product('Knight (Alternate Art)', 5)];
    expect(match('BT17-095', [0, 1, 2], products)).toEqual([0, 'compare']);
  });

  test('if the official card list has a gap there', () => {
    const products = [product('Card', 1), product('Card (Alternate Art)', 5)];
    expect(match('BT17-001', [0, 2, 3], products)).toEqual([0, 'compare']);
  });
});

test('compares promos, where the plain one can be a reprint', () => {
  const products = [
    product('Dracomon', 1.5, 'LM-07'),
    product('Dracomon - P-092 (3rd Anniversary Update Pack)', 0.68, 'D-PR'),
    product('Dracomon (Alternate Art)', 2, 'D-PR'),
  ];
  expect(match('P-092', [0, 1], products)).toEqual(['compare', 'compare', 'compare']);
});

test('compares cheap cards of limited sets, but no cheap judge packs', () => {
  const products = [
    product('Impmon', 0.75, 'BT-17'),
    product('Impmon', 0.31, 'LM-08'),
    product('Impmon (Judge Pack 9)', 0.5, 'D-PR'),
  ];
  expect(match('BT17-061', [0, 1], products)).toEqual(['leftOut', 'compare', 'leftOut']);
});

test.each([
  ['its set code', { setCode: 'BT-17_PR', setName: 'Secret Crisis Pre-Release Cards' }],
  ['its set name', { setCode: 'BT-26', setName: 'Timeless Bonds Release Event Cards' }],
])('leaves out a pre-release by %s', (_reason, set) => {
  const products = [
    product('Boutmon', 0.09),
    product('Boutmon (Alternate Art)', 4),
    product('Boutmon', 1.19, '', set),
  ];
  expect(match('BT17-036', [0, 1], products)).toEqual([0, 1, 'leftOut']);
});

test('knows a named version that is sold with the pre-releases', () => {
  const products = [
    product('Kekkomon', 0.13, 'ST-23'),
    product('Kekkomon (Welcome Tamers Pack Vol.2)', 16.77, 'ST-23_PR'),
  ];
  expect(match('ST23-01', [0, 1], products)).toEqual([0, 1]);
});

test('leaves out reprints at any price', () => {
  const products = [
    product('X Antibody Proto Form', 13.59, 'EX-05'),
    product('X Antibody Proto Form (Reprint)', 11.32, 'AD-01'),
    product('X Antibody Proto Form (Resurgence Booster Reprint)', 11.32, 'RB-01'),
  ];
  expect(match('EX5-070', [0, 1, 2], products)).toEqual([0, 'leftOut', 'leftOut']);
});

test('does not know the art of judge packs, and of products without an image', () => {
  const products = [
    product('Nyaromon', 0.2, 'ST-10'),
    product('Nyaromon (Judge Pack 2)', 6.44, 'ST-10'),
    product('Nyaromon (Judge Pack 3)', 0.5, 'ST-10'),
    product('Nyaromon (Trophy)', 50, 'ST-10', { hasImage: false }),
    product('Nyaromon (Winner)', null, 'ST-10', { hasImage: false }),
  ];
  expect(match('ST10-01', [0, 1, 2], products)).toEqual([
    0,
    'unclear',
    'leftOut',
    'unclear',
    'leftOut',
  ]);
});

test('uses the regular card if there is only one art', () => {
  const event = product('Guilmon (Store Champion)', 40);
  expect(match('BT17-008', [0], [product('Guilmon', 0.2), event])).toEqual([0, 'leftOut']);
  expect(match('BT17-008', [0], [event])).toEqual([0]);
  expect(match('BT17-008', [0], [event, event])).toEqual(['leftOut', 'leftOut']);
});

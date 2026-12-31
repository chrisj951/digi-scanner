import { nameArts } from './nameArts';

const product = (id: number, name: string, setCode = 'BT-17') => ({ id, name, setCode });

test('names the arts of products that have one', () => {
  const products = [
    product(1, 'Omnimon ACE'),
    product(2, 'Omnimon ACE (Textured)'),
    product(3, 'Omnimon ACE (Winner)'),
    product(4, 'Omnimon ACE (Reprint)'),
  ];
  expect(nameArts('BT17-078', products, { 1: 0, 2: 2, 3: '?4' })).toEqual({
    0: 'Omnimon ACE',
    2: 'Omnimon ACE (Textured)',
  });
});

test('leaves out the card number', () => {
  const products = [product(1, 'Agumon - BT1-010 (Memorial Pack)')];
  expect(nameArts('BT1-010', products, { 1: 3 })).toEqual({ 3: 'Agumon (Memorial Pack)' });
});

test('uses the oldest product of an art', () => {
  const products = [product(2, 'Cool Boy (Top 4)'), product(1, 'Cool Boy (Participant)')];
  expect(nameArts('BT9-092', products, { 1: 2, 2: 2 })).toEqual({ 2: 'Cool Boy (Participant)' });
});

test('adds the set if two arts have the same name', () => {
  const products = [
    product(1, 'Jesmon', 'BT-23'),
    product(2, 'Jesmon (Alternate Art)', 'BT-23'),
    product(3, 'Jesmon (Alternate Art)', 'EX-09'),
  ];
  expect(nameArts('BT23-013', products, { 1: 0, 2: 1, 3: 2 })).toEqual({
    0: 'Jesmon',
    1: 'Jesmon (Alternate Art), BT-23',
    2: 'Jesmon (Alternate Art), EX-09',
  });
});

test.each([
  ['Justimon: Critical Arm', 'Justimon: Critical Arm (LM-07)'],
  ['Dinobeemon (X Antibody)', 'Dinobeemon (X Antibody) (LM-07)'],
  ['Jesmon (Alternate Art)', 'Jesmon (LM-07)'],
  ['Octomon (Limited Foil)', 'Octomon (LM-07)'],
  ['Galemon (Event Pack 8)', 'Galemon (Event Pack 8)'],
])('names the art of "%s" in a limited set "%s"', (name, expected) => {
  expect(nameArts('P-179', [product(1, name, 'LM-07')], { 1: 3 })).toEqual({ 3: expected });
});

test('leaves the limited set out of the normal art and of its own cards', () => {
  const normal = [product(1, 'Gigadramon', 'LM-08')];
  expect(nameArts('EX7-044', normal, { 1: 0 })).toEqual({ 0: 'Gigadramon' });
  const own = [product(1, 'Shivamon ACE (Alternate Art)', 'LM-01-05')];
  expect(nameArts('LM-024', own, { 1: 1 })).toEqual({ 1: 'Shivamon ACE (Alternate Art)' });
});

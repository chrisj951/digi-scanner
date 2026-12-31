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
    product(3, 'Jesmon (Alternate Art)', 'LM-09'),
  ];
  expect(nameArts('BT23-013', products, { 1: 0, 2: 1, 3: 2 })).toEqual({
    0: 'Jesmon',
    1: 'Jesmon (Alternate Art), BT-23',
    2: 'Jesmon (Alternate Art), LM-09',
  });
});

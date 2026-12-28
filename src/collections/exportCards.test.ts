import { exportCards } from './exportCards';

const agumon = { number: 'BT1-010', name: 'Agumon' };
const omnimon = { number: 'BT17-078', name: 'Omnimon' };
const future = { number: 'BT99-001', name: 'Futuremon' };
const stack = [agumon, omnimon, agumon];

test('writes lines for the Mass Entry of TCGplayer', () => {
  expect(exportCards(stack, 'tcgplayer')).toEqual({
    text: '2 Agumon [BT01-03A] BT1-010\n1 Omnimon ACE [BT-17] BT17-078',
    cardCount: 3,
    leftOut: [],
  });
});

test('writes lines for the deck builder of digimoncard.io', () => {
  expect(exportCards(stack, 'digimonCardIoDeck').text).toBe(
    '2 Agumon BT1-010\n1 Omnimon BT17-078',
  );
});

test('writes CSV for the collection page of digimoncard.io', () => {
  expect(exportCards(stack, 'digimonCardIoCollection').text).toBe(
    'card_id,quantity,edition\nBT1-010,2,Normal\nBT17-078,1,Normal',
  );
});

test('reports cards whose TCGplayer set is unknown', () => {
  expect(exportCards([future, agumon, future], 'tcgplayer')).toEqual({
    text: '1 Agumon [BT01-03A] BT1-010',
    cardCount: 1,
    leftOut: [future],
  });
  expect(exportCards([future], 'digimonCardIoDeck').leftOut).toEqual([]);
});

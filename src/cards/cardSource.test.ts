import { aegisSource } from './aegisSource';
import { cardSource } from './cardSource';
import { digimonCardIoSource } from './digimonCardIoSource';
import { STATS_SOURCES, TEXT_SOURCES } from './sourceOrder';
import type { CardDetails } from './types';

const main = jest.spyOn(digimonCardIoSource, 'fetchCards');
const aegis = jest.spyOn(aegisSource, 'fetchCards');
const agumon = { number: 'BT1-010', name: 'Agumon' };
const shakamon = { number: 'EX14-025', name: 'Shakamon' };

const ownDetails: CardDetails = {
  type: 'Digimon',
  colors: ['Red'],
  level: 3,
  traits: ['Reptile'],
  rarity: 'C',
  effects: { main: 'New wording' },
  keywords: ['Blocker'],
};
const aegisDetails: CardDetails = {
  type: 'Dual',
  colors: ['Red', 'Blue', 'Green'],
  dp: 2000,
  traits: ['Reptile', 'Hero'],
  rarity: 'R',
  effects: { main: 'Old wording' },
  keywords: [],
};

test('has the cards of both', async () => {
  main.mockResolvedValue([agumon]);
  aegis.mockResolvedValue([shakamon]);
  expect(await cardSource.fetchCards()).toEqual([agumon, shakamon]);
});

test('takes each stat from the first source that has it, and texts from the other', async () => {
  main.mockResolvedValue([{ ...agumon, details: ownDetails }]);
  aegis.mockResolvedValue([{ ...agumon, name: 'Old name', details: aegisDetails }]);
  const { effects, keywords, level } = ownDetails;
  expect(await cardSource.fetchCards()).toEqual([
    { ...agumon, details: { ...aegisDetails, level, effects, keywords } },
  ]);
});

test('uses the traits of the source that has some', async () => {
  main.mockResolvedValue([
    { ...agumon, details: ownDetails },
    { ...shakamon, details: { ...ownDetails, traits: [] } },
  ]);
  aegis.mockResolvedValue([{ ...agumon, details: { ...aegisDetails, traits: [] } }]);
  const cards = await cardSource.fetchCards();
  expect(cards.map(({ details }) => details?.traits)).toEqual([['Reptile'], []]);
});

test('follows the order of the sources', async () => {
  STATS_SOURCES.reverse();
  TEXT_SOURCES.reverse();
  main.mockResolvedValue([{ ...agumon, details: ownDetails }]);
  aegis.mockResolvedValue([{ ...agumon, name: 'Old name', details: aegisDetails }]);
  const [card] = await cardSource.fetchCards();
  expect(card).toMatchObject({ name: 'Old name', details: { type: 'Digimon', dp: 2000 } });
  expect(card.details?.effects.main).toBe('Old wording');
  STATS_SOURCES.reverse();
  TEXT_SOURCES.reverse();
});

test('works without the second source', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  main.mockResolvedValue([{ ...agumon, details: ownDetails }]);
  aegis.mockRejectedValue(new Error('Offline'));
  expect(await cardSource.fetchCards()).toEqual([{ ...agumon, details: ownDetails }]);
  expect(warn).toHaveBeenCalled();
  warn.mockRestore();
});

test('keeps what is saved from the second source while it is unavailable', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const { effects, keywords, level } = ownDetails;
  main.mockResolvedValue([{ ...agumon, details: ownDetails }]);
  aegis.mockRejectedValue(new Error('Offline'));
  const saved = [{ ...agumon, name: 'Old name', details: aegisDetails }, shakamon];
  expect(await cardSource.fetchCards(saved)).toEqual([
    { ...agumon, details: { ...aegisDetails, level, effects, keywords } },
    shakamon,
  ]);
  warn.mockRestore();
});

test('fails without the first source', async () => {
  main.mockRejectedValue(new Error('Offline'));
  aegis.mockResolvedValue([shakamon]);
  await expect(cardSource.fetchCards()).rejects.toThrow('Offline');
});

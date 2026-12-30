import { aegisSource } from './aegisSource';
import { cardSource } from './cardSource';
import { digimonCardIoSource } from './digimonCardIoSource';

const main = jest.spyOn(digimonCardIoSource, 'fetchCards');
const previews = jest.spyOn(aegisSource, 'fetchCards');
const agumon = { number: 'BT1-010', name: 'Agumon' };
const shakamon = { number: 'EX14-025', name: 'Shakamon' };

test('adds only the cards that digimoncard.io lacks', async () => {
  main.mockResolvedValue([agumon]);
  previews.mockResolvedValue([{ ...agumon, name: 'Other name' }, shakamon]);
  expect(await cardSource.fetchCards()).toEqual([agumon, shakamon]);
});

test('works without the newest cards', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  main.mockResolvedValue([agumon]);
  previews.mockRejectedValue(new Error('Offline'));
  expect(await cardSource.fetchCards()).toEqual([agumon]);
  expect(warn).toHaveBeenCalled();
  warn.mockRestore();
});

test('fails without the list of digimoncard.io', async () => {
  main.mockRejectedValue(new Error('Offline'));
  previews.mockResolvedValue([shakamon]);
  await expect(cardSource.fetchCards()).rejects.toThrow('Offline');
});

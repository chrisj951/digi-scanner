import cardServers from '../../desktop/cardServers.json';
import { aegisSource } from './aegisSource';

const originalFetch = globalThis.fetch;
const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
});
afterAll(() => {
  globalThis.fetch = originalFetch;
});

const base = {
  cardId: 'EX14-025',
  nameEn: 'Shakamon',
  colors: ['Yellow', 'Green', 'Black'],
  kinds: ['Digimon'],
  playCost: 15,
  dp: 15000,
  evoCosts: [{ memoryCost: 5 }, { memoryCost: 5 }],
  rarity: 'SR',
};
const read = async (card: object) => {
  fetchMock.mockResolvedValue({ ok: true, json: async () => [{ ...base, ...card }] });
  return (await aegisSource.fetchCards())[0];
};

test('converts a Digimon, with all of its colors', async () => {
  const card = await read({
    level: 7,
    attributes: ['Vaccine'],
    types: ['Shambala', 'SW', '9000'],
    effectText:
      '[Digivolve] Lv.6 w/[Shambala] trait: Cost 4\n\n[Security] [All Turns] Play\xa01 card.\n' +
      '＜Decode (Lv.6 or lower)＞\n[On Play] Return 1 Digimon.\n＜Assembly -6＞ 5 [SW] trait cards',
  });
  expect(card).toEqual({
    number: 'EX14-025',
    name: 'Shakamon',
    details: {
      type: 'Digimon',
      colors: ['Yellow', 'Green', 'Black'],
      level: 7,
      dp: 15000,
      playCost: 15,
      digivolveCost: 5,
      alternateDigivolutions: [{ cost: 4, text: '[Digivolve] Lv.6 w/[Shambala] trait: Cost 4' }],
      attribute: 'Vaccine',
      traits: ['Shambala', 'SW'],
      rarity: 'SR',
      effects: {
        main: '＜Decode (Lv.6 or lower)＞\n[On Play] Return 1 Digimon.',
        security: '[Security] [All Turns] Play 1 card.',
        requirements: '＜Assembly -6＞ 5 [SW] trait cards',
      },
      keywords: ['Decode'],
    },
  });
  const { origin } = new URL(fetchMock.mock.calls[0][0]);
  expect(cardServers).toContain(origin);
});

test('leaves out what a Digi-Egg does not have', async () => {
  const { details } = await read({
    kinds: ['DigiEgg'],
    attributes: ['-'],
    playCost: -1,
    dp: 0,
    evoCosts: [],
    inheritedEffectText: '[When Attacking] Draw 1.',
  });
  expect(details).toMatchObject({
    type: 'Digi-Egg',
    traits: [],
    effects: { inherited: '[When Attacking] Draw 1.' },
  });
  for (const key of ['playCost', 'dp', 'digivolveCost', 'attribute'] as const) {
    expect(details?.[key]).toBeUndefined();
  }
});

test('reads the special effects', async () => {
  const { details } = await read({
    kinds: ['Digimon', 'Option'],
    playCost: 2,
    optionEffect: '[Main] Draw 1.',
    securityEffectText: '[Security] Draw 2.',
    linkEffect: '＜Raid＞',
    linkRequirement: '[Link] Lv.3: Cost 2',
    linkDp: 2000,
    overflowMemory: 4,
  });
  expect(details).toMatchObject({
    type: 'Dual',
    // What using the Option half costs, as dual cards can't be played.
    playCost: 2,
    linkDp: 2000,
    effects: {
      option: '[Main] Draw 1.',
      security: '[Security] Draw 2.',
      link: '＜Raid＞',
      requirements: '[Link] Lv.3: Cost 2',
      overflow: '＜-4＞',
    },
    keywords: ['Raid'],
  });
});

test('leaves out cards of the digital game', async () => {
  expect(await read({ cardId: 'BD07-01' })).toBeUndefined();
});

test('rejects failed requests', async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 503 });
  await expect(aegisSource.fetchCards()).rejects.toThrow('503');
});

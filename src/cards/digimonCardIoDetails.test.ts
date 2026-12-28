import { toCardDetails } from './digimonCardIoDetails';

test('converts a Digimon', () => {
  const details = toCardDetails({
    type: 'Digimon',
    color: 'Red',
    color2: 'Black',
    level: 4,
    dp: 5000,
    play_cost: 5,
    evolution_cost: 0,
    link_dp: null,
    attribute: 'Free}}',
    digi_type: 'Dinosaur',
    digi_type2: 'X Antibody}}',
    digi_type3: '9000',
    digi_type4: null,
    rarity: 'sr',
    main_effect: '[On Play] ＜Draw 1＞ (Draw a card.)\r\n[Security] Play this card.',
    source_effect: '[Your Turn] This Digimon gains  ＜Piercing＞. ',
    xros_req: '[Digivolve] Lv.3 w/＜Save＞ in text: Cost 2',
    alt_effect: '[Digivolve] Lv.3 w/＜Save＞ in text: Cost 2',
    link_requirements: '',
  });
  expect(details).toEqual({
    type: 'Digimon',
    colors: ['Red', 'Black'],
    level: 4,
    dp: 5000,
    playCost: 5,
    digivolveCost: 0,
    attribute: 'Free',
    traits: ['Dinosaur', 'X Antibody'],
    rarity: 'SR',
    effects: {
      main: '[On Play] ＜Draw 1＞ (Draw a card.)',
      security: '[Security] Play this card.',
      inherited: '[Your Turn] This Digimon gains ＜Piercing＞.',
      requirements: '[Digivolve] Lv.3 w/＜Save＞ in text: Cost 2',
    },
    keywords: ['Draw', 'Piercing'],
  });
});

test('leaves out what a card does not have', () => {
  const details = toCardDetails({
    type: 'Tamer',
    color: 'Blue',
    color2: 'Blue',
    rarity: 'Unknown',
  });
  expect(JSON.parse(JSON.stringify(details))).toEqual({
    type: 'Tamer',
    colors: ['Blue'],
    traits: [],
    effects: {},
    keywords: [],
  });
});

test('uses the inherited effect of a Digi-Egg only once', () => {
  const { effects } = toCardDetails({
    type: 'Digi-Egg',
    main_effect: 'Inherited Effect [Your Turn] While this is [Agumon], gain 1 memory.',
    source_effect: '[Your Turn] While this is, gain 1 memory.',
  });
  expect(effects).toEqual({ inherited: '[Your Turn] While this is [Agumon], gain 1 memory.' });
});

test('keeps both halves of a dual card', () => {
  const { effects } = toCardDetails({
    type: 'Dual',
    main_effect: '＜Raid＞',
    source_effect: '[Main] Gain 1 memory.',
  });
  expect(effects).toEqual({ main: '＜Raid＞', option: '[Main] Gain 1 memory.' });
});

test.each([
  ['Security Effect [Security] Gain 1 memory.', { security: '[Security] Gain 1 memory.' }],
  ['Ace Overflow ＜-4＞ (Lose 4 memory.)', { overflow: '＜-4＞ (Lose 4 memory.)' }],
  ['Link Requirements [Link] Lv.3: Cost 2', { requirements: '[Link] Lv.3: Cost 2' }],
  ['|applinkdp =', {}],
])('understands %j', (source_effect, effects) => {
  expect(toCardDetails({ type: 'Digimon', source_effect }).effects).toEqual(effects);
});

test.each([{ link_dp: 2000 }, { link_requirements: 'Link Requirements [Link] Lv.3: Cost 2' }])(
  'recognizes a link effect by %j',
  (link) => {
    const { effects } = toCardDetails({ type: 'Digimon', source_effect: '＜Rush＞', ...link });
    expect(effects.link).toBe('＜Rush＞');
  },
);

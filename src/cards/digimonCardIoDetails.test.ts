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
    },
    alternateDigivolutions: [{ cost: 2, text: '[Digivolve] Lv.3 w/＜Save＞ in text: Cost 2' }],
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

test('keeps every alternate digivolution with its explanation, apart from other requirements', () => {
  const stack = 'Stack the 2 specified Digimon and digivolve unsuspended.';
  const details = toCardDetails({
    type: 'Digimon',
    xros_req: 'Assembly Requirements [Assembly -2] 2 [Machine] trait cards\r\nPlace them under it.',
    alt_effect: [
      '[Digivolve] Lv.5 w/[TS] trait: Cost 1 for each of your security cards',
      `[DNA Digivolve] Red Lv.6 + Blue Lv.6 : Cost 0 \r\n${stack}`,
      `[DNA Digivolve] [Agumon] + [Gabumon] : Cost 0\r\n${stack}`,
      '[Burst Digivolve] [Ravemon]: By returning 1 [Keenan Crier] to hand, cost 0',
      '[App Fusion] [Docmon] & [Medicmon]: Cost 0',
    ].join('\r\n'),
  });
  expect(details.alternateDigivolutions).toEqual([
    { text: '[Digivolve] Lv.5 w/[TS] trait: Cost 1 for each of your security cards' },
    { cost: 0, text: `[DNA Digivolve] Red Lv.6 + Blue Lv.6 : Cost 0\n${stack}` },
    { cost: 0, text: `[DNA Digivolve] [Agumon] + [Gabumon] : Cost 0\n${stack}` },
    {
      cost: 0,
      text: '[Burst Digivolve] [Ravemon]: By returning 1 [Keenan Crier] to hand, cost 0',
    },
    { cost: 0, text: '[App Fusion] [Docmon] & [Medicmon]: Cost 0' },
  ]);
  expect(details.effects).toEqual({
    requirements: '[Assembly -2] 2 [Machine] trait cards\nPlace them under it.',
  });
});

test('finds requirements that follow an alternate digivolution', () => {
  const details = toCardDetails({
    type: 'Digimon',
    xros_req:
      '[Digivolve] [Agumon]: Cost 2\n[DigiXros -2] [Agumon] x [Gabumon]\nPlace them under it.',
  });
  expect(details.alternateDigivolutions).toEqual([
    { cost: 2, text: '[Digivolve] [Agumon]: Cost 2' },
  ]);
  expect(details.effects.requirements).toBe(
    '[DigiXros -2] [Agumon] x [Gabumon]\nPlace them under it.',
  );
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

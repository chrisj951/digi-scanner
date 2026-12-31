import { metaDecksUrl, tournamentDecksUrl } from './tournamentDecks';
import type { CardDetails } from './types';

test('searches for decks with a card that did well at larger tournaments', () => {
  expect(tournamentDecksUrl({ number: 'BT17-078', name: 'Omnimon' })).toBe(
    'https://digimon.digilab.cards/decklists?card=BT17-078&format=all&event_type=regionals&event_type=store_championship&placement_max=16',
  );
});

describe('meta decks', () => {
  const digimon = (level?: number): CardDetails => ({
    type: 'Digimon',
    colors: ['Blue'],
    level,
    traits: [],
    effects: {},
    keywords: [],
  });

  test.each([
    ['Examon', 'Examon'],
    ['Examon (X Antibody)', 'Examon'],
    ['Imperialdramon: Fighter Mode', 'Imperialdramon'],
    ['Imperialdramon Fighter Mode', 'Imperialdramon'],
  ])('are searched for %s as %s', (name, search) => {
    expect(metaDecksUrl({ number: 'BT20-020', name }, digimon(6))).toBe(
      `https://digimon.digilab.cards/meta?search=${search}&format=all`,
    );
  });

  test('are only searched for level 6 and 7', () => {
    const card = { number: 'BT23-047', name: 'Examon' };
    expect(metaDecksUrl(card, digimon(7))).not.toBeNull();
    expect(metaDecksUrl(card, digimon(5))).toBeNull();
    expect(metaDecksUrl(card, digimon())).toBeNull();
    expect(metaDecksUrl(card, undefined)).toBeNull();
  });
});

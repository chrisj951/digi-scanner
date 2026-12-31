import { tournamentDecksUrl } from './tournamentDecks';

test('searches for decks with a card that did well at larger tournaments', () => {
  expect(tournamentDecksUrl({ number: 'BT17-078', name: 'Omnimon' })).toBe(
    'https://digimon.digilab.cards/decklists?card=BT17-078&format=all&event_type=regionals&event_type=store_championship&placement_max=16',
  );
});

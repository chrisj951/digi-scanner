import { findKeywords, findNativeKeywords } from './keywords';
import type { CardDetails } from './types';

test('finds each keyword once, without its value', () => {
  const texts = [
    '＜Draw 1＞ ＜Recovery +1 (Deck)＞',
    '＜Decoy ([Puppet] trait)＞ <Draw 2> ＜Digi-Burst up to 4＞',
  ];
  expect(findKeywords(texts)).toEqual(['Draw', 'Recovery', 'Decoy', 'Digi-Burst']);
});

test('keeps names of several words', () => {
  expect(findKeywords(['＜Blast DNA Digivolve ([A] + [B])＞ ＜Use Req. ([C] trait)＞'])).toEqual([
    'Blast DNA Digivolve',
    'Use Req.',
  ]);
});

test('tells more security checks from fewer', () => {
  expect(findKeywords(['＜Security A. +1＞ ＜Security A. -2＞ ＜Security A.＞'])).toEqual([
    'Security A. +',
    'Security A. -',
    'Security A.',
  ]);
});

test('skips keywords in explanations and values without a name', () => {
  expect(findKeywords(['＜Collision＞ (Others (all) gain ＜Blocker＞.) ＜-4＞ ＜Rush＞'])).toEqual([
    'Collision',
    'Rush',
  ]);
});

test('copes with unmatched parentheses', () => {
  expect(findKeywords(['oops) ＜Raid＞ (never closed\n＜Jamming＞'])).toEqual(['Raid', 'Jamming']);
});

describe('native keywords', () => {
  const nativeOf = (effects: CardDetails['effects']) =>
    findNativeKeywords({ type: 'Digimon', colors: [], traits: [], keywords: [], effects });

  test('are those on a line of their own, with their number', () => {
    const main = [
      '＜Blocker＞ (This Digimon can block in the blocker timing.)',
      '＜Alliance＞ (It gains ＜Security A. +1＞ (1 more check) for the attack.)',
      '＜Security A. +2＞ ＜Reboot＞ .',
      '＜Decoy ([Puppet] trait)＞ (Never closed',
      '＜Blocker＞',
    ].join('\n');
    expect(nativeOf({ main })).toEqual([
      'Blocker',
      'Alliance',
      'Security A. +2',
      'Reboot',
      'Decoy',
    ]);
  });

  test.each(['[Hand] [Counter]', '{Hand} [Counter]'])(
    'include Blast Digivolve after %s',
    (zone) => {
      expect(nativeOf({ main: `${zone} ＜Blast Digivolve＞ (Free.)` })).toEqual([
        'Blast Digivolve',
      ]);
    },
  );

  test.each([
    '[Your Turn] This Digimon gains ＜Jamming＞.',
    '[All Turns] All of your Digimon gain ＜Rush＞ (They can attack.) and ＜Blocker＞.',
    'While you have a Tamer, ＜Raid＞ (Switch the target.)',
    '[Main] ＜Delay＞ (Trash this card.)',
    '＜Draw 1＞ (Draw a card.) Then, trash 1 card.',
  ])('leave out %j', (main) => {
    expect(nativeOf({ main })).toEqual([]);
  });

  test('leave out the conditional Blocker of Dorugamon, BT7-062', () => {
    const main =
      "[Opponent's Turn] While you have another Digimon in play with the [X Antibody] trait, or a card with the [X Antibody] trait is in this Digimon's digivolution cards, this Digimon gains ＜Blocker＞ (This Digimon can block in the blocker timing.).";
    const inherited =
      '[All Turns] While this Digimon has the [X Antibody] trait, it gets +1000 DP.';
    expect(findKeywords([main, inherited])).toEqual(['Blocker']);
    expect(nativeOf({ main, inherited })).toEqual([]);
  });

  test('include those of the Option half, but no inherited, link or security effects', () => {
    expect(
      nativeOf({
        option: '＜Use Req. ([TS] trait)＞',
        inherited: '＜Jamming＞',
        link: '＜Raid＞',
        security: '＜Rush＞',
        overflow: '＜-4＞',
      }),
    ).toEqual(['Use Req.']);
  });
});

import { findKeywords } from './keywords';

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

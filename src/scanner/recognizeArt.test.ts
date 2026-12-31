import artAreas from './fixtures/artAreas.json';
import knownArts from './knownArts.json';
import { ART_AREA } from './readArtArea';
import {
  addKnownArts,
  compareAreas,
  hasKnownArts,
  isKnownArts,
  recognizeArt,
} from './recognizeArt';

// Those of real cards are from a phone in the hand. The others are official images with simulated
// blur, light, glare and a number whose place is a bit off.
const decode = (pixels: string) => Uint8Array.from(Buffer.from(pixels, 'base64'));

test.each(
  artAreas.map(({ number, image, arts, pixels }) => [image, number, arts, pixels] as const),
)('recognizes %s seen as %s: %j', (_image, number, arts, pixels) => {
  expect(recognizeArt(number, decode(pixels))).toEqual(arts);
});

test('returns the same object every time, so that reads can be counted', () => {
  const { number, pixels } = artAreas[0];
  expect(recognizeArt(number, decode(pixels))).toBe(recognizeArt(number, decode(pixels)));
});

test('does not know cards that are not listed', () => {
  expect(recognizeArt('BT99-001', decode(artAreas[0].pixels))).toBeNull();
});

test('is not certain about a picture without contrast', () => {
  const area = new Uint8Array(ART_AREA.width * ART_AREA.height * 3).fill(120);
  expect(recognizeArt('P-036', area)).toBeNull();
});

test('is not certain when most of the art is covered', () => {
  const area = decode(artAreas[0].pixels).map((value, i) =>
    i % (ART_AREA.width * 3) < 80 ? 150 : value,
  );
  expect(recognizeArt('P-036', area)).toBeNull();
});

test('knows which cards are listed', () => {
  expect(hasKnownArts('P-036')).toBe(true);
  expect(hasKnownArts('BT99-001')).toBe(false);
});

test('lists each art of a card only once, and only cards with several', () => {
  const problems = Object.entries(knownArts).filter(([, groups]) => {
    const arts = groups.flatMap((group) => group.arts);
    return new Set(arts).size !== arts.length || groups.length < 2;
  });
  expect(problems).toEqual([]);
});

test('compares two areas, for grouping arts that look the same', () => {
  const areaOf = (name: string) => decode(artAreas.find(({ image }) => image === name)!.pixels);
  const real = areaOf('ST21-10_P3 (real card)');
  expect(compareAreas(real, areaOf('ST21-10_P3'))).toBeGreaterThan(0.4);
  expect(compareAreas(real, areaOf('ST21-10_P1'))).toBeLessThan(0.3);
});

test('uses added arts together with those of the app, until others are added', () => {
  const { number, pixels, arts } = artAreas[0];
  const groups = (knownArts as Record<string, { arts: number[]; pictures: string[] }[]>)[number];
  const area = decode(pixels);
  expect(recognizeArt(number, area)).toEqual(arts);

  addKnownArts({ [number]: groups.map((group) => ({ ...group, arts: [group.arts[0] + 10] })) });
  expect(recognizeArt(number, area)).toEqual([arts![0] + 10]);
  expect(hasKnownArts('ST21-10')).toBe(true);

  addKnownArts({});
  expect(recognizeArt(number, area)).toEqual(arts);
});

test('accepts the known arts of the app', () => {
  expect(isKnownArts(knownArts)).toBe(true);
});

const art = { arts: [0], pictures: ['A'.repeat(504)] };
test.each([
  ['nothing', null],
  ['no cards', {}],
  ['a text', { 'P-036': 'text' }],
  ['only one art', { 'P-036': [art] }],
  ['an empty art', { 'P-036': [art, null] }],
  ['no art numbers', { 'P-036': [art, { ...art, arts: [] }] }],
  ['other art numbers', { 'P-036': [art, { ...art, arts: ['_P1'] }] }],
  ['a missing picture', { 'P-036': [art, { arts: [1] }] }],
  ['no pictures', { 'P-036': [art, { ...art, pictures: [] }] }],
  ['a picture of another size', { 'P-036': [art, { ...art, pictures: ['AAAA'] }] }],
  ['a picture that is no text', { 'P-036': [art, { ...art, pictures: [1] }] }],
])('does not accept %s as known arts', (_name, value) => {
  expect(isKnownArts(value)).toBe(false);
});

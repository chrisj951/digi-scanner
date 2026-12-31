import artsOfApp from './knownArts.json' with { type: 'json' };
import { ART_AREA, type ArtArea } from './readArtArea.ts';

/** What `scripts/make-known-arts.mjs` writes for each group of arts that look the same. */
type KnownArt = {
  /** As the official card list counts them, where 0 is the normal one. */
  arts: number[];
  /** `takePicture` of the art in base64, once per place where the number is printed. */
  pictures: string[];
};
/** By card number. Only has cards with several arts that look different. */
export type KnownArts = Record<string, KnownArt[]>;
type Picture = { arts: number[]; values: Float32Array };

/** The points that are compared, in characters from the right end of the card number. */
const COLUMNS = 14;
const ROWS = 9;
const LEFT = -52;
const TOP = -64;
const COLUMN_WIDTH = 3.75;
const ROW_HEIGHT = 3.9;

/** How far off the position of the number may be. */
type Offset = { size: number; angle: number; x: number; y: number };
/** Where the search starts. */
const STARTS: Offset[] = [0.88, 1, 1.1].flatMap((size) =>
  [-0.04, 0, 0.04].map((angle) => ({ size, angle, x: 0, y: 0 })),
);
/** How far it goes from the best one, which gets smaller each time. */
const STEPS: Offset[] = [
  { size: 0.05, angle: 0.03, x: 2, y: 2 },
  { size: 0.03, angle: 0.02, x: 1, y: 1 },
];

/**
 * 1 is the same picture. Real foil cards were around 0.5 for the right art and at most 0.25 for the
 * others.
 */
const MIN_SIMILARITY = 0.45;
/** How much more similar the art has to be than any other. */
const MIN_LEAD = 0.18;

/** How long each of the pictures in `KnownArt` is. */
const PICTURE_LENGTH = (COLUMNS * ROWS * 3 * 4) / 3;

let knownArts: KnownArts = artsOfApp;
const picturesByNumber = new Map<string, Picture[]>();

/** Also uses these arts, which win over those that came with the app. */
export function addKnownArts(arts: KnownArts) {
  knownArts = { ...artsOfApp, ...arts };
  picturesByNumber.clear();
}

/** Whether something that was downloaded can be used as known arts. */
export function isKnownArts(value: unknown): value is KnownArts {
  const isPicture = (picture: unknown) =>
    typeof picture === 'string' && picture.length === PICTURE_LENGTH;
  const isKnownArt = (art: Partial<KnownArt> | null) =>
    Array.isArray(art?.arts) &&
    art.arts.length > 0 &&
    art.arts.every(Number.isInteger) &&
    Array.isArray(art.pictures) &&
    art.pictures.length > 0 &&
    art.pictures.every(isPicture);
  const cards = Object.values(value ?? {});
  return (
    cards.length > 0 &&
    cards.every((arts) => Array.isArray(arts) && arts.length > 1 && arts.every(isKnownArt))
  );
}

/** Whether the arts of a card can be told apart by looking at them. */
export const hasKnownArts = (number: string): boolean => number in knownArts;

/**
 * Finds out which art a card has by comparing it with the known ones. Returns the arts that look
 * like it, or null if the card has none or it isn't certain.
 */
export function recognizeArt(number: string, area: ArtArea): number[] | null {
  const pictures = findPictures(number);
  if (pictures.length === 0) return null;

  const [best, second] = [...findSimilarities(area, pictures)].sort(([, a], [, b]) => b - a);
  if (best[1] < MIN_SIMILARITY || best[1] - second[1] < MIN_LEAD) return null;
  return best[0];
}

/** How similar each art is to the area, where the number of the card may be a bit off. */
function findSimilarities(area: ArtArea, pictures: Picture[]): Map<number[], number> {
  // Trying every combination of offsets takes too long on a phone, so this starts with a few, and
  // continues from the best one.
  const similarities = new Map<number[], number>();
  let bestOffset = STARTS[0];
  let highest = -1;
  const tryOffset = (offset: Offset) => {
    const values = normalize(takePicture(area, offset));
    for (const picture of pictures) {
      const similarity = compare(values, picture.values);
      if (similarity > (similarities.get(picture.arts) ?? -1)) {
        similarities.set(picture.arts, similarity);
      }
      if (similarity > highest) {
        highest = similarity;
        bestOffset = offset;
      }
    }
  };
  STARTS.forEach(tryOffset);
  for (const step of STEPS) {
    for (const key of ['x', 'y', 'size', 'angle'] as const) {
      const from = bestOffset;
      tryOffset({ ...from, [key]: from[key] - step[key] });
      tryOffset({ ...from, [key]: from[key] + step[key] });
    }
  }
  return similarities;
}

/** How similar the arts in two areas are, which `scripts/make-known-arts.mjs` uses to group them. */
export function compareAreas(area: ArtArea, other: ArtArea): number {
  const arts: number[] = [];
  const values = normalize(takePicture(other, { size: 1, angle: 0, x: 0, y: 0 }));
  return findSimilarities(area, [{ arts, values }]).get(arts)!;
}

/** Takes the points that are compared out of an area, whose size, angle and place can be off. */
export function takePicture(area: ArtArea, { size, angle, x: shiftX, y: shiftY }: Offset) {
  const { cellsPerCharacter, left, top, width, height } = ART_AREA;
  const cos = Math.cos(angle) * size;
  const sin = Math.sin(angle) * size;
  const picture = new Float32Array(COLUMNS * ROWS * 3);
  let i = 0;
  for (let row = 0; row < ROWS; row++) {
    const y = TOP + row * ROW_HEIGHT;
    for (let column = 0; column < COLUMNS; column++) {
      const x = LEFT + column * COLUMN_WIDTH;
      const areaX = Math.round((x * cos - y * sin + shiftX) * cellsPerCharacter - left);
      const areaY = Math.round((x * sin + y * cos + shiftY) * cellsPerCharacter - top);
      const cell =
        (Math.max(0, Math.min(height - 1, areaY)) * width +
          Math.max(0, Math.min(width - 1, areaX))) *
        3;
      picture[i++] = area[cell];
      picture[i++] = area[cell + 1];
      picture[i++] = area[cell + 2];
    }
  }
  return picture;
}

function findPictures(number: string): Picture[] {
  let pictures = picturesByNumber.get(number);
  if (!pictures) {
    const known = knownArts[number] ?? [];
    pictures = known.flatMap(({ arts, pictures }) =>
      pictures.map((picture) => ({ arts, values: normalize(decode(picture)) })),
    );
    picturesByNumber.set(number, pictures);
  }
  return pictures;
}

const decode = (picture: string) =>
  Float32Array.from(atob(picture), (character) => character.charCodeAt(0));

/** Makes pictures comparable whose brightness, contrast or white balance differs. */
function normalize(picture: Float32Array): Float32Array {
  let squares = 0;
  for (let color = 0; color < 3; color++) {
    let sum = 0;
    for (let i = color; i < picture.length; i += 3) sum += picture[i];
    const average = sum / (picture.length / 3);
    for (let i = color; i < picture.length; i += 3) {
      picture[i] -= average;
      squares += picture[i] * picture[i];
    }
  }
  const length = Math.sqrt(squares) || 1;
  for (let i = 0; i < picture.length; i++) picture[i] /= length;
  return picture;
}

function compare(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

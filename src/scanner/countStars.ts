import { STAR_AREA_HEIGHT, STAR_AREA_WIDTH, type StarArea } from './readStarArea.ts';
import shapes from './starShapes.json' with { type: 'json' };

/** What something printed looks like: how light each pixel is compared to the average. */
type Shape = { width: number; height: number; pixels: number[] };
type Match = {
  /** From -1 to 1. Negative if light and dark are swapped. */
  similarity: number;
  /** How much the brightness varies. */
  contrast: number;
};
/** The brightness of each pixel of the area in one color. */
type Picture = Float32Array;
type Badge = Match & { picture: Picture; shape: Shape; x: number; y: number };

/** Enough to tell the rarity from anything else that could be there. */
const MIN_BADGE_SIMILARITY = 0.7;
const MIN_STAR_SIMILARITY = 0.75;
/** Compared to the rarity, as next to it the empty background also has some structure. */
const MIN_STAR_CONTRAST = 0.35;
/** Where the shape of the stars starts, from the start of the rarity's shape. */
const STARS_X = -14;
const STARS_Y = 2;

/** The rarity is one or two letters in a circle, or the wider "SEC". */
const BADGES: Shape[] = [shapes.oneLetter, shapes.twoLetters, shapes.threeLetters];
const STARS: { shape: Shape; count: number }[] = [
  { shape: shapes.oneStar, count: 1 },
  { shape: shapes.twoStars, count: 2 },
];

/**
 * Counts the stars next to a card's rarity, which mark alternate arts. Returns null if that can't
 * be told, such as for older cards, which have their rarity elsewhere, or for a blurry picture.
 */
export function countStars(area: StarArea): number | null {
  const badge = findBadge(area);
  if (Math.abs(badge.similarity) < MIN_BADGE_SIMILARITY) return null;

  let best = { similarity: 0, count: 0 };
  let contrast = 0;
  for (const { shape, count } of STARS) {
    for (let y = badge.y + STARS_Y - 1; y <= badge.y + STARS_Y + 1; y++) {
      for (let x = badge.x + STARS_X - 1; x <= badge.x + STARS_X + 1; x++) {
        const match = compare(badge.picture, shape, x, y);
        contrast = Math.max(contrast, match.contrast);
        // Stars have the color of the rarity.
        const similarity = match.similarity * Math.sign(badge.similarity);
        if (similarity > best.similarity) best = { similarity, count };
      }
    }
  }
  if (contrast < MIN_STAR_CONTRAST * badge.contrast) return 0;
  return best.similarity >= MIN_STAR_SIMILARITY ? best.count : null;
}

/**
 * Looks for the rarity everywhere, as the text's position is not exact and the card may be tilted,
 * and in all colors, as gold on white for example is clear in blue only. To save time, it first
 * compares only every second pixel at every second place, and then all of them around the best one.
 */
function findBadge(area: StarArea): Badge {
  const pictures = [0, 1, 2].map((channel) =>
    Float32Array.from({ length: area.length / 3 }, (_, i) => area[i * 3 + channel]),
  );
  let best: Badge = {
    picture: pictures[0],
    shape: BADGES[0],
    x: 0,
    y: 0,
    similarity: 0,
    contrast: 0,
  };
  const consider = (picture: Picture, shape: Shape, x: number, y: number, step: number) => {
    const match = compare(picture, shape, x, y, step);
    if (Math.abs(match.similarity) > Math.abs(best.similarity)) {
      best = { ...match, picture, shape, x, y };
    }
  };
  for (const picture of pictures) {
    for (const shape of BADGES) {
      for (let y = 0; y <= STAR_AREA_HEIGHT - shape.height; y += 2) {
        for (let x = 1 - STARS_X; x <= STAR_AREA_WIDTH - shape.width; x += 2) {
          consider(picture, shape, x, y, 2);
        }
      }
    }
  }
  const { picture, shape, x, y } = best;
  best = { ...best, similarity: 0 };
  for (let i = 0; i < 9; i++) {
    consider(picture, shape, x - 1 + (i % 3), y - 1 + Math.floor(i / 3), 1);
  }
  return best;
}

/** Compares a part of the picture with a shape, regardless of brightness and contrast. */
function compare(picture: Picture, shape: Shape, left: number, top: number, step = 1): Match {
  const { width, height, pixels } = shape;
  let count = 0;
  let sum = 0;
  let sumOfSquares = 0;
  let shapeSum = 0;
  let shapeSumOfSquares = 0;
  let product = 0;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      // Around the best place, a part may lie outside.
      const value = picture[(top + y) * STAR_AREA_WIDTH + left + x] ?? 0;
      const expected = pixels[y * width + x];
      count += 1;
      sum += value;
      sumOfSquares += value * value;
      shapeSum += expected;
      shapeSumOfSquares += expected * expected;
      product += value * expected;
    }
  }
  const variance = sumOfSquares / count - (sum / count) ** 2;
  const shapeVariance = shapeSumOfSquares / count - (shapeSum / count) ** 2;
  // Without any structure, only rounding errors are left.
  if (variance < 1e-3) return { similarity: 0, contrast: 0 };
  const covariance = product / count - (sum / count) * (shapeSum / count);
  return {
    similarity: covariance / Math.sqrt(variance * shapeVariance),
    contrast: Math.sqrt(variance),
  };
}

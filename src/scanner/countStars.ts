import { STAR_AREA_HEIGHT, STAR_AREA_WIDTH, type StarArea } from './readStarArea.ts';
import shapes from './starShapes.json' with { type: 'json' };

/** How light each pixel of something printed is compared to the average. */
type Pixels = { width: number; height: number; pixels: number[] };
/** A shape with an average brightness of 0. */
type Shape = Pixels & { deviation: number };
/** Shapes of the same size that are alike, and their average at half the size to find them with. */
type BadgeKind = { shapes: Shape[]; half: Shape };
type Match = {
  /** From -1 to 1. Negative if light and dark are swapped. */
  similarity: number;
  /** How much the brightness varies. */
  contrast: number;
};
/** The brightness of each pixel of the area in one color. */
type Picture = { width: number; height: number; pixels: Float32Array };
/** See `addUp`. */
type Totals = { stride: number; sums: Float64Array; squares: Float64Array };
type Badge = Match & { picture: Picture; x: number; y: number };

/** Enough to tell the rarity from anything else that could be there. */
const MIN_BADGE_SIMILARITY = 0.7;
/** Anything with less contrast than this is empty, so there is no need to compare it. */
const MIN_BADGE_CONTRAST = 4;
/** So similar that there is no need to look any further, which saves time. */
const CLEAR_BADGE_SIMILARITY = 0.8;
/** At half the size, where only the best place of every few columns is looked at more closely. */
const MIN_CANDIDATE_SIMILARITY = 0.45;
const COLUMN_WIDTH = 7;
const MIN_STAR_SIMILARITY = 0.75;
/** Compared to the rarity, as next to it the empty background also has some structure. */
const MIN_STAR_CONTRAST = 0.35;
/** Where the shape of the stars starts, from the start of the rarity's shape. */
const STARS_X = -14;
const STARS_Y = 2;
/** How far from there they may be, as on a tilted card. */
const STARS_MARGIN = 2;

/** The rarity is one or two letters in a circle, or the wider "SEC". */
const BADGES = [
  toBadgeKind([shapes.oneLetter, shapes.twoLetters]),
  toBadgeKind([shapes.threeLetters]),
];
const STARS = [
  { shape: toShape(shapes.oneStar), count: 1 },
  { shape: toShape(shapes.twoStars), count: 2 },
];

/**
 * Counts the stars next to a card's rarity, which mark alternate arts. Returns null if that can't
 * be told, such as for older cards, which have their rarity elsewhere, or for a blurry picture.
 */
export function countStars(area: StarArea): number | null {
  const badge = findBadge(area);
  if (Math.abs(badge.similarity) < MIN_BADGE_SIMILARITY) return null;

  const starsX = badge.x + STARS_X;
  const starsY = badge.y + STARS_Y;
  const { contrast } = compare(badge.picture, STARS[0].shape, starsX, starsY);
  if (contrast < MIN_STAR_CONTRAST * badge.contrast) return 0;

  let best = { similarity: 0, count: 0 };
  for (const { shape, count } of STARS) {
    for (let y = starsY - STARS_MARGIN; y <= starsY + STARS_MARGIN; y++) {
      for (let x = starsX - STARS_MARGIN; x <= starsX + STARS_MARGIN; x++) {
        // Stars have the color of the rarity.
        const similarity =
          compare(badge.picture, shape, x, y).similarity * Math.sign(badge.similarity);
        if (similarity > best.similarity) best = { similarity, count };
      }
    }
  }
  return best.similarity >= MIN_STAR_SIMILARITY ? best.count : null;
}

/**
 * Looks for the rarity everywhere, as the text's position is not exact, and in all colors, as gold
 * on white for example is clear in blue only.
 */
function findBadge(area: StarArea): Badge {
  const badges: Badge[] = [];
  for (const channel of [2, 1, 0]) {
    const picture = takeColor(area, channel);
    const half = halve(picture);
    const totals = addUp(half);
    for (const kind of BADGES) {
      const badge = findBadgeKind(picture, half, totals, kind);
      if (Math.abs(badge.similarity) >= CLEAR_BADGE_SIMILARITY) return badge;
      badges.push(badge);
    }
  }
  return badges.reduce(clearest);
}

/**
 * To save time, this first compares everything at half the size, and then around the best places.
 * There are several, as the cost next to the rarity can look more like it at that size.
 */
function findBadgeKind(picture: Picture, half: Picture, totals: Totals, kind: BadgeKind): Badge {
  const { width, height, pixels, deviation } = kind.half;
  const count = width * height;
  const candidates: { similarity: number; x: number; y: number }[] = [];
  for (let y = 0; y <= half.height - height; y++) {
    // Further left there is no space for stars.
    for (let x = -STARS_X / 2; x <= half.width - width; x++) {
      const contrast = contrastAt(totals, x, y, width, height);
      if (contrast < MIN_BADGE_CONTRAST) continue;
      let product = 0;
      let i = 0;
      for (let row = 0; row < height; row++) {
        const start = (y + row) * half.width + x;
        const end = start + width;
        for (let k = start; k < end; k++) product += half.pixels[k] * pixels[i++];
      }
      const similarity = Math.abs(product) / count / (contrast * deviation);
      const column = Math.floor(x / COLUMN_WIDTH);
      if (similarity > (candidates[column]?.similarity ?? MIN_CANDIDATE_SIMILARITY)) {
        candidates[column] = { similarity, x: x * 2, y: y * 2 };
      }
    }
  }
  let clear: Badge = { similarity: 0, contrast: 0, picture, x: 0, y: 0 };
  for (const candidate of candidates.filter(Boolean)) {
    for (const shape of kind.shapes) {
      for (let i = 0; i < 9; i++) {
        const x = candidate.x - 1 + (i % 3);
        const y = candidate.y - 1 + Math.floor(i / 3);
        clear = clearest(clear, { ...compare(picture, shape, x, y), picture, x, y });
      }
    }
  }
  return clear;
}

/** Adds up everything above and left of each pixel, which gives the sum of any part at once. */
function addUp({ width, height, pixels }: Picture): Totals {
  const sums = new Float64Array((width + 1) * (height + 1));
  const squares = new Float64Array(sums.length);
  for (let y = 0; y < height; y++) {
    let sum = 0;
    let square = 0;
    for (let x = 0; x < width; x++) {
      const value = pixels[y * width + x];
      sum += value;
      square += value * value;
      const i = (y + 1) * (width + 1) + x + 1;
      sums[i] = sums[i - width - 1] + sum;
      squares[i] = squares[i - width - 1] + square;
    }
  }
  return { stride: width + 1, sums, squares };
}

function contrastAt(totals: Totals, x: number, y: number, width: number, height: number): number {
  const { stride, sums, squares } = totals;
  const top = y * stride + x;
  const bottom = top + height * stride;
  const count = width * height;
  const average = (sums[bottom + width] - sums[bottom] - sums[top + width] + sums[top]) / count;
  const square =
    (squares[bottom + width] - squares[bottom] - squares[top + width] + squares[top]) / count;
  return Math.sqrt(Math.max(0, square - average * average));
}

function clearest(a: Badge, b: Badge): Badge {
  return Math.abs(b.similarity) > Math.abs(a.similarity) ? b : a;
}

/** Compares a part of the picture with a shape, regardless of brightness and contrast. */
function compare(picture: Picture, shape: Shape, left: number, top: number): Match {
  const { width, height, pixels, deviation } = shape;
  const count = width * height;
  let sum = 0;
  let sumOfSquares = 0;
  let product = 0;
  let i = 0;
  for (let y = 0; y < height; y++) {
    const start = (top + y) * picture.width + left;
    for (let x = 0; x < width; x++) {
      // Around the best place, a part may lie outside.
      const value = picture.pixels[start + x] ?? 0;
      sum += value;
      sumOfSquares += value * value;
      product += value * pixels[i++];
    }
  }
  const variance = sumOfSquares / count - (sum / count) ** 2;
  // Without any structure, only rounding errors are left.
  if (variance < 1e-3) return { similarity: 0, contrast: 0 };
  const contrast = Math.sqrt(variance);
  return { similarity: product / count / (contrast * deviation), contrast };
}

function takeColor(area: StarArea, channel: number): Picture {
  const pixels = new Float32Array(area.length / 3);
  for (let i = 0; i < pixels.length; i++) pixels[i] = area[i * 3 + channel];
  return { width: STAR_AREA_WIDTH, height: STAR_AREA_HEIGHT, pixels };
}

/** Makes a picture half as wide and high. */
function halve({ width, height, pixels }: Pixels | Picture): Picture {
  const half = new Float32Array((width * height) / 4);
  let i = 0;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const start = y * width + x;
      const below = start + width;
      half[i++] = (pixels[start] + pixels[start + 1] + pixels[below] + pixels[below + 1]) / 4;
    }
  }
  return { width: width / 2, height: height / 2, pixels: half };
}

function toBadgeKind(badges: Pixels[]): BadgeKind {
  const { width, height, pixels } = badges[0];
  const average = pixels.map(
    (_, i) => badges.reduce((sum, badge) => sum + badge.pixels[i], 0) / badges.length,
  );
  return { shapes: badges.map(toShape), half: toShape(halve({ width, height, pixels: average })) };
}

function toShape({ width, height, pixels }: Pixels | Picture): Shape {
  const values = [...pixels];
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  const centered = values.map((value) => value - average);
  const variance = centered.reduce((sum, value) => sum + value * value, 0) / values.length;
  return { width, height, pixels: centered, deviation: Math.sqrt(variance) };
}

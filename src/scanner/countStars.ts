import type { Stars } from '../cards/types.ts';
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
type Badge = Match & { color: number; picture: Picture; x: number; y: number };

/** Blue, green and red. */
const COLORS = [2, 1, 0];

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
/** How far from its usual place a mark may be, as on a tilted card. */
const MARGIN = 2;
/** How far left of the rarity the stars start. */
const STARS_WIDTH = 14;
/** The space needed to tell all marks apart, as the end of a cut off "SP" looks like a star. */
const MARKS_WIDTH = 16;

/**
 * The size of the area comes from the width of the recognized text, which is not exact, mostly
 * while the phone moves.
 */
const OTHER_SIZES = [1.1, 0.9];

/** The rarity is one or two letters in a circle, or the wider "SEC". */
const BADGES = [
  toBadgeKind([shapes.oneLetter, shapes.twoLetters]),
  toBadgeKind([shapes.threeLetters]),
];
/** What can be next to the rarity, and where it starts from there. */
const MARKS: { stars: Stars; shape: Shape; x: number; y: number }[] = [
  { stars: 1, shape: toShape(shapes.oneStar), x: -STARS_WIDTH, y: 2 },
  { stars: 2, shape: toShape(shapes.twoStars), x: -STARS_WIDTH, y: 2 },
  { stars: 'SP', shape: toShape(shapes.sp), x: -18, y: 1 },
  // Its box can be as light as the card around it, and then only the letters inside are clear.
  { stars: 'SP', shape: toShape(crop(shapes.sp, 3, 2, 14, 9)), x: -15, y: 3 },
];

/**
 * Counts the stars next to a card's rarity, or finds "SP" in their place, which mark alternate arts.
 * Returns null if that can't be told, such as for older cards, which have their rarity elsewhere, or
 * for a blurry picture.
 */
export function countStars(area: StarArea): Stars | null {
  const stars = countStarsAtSize(area);
  if (stars !== null) return stars;
  for (const size of OTHER_SIZES) {
    const mark = countStarsAtSize(resize(area, size));
    // Without a mark, it could also have found something else that looks like a rarity.
    if (mark) return mark;
  }
  return null;
}

function countStarsAtSize(area: StarArea): Stars | null {
  const badge = findBadge(area);
  if (Math.abs(badge.similarity) < MIN_BADGE_SIMILARITY) return null;

  let isEmpty = true;
  // Marks usually are clear in the same color as the rarity, but black on gold is not in blue.
  const others = COLORS.filter((color) => color !== badge.color);
  for (const color of [badge.color, ...others]) {
    const picture = color === badge.color ? badge.picture : takeColor(area, color);
    const { shape, x, y } = MARKS[0];
    const { contrast } = compare(picture, shape, badge.x + x, badge.y + y);
    if (contrast < MIN_STAR_CONTRAST * badge.contrast) continue;
    // The others are for finding marks only, as art behind an empty place can be clear in them.
    if (color === badge.color) isEmpty = false;
    const best = MARKS.map((mark) => ({ ...mark, similarity: findMark(picture, badge, mark) }));
    best.sort((a, b) => b.similarity - a.similarity);
    if (best[0].similarity >= MIN_STAR_SIMILARITY) return best[0].stars;
  }
  return isEmpty ? 0 : null;
}

/** How similar a mark is to what is next to the rarity. It can be lighter or darker than the card. */
function findMark(picture: Picture, badge: Badge, mark: (typeof MARKS)[number]): number {
  let best = 0;
  for (let y = -MARGIN; y <= MARGIN; y++) {
    for (let x = -MARGIN; x <= MARGIN; x++) {
      const match = compare(picture, mark.shape, badge.x + mark.x + x, badge.y + mark.y + y);
      best = Math.max(best, Math.abs(match.similarity));
    }
  }
  return best;
}

/**
 * Looks for the rarity everywhere, as the text's position is not exact, and in all colors, as gold
 * on white for example is clear in blue only.
 */
function findBadge(area: StarArea): Badge {
  const badges: Badge[] = [];
  for (const color of COLORS) {
    const picture = takeColor(area, color);
    const half = halve(picture);
    const totals = addUp(half);
    for (const kind of BADGES) {
      const badge = { ...findBadgeKind(picture, half, totals, kind), color };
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
function findBadgeKind(
  picture: Picture,
  half: Picture,
  totals: Totals,
  kind: BadgeKind,
): Omit<Badge, 'color'> {
  const { width, height, pixels, deviation } = kind.half;
  const count = width * height;
  const candidates: { similarity: number; x: number; y: number }[] = [];
  for (let y = 0; y <= half.height - height; y++) {
    for (let x = MARKS_WIDTH / 2; x <= half.width - width; x++) {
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
  let clear = { similarity: 0, contrast: 0, picture, x: 0, y: 0 };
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

function clearest<T extends Match>(a: T, b: T): T {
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

function takeColor(area: StarArea, color: number): Picture {
  const pixels = new Float32Array(area.length / 3);
  for (let i = 0; i < pixels.length; i++) pixels[i] = area[i * 3 + color];
  return { width: STAR_AREA_WIDTH, height: STAR_AREA_HEIGHT, pixels };
}

/** Enlarges the area around its middle, or makes it smaller, which repeats the pixels at its edges. */
function resize(area: StarArea, size: number): StarArea {
  const resized = new Uint8Array(area.length);
  const middleX = (STAR_AREA_WIDTH - 1) / 2;
  const middleY = (STAR_AREA_HEIGHT - 1) / 2;
  let i = 0;
  for (let y = 0; y < STAR_AREA_HEIGHT; y++) {
    const fromY = clamp(middleY + (y - middleY) / size, STAR_AREA_HEIGHT - 1);
    const top = Math.min(Math.floor(fromY), STAR_AREA_HEIGHT - 2);
    const down = fromY - top;
    for (let x = 0; x < STAR_AREA_WIDTH; x++) {
      const fromX = clamp(middleX + (x - middleX) / size, STAR_AREA_WIDTH - 1);
      const left = Math.min(Math.floor(fromX), STAR_AREA_WIDTH - 2);
      const right = fromX - left;
      for (let color = 0; color < 3; color++) {
        const above = (top * STAR_AREA_WIDTH + left) * 3 + color;
        const below = above + STAR_AREA_WIDTH * 3;
        resized[i++] =
          (area[above] * (1 - right) + area[above + 3] * right) * (1 - down) +
          (area[below] * (1 - right) + area[below + 3] * right) * down;
      }
    }
  }
  return resized;
}

function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 0), max);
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

function crop(from: Pixels, left: number, top: number, width: number, height: number): Pixels {
  const pixels = from.pixels.filter((_, i) => {
    const x = (i % from.width) - left;
    const y = Math.floor(i / from.width) - top;
    return x >= 0 && x < width && y >= 0 && y < height;
  });
  return { width, height, pixels };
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

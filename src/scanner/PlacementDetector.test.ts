import { PlacementDetector } from './PlacementDetector';

const CELLS = 100;
const PICTURE_MS = 100;

let detector: PlacementDetector;
let now: number;

beforeEach(() => {
  detector = new PlacementDetector();
  now = 1000;
});

/** A picture in which the first cells are bright and the rest is dark. */
const picture = (brightCells: number, brightness = 50) =>
  Array.from({ length: CELLS }, (_, cell) => brightness + (cell < brightCells ? 100 : 0));

function show(thumbnail: number[], times = 1) {
  for (let i = 0; i < times; i++) {
    now += PICTURE_MS;
    detector.update(thumbnail, now);
  }
  return detector.scene;
}

test('reports nothing before the first picture', () => {
  expect(detector.scene).toEqual({ still: null, placements: 0, arriving: null });
});

test('reports a placement once a large movement has ended', () => {
  show(picture(0), 5);
  for (const cells of [20, 40, 60]) {
    expect(show(picture(cells))).toMatchObject({
      still: { since: 1100, until: 1500 },
      placements: 0,
    });
  }
  expect(show(picture(60))).toMatchObject({ still: { since: 1100, until: 1500 }, placements: 0 });
  expect(show(picture(60), 10)).toMatchObject({
    still: { since: 1900, until: 2900 },
    placements: 1,
  });
});

test('treats a movement that pauses briefly as one', () => {
  show(picture(0), 5);
  show(picture(40));
  show(picture(40));
  show(picture(80));
  expect(show(picture(80), 5).placements).toBe(1);
});

test('counts each placement, even if the picture ends up the same', () => {
  show(picture(0), 5);
  for (let placed = 1; placed <= 3; placed++) {
    show(picture(40));
    show(picture(0));
    expect(show(picture(0), 5).placements).toBe(placed);
  }
});

test('is not held up by something small that keeps moving', () => {
  show(picture(0), 5);
  show(picture(60));
  for (let i = 0; i < 3; i++) {
    show(picture(67));
    show(picture(60));
  }
  expect(detector.scene.placements).toBe(1);
});

test('ignores small movements, however many', () => {
  show(picture(0), 5);
  for (let i = 0; i < 10; i++) {
    show(picture(20), 5);
    show(picture(0), 5);
  }
  expect(detector.scene.placements).toBe(0);
});

test('ignores the whole picture getting brighter', () => {
  show(picture(40), 5);
  expect(show(picture(40, 100), 5)).toMatchObject({
    still: { since: 1100, until: 2000 },
    placements: 0,
  });
});

test('skips pictures that follow too quickly to compare', () => {
  show(picture(0), 5);
  detector.update(picture(80), now + 10);
  expect(show(picture(0), 5).placements).toBe(0);
});

test('reports something large arriving, and since when it seems to have stopped', () => {
  show(picture(0), 5);
  expect(show(picture(30)).arriving).toBeNull();
  expect(show(picture(60)).arriving).toEqual({ quietSince: null });
  expect(show(picture(60)).arriving).toEqual({ quietSince: now });
  expect(show(picture(60), 2)).toMatchObject({ placements: 1, arriving: null });
});

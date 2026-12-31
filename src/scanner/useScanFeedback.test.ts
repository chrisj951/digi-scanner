import { act, renderHook } from '@testing-library/react-native';

import { useScanFeedback } from './useScanFeedback';

const still = [0, 0, 0, 0];
const moved = [0, 0, 0, 200];

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

async function start() {
  const { result, rerender, unmount } = await renderHook(
    ({ scanCount }: { scanCount: number }) => useScanFeedback(scanCount),
    { initialProps: { scanCount: 0 } },
  );
  return {
    unmount,
    isScanned: () => result.current.isScanned,
    scan: async (scanCount: number) => rerender({ scanCount }),
    /** A picture 100 ms after the one before. */
    see: async (thumbnail: number[]) => {
      await wait(100);
      await act(async () => result.current.handleThumbnail(thumbnail));
    },
  };
}

test('is on from a scan until the picture moves, and then waits for the next scan', async () => {
  const { isScanned, scan, see } = await start();
  await see(still);
  expect(isScanned()).toBe(false);
  for (let i = 0; i < 3; i++) await see(still);
  await scan(1);
  await wait(0);
  expect(isScanned()).toBe(true);
  await see(still);
  expect(isScanned()).toBe(true);

  await see(moved);
  expect(isScanned()).toBe(false);
  for (let i = 0; i < 5; i++) await see(moved);
  expect(isScanned()).toBe(false);
  await scan(2);
  await wait(0);
  expect(isScanned()).toBe(true);
});

test('stays on while a card that was scanned early is still settling', async () => {
  const { isScanned, scan, see } = await start();
  for (let i = 0; i < 4; i++) await see(still);
  await see(
    moved
      .map((value) => value + 100)
      .with(0, 0)
      .with(1, 0),
  );
  await see(still.with(0, 200).with(1, 200));
  await scan(1);
  await wait(0);
  await see(moved);
  expect(isScanned()).toBe(true);
  for (let i = 0; i < 4; i++) await see(moved);
  expect(isScanned()).toBe(true);
  await see(still);
  expect(isScanned()).toBe(false);
});

test('goes off for a moment between scans without movement', async () => {
  const { isScanned, scan } = await start();
  await scan(1);
  await wait(0);
  await scan(2);
  expect(isScanned()).toBe(false);
  await wait(99);
  expect(isScanned()).toBe(false);
  await wait(1);
  expect(isScanned()).toBe(true);
});

test('stays off for a moment when a scan follows a movement at once', async () => {
  const { isScanned, scan, see } = await start();
  for (let i = 0; i < 4; i++) await see(still);
  await scan(1);
  await wait(0);
  await see(moved);
  await wait(40);
  await scan(2);
  await wait(59);
  expect(isScanned()).toBe(false);
  await wait(1);
  expect(isScanned()).toBe(true);
});

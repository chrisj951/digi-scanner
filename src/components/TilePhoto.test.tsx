import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { findLoadedPhoto, loadCardPhoto, type LoadedPhoto } from '../cards/preloadCardPhotos';
import { TilePhoto } from './TilePhoto';

jest.mock('../cards/preloadCardPhotos', () => ({
  findLoadedPhoto: jest.fn(),
  loadCardPhoto: jest.fn(),
}));

const URL = 'https://cards.test/BT1-010.png';
const NEW = { url: URL, wasCached: false };
const CACHED = { url: URL, wasCached: true };
let finish: (photo: LoadedPhoto | null) => void;
beforeEach(() => {
  jest.mocked(findLoadedPhoto).mockReturnValue(undefined);
  jest.mocked(loadCardPhoto).mockReturnValue(new Promise((resolve) => (finish = resolve)));
});

const photos = () => screen.container.queryAll(({ type }) => type === 'Image');

test('shows the image in every copy once it is downloaded', async () => {
  await render(
    <>
      {[1, 2, 3, 4].map((copy) => (
        <TilePhoto key={copy} photoId="BT1-010" />
      ))}
    </>,
  );
  expect(photos()).toHaveLength(0);
  await act(async () => finish(NEW));
  expect(photos()).toHaveLength(4);
  expect(photos()[0]).toHaveProp('source', { uri: URL });
});

test('fades in new images only', async () => {
  await render(<TilePhoto photoId="BT1-010" />);
  await act(async () => finish(NEW));
  expect(photos()[0].props.fadeDuration).toBeUndefined();
  await screen.unmount();

  jest.mocked(loadCardPhoto).mockResolvedValue(CACHED);
  await render(<TilePhoto photoId="BT1-010" />);
  expect(photos()[0]).toHaveProp('fadeDuration', 0);
});

test('shows an image that was loaded before right away', async () => {
  jest.mocked(findLoadedPhoto).mockReturnValue(NEW);
  jest.mocked(loadCardPhoto).mockClear();
  await render(<TilePhoto photoId="BT1-010" />);
  expect(photos()[0]).toHaveProp('source', { uri: URL });
  expect(photos()[0]).toHaveProp('fadeDuration', 0);
  expect(loadCardPhoto).not.toHaveBeenCalled();
});

test('shows nothing when there is no image', async () => {
  await render(<TilePhoto photoId="BT1-010" />);
  await act(async () => finish(null));
  expect(photos()).toHaveLength(0);
});

test('tries a few times to show a downloaded image', async () => {
  await render(<TilePhoto photoId="BT1-010" />);
  await act(async () => finish(NEW));
  for (let attempt = 1; attempt <= 3; attempt++) {
    expect(photos()).toHaveLength(1);
    await fireEvent(photos()[0], 'error');
  }
  expect(photos()).toHaveLength(0);
});

describe('tells when it is settled', () => {
  const onSettled = jest.fn();
  beforeEach(() => onSettled.mockClear());

  test('once the image is shown', async () => {
    await render(<TilePhoto photoId="BT1-010" onSettled={onSettled} />);
    await act(async () => finish(NEW));
    expect(onSettled).not.toHaveBeenCalled();
    await fireEvent(photos()[0], 'load');
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  test('once it is clear that there is none', async () => {
    await render(<TilePhoto photoId="BT1-010" onSettled={onSettled} />);
    await act(async () => finish(null));
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  test('once showing the image failed for good', async () => {
    await render(<TilePhoto photoId="BT1-010" onSettled={onSettled} />);
    await act(async () => finish(NEW));
    for (let attempt = 1; attempt <= 3; attempt++) {
      expect(onSettled).not.toHaveBeenCalled();
      await fireEvent(photos()[0], 'error');
    }
    expect(onSettled).toHaveBeenCalledTimes(1);
  });
});

test('may be gone before the image is downloaded', async () => {
  await render(<TilePhoto photoId="BT1-010" />);
  await screen.unmount();
  await act(async () => finish(NEW));
});

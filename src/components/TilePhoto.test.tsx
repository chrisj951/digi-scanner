import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { loadCardPhoto } from '../cards/preloadCardPhotos';
import { TilePhoto } from './TilePhoto';

jest.mock('../cards/preloadCardPhotos', () => ({ loadCardPhoto: jest.fn() }));

let finish: (isLoaded: boolean) => void;
beforeEach(() => {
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
  await act(async () => finish(true));
  expect(photos()).toHaveLength(4);
});

test('shows nothing when there is no image', async () => {
  await render(<TilePhoto photoId="BT1-010" />);
  await act(async () => finish(false));
  expect(photos()).toHaveLength(0);
});

test('tries a few times to show a downloaded image', async () => {
  await render(<TilePhoto photoId="BT1-010" />);
  await act(async () => finish(true));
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
    await act(async () => finish(true));
    expect(onSettled).not.toHaveBeenCalled();
    await fireEvent(photos()[0], 'load');
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  test('once it is clear that there is none', async () => {
    await render(<TilePhoto photoId="BT1-010" onSettled={onSettled} />);
    await act(async () => finish(false));
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  test('once showing the image failed for good', async () => {
    await render(<TilePhoto photoId="BT1-010" onSettled={onSettled} />);
    await act(async () => finish(true));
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
  await act(async () => finish(true));
});

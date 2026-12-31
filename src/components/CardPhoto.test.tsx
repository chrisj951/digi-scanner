import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Image, ScrollView } from 'react-native';

import { findArts, findSavedArts } from '../cards/cardArts';
import { officialPhotos } from '../cards/officialPhotos';
import { loadCardPhoto } from '../cards/preloadCardPhotos';
import { PHOTO_SOURCES } from '../cards/sourceOrder';
import { CardPhoto } from './CardPhoto';

jest.mock('../cards/tcgplayerArtNames.json', () => ({ 'BT1-011': { 0: 'Agumon Expert' } }));
jest.mock('../cards/cardArts', () => ({ findArts: jest.fn(), findSavedArts: jest.fn() }));

PHOTO_SOURCES.splice(0, Infinity, officialPhotos); // Tests add a second one where they need it.
const { scrollTo } = ScrollView.prototype;
const urlOf = (photoId: string) =>
  `https://world.digimoncard.com/images/cardlist/card/${photoId}.png`;
const photo = (name: string) => screen.queryByRole('image', { name: `Image of ${name}` });
const button = (name: string) => screen.getByRole('button', { name });
const swipeTo = (index: number) =>
  fireEvent.scroll(screen.getByTestId('arts'), {
    nativeEvent: { contentOffset: { x: index * 300, y: 0 } },
  });
const show = async (stars?: number) => {
  await render(<CardPhoto card={{ number: 'BT1-010', stars }} />);
  await fireEvent(screen.getByTestId('arts'), 'layout', {
    nativeEvent: { layout: { width: 300 } },
  });
};

beforeEach(() => {
  jest.mocked(findArts).mockReset().mockResolvedValue([0]);
  jest.mocked(findSavedArts).mockReset().mockResolvedValue(null);
});

test('loads the image of a card with one art', async () => {
  await show();
  expect(photo('BT1-010')).toHaveProp('source', { uri: urlOf('BT1-010') });
  expect(screen.getByText('Normal art')).toBeOnTheScreen();
  expect(button('Previous art')).toBeDisabled();
  expect(button('Next art')).toBeDisabled();
});

test('fades in the image only if it was not loaded before', async () => {
  await show();
  expect(photo('BT1-010')!.props.fadeDuration).toBeUndefined();
  await screen.unmount();

  jest.spyOn(Image, 'prefetch').mockResolvedValue(true);
  await loadCardPhoto('BT1-010');
  await show();
  expect(photo('BT1-010')).toHaveProp('fadeDuration', 0);
});

test('has disabled buttons while the arts are loading', async () => {
  let finish: (arts: number[]) => void;
  jest.mocked(findArts).mockReturnValue(new Promise((resolve) => (finish = resolve)));
  const swap = { label: 'Use this art', onSwap: jest.fn() };
  await render(<CardPhoto card={{ number: 'BT1-010', stars: 1 }} swaps={[swap]} />);
  expect(screen.getByText('Loading')).toBeOnTheScreen();
  expect(screen.queryByText('Alternate art 1')).toBeNull();
  for (const name of ['Previous art', 'Next art', 'Use this art']) {
    expect(button(name)).toBeDisabled();
  }
  await act(async () => finish([0, 1]));
  expect(screen.queryByText('Loading')).toBeNull();
  expect(screen.getByText('Alternate art 1')).toBeOnTheScreen();
  expect(button('Previous art')).toBeEnabled();
});

test('can be swiped through the saved arts while new ones are looked up', async () => {
  let finish: (arts: number[]) => void;
  jest.mocked(findSavedArts).mockResolvedValue([0, 1]);
  jest.mocked(findArts).mockReturnValue(new Promise((resolve) => (finish = resolve)));
  await show();
  expect(screen.queryByText('Loading')).toBeNull();
  expect(button('Next art')).toBeEnabled();
  await swipeTo(1);
  expect(screen.getByText('Alternate art 1')).toBeOnTheScreen();
  expect(button('Next art')).toBeDisabled();
  await act(async () => finish([0, 2])); // The art on screen stays, even if it is gone.
  expect(screen.getByText('Alternate art 1')).toBeOnTheScreen();
  expect(button('Next art')).toBeEnabled();
});

test('starts over at the same art when others are found before it', async () => {
  let finish: (arts: number[]) => void;
  jest.mocked(findArts).mockReturnValue(new Promise((resolve) => (finish = resolve)));
  await show(1);
  await act(async () => finish([0, 1, 2]));
  const arts = () => screen.getByTestId('arts');
  expect(arts()).toHaveProp('contentOffset', { x: 300, y: 0 });
  // Together with this, Android sometimes went one art too far.
  expect(arts().props.maintainVisibleContentPosition).toBeUndefined();
  expect(screen.getByText('Alternate art 1')).toBeOnTheScreen();
  await swipeTo(2); // Must not move the pages while they are swiped.
  expect(arts()).toHaveProp('contentOffset', { x: 300, y: 0 });
});

test('starts at the opened art when the arts are found before the first layout', async () => {
  jest.mocked(findArts).mockResolvedValue([0, 1, 2]);
  await show(1);
  // Android ignores a `scrollTo` that comes before the pages have a width.
  expect(screen.getByTestId('arts')).toHaveProp('contentOffset', { x: 300, y: 0 });
});

test('explains when there is no image', async () => {
  await show();
  await fireEvent(photo('BT1-010')!, 'error');
  expect(photo('BT1-010')).toBeNull();
  expect(screen.getByText(/No image to show/)).toBeOnTheScreen();
  expect(button('Next art')).toBeDisabled();
});

test('says that there is no image only once all sources were asked', async () => {
  let finish: (arts: number[]) => void;
  jest.mocked(findArts).mockReturnValue(new Promise((resolve) => (finish = resolve)));
  await show();
  await fireEvent(photo('BT1-010')!, 'error');
  expect(screen.queryByText(/No image to show/)).toBeNull();
  await act(async () => finish([0]));
  expect(screen.getByText(/No image to show/)).toBeOnTheScreen();
});

test('tries the next source before it says that there is no image', async () => {
  PHOTO_SOURCES.push({
    urlOf: (photoId) => `https://second.test/${photoId}`,
    findArts: async () => [],
  });
  await show();
  await fireEvent(photo('BT1-010')!, 'error');
  expect(photo('BT1-010')).toHaveProp('source', { uri: 'https://second.test/BT1-010' });
  await fireEvent(photo('BT1-010')!, 'error');
  expect(screen.getByText(/No image to show/)).toBeOnTheScreen();
  PHOTO_SOURCES.pop();
});

test('names the art like TCGplayer if that is known', async () => {
  await render(<CardPhoto card={{ number: 'BT1-011' }} />);
  expect(screen.getByText('Agumon Expert')).toBeOnTheScreen();
});

test('shows the alternate art of a card with stars, also if no arts are found', async () => {
  await show(1);
  expect(photo('BT1-010 ★')).toHaveProp('source', { uri: urlOf('BT1-010_P1') });
  expect(screen.getByText('Alternate art 1')).toBeOnTheScreen();
});

describe('a card with several arts', () => {
  beforeEach(() => {
    jest.mocked(findArts).mockResolvedValue([0, 1, 2, 3]);
  });

  test('can be swiped through, and loads only the arts next to the one shown', async () => {
    await show();
    expect(screen.getByText('Normal art')).toBeOnTheScreen();
    expect(photo('BT1-010, alternate art 1')).toHaveProp('source', { uri: urlOf('BT1-010_P1') });
    expect(photo('BT1-010, alternate art 2')).toBeNull();
    await swipeTo(1);
    expect(screen.getByText('Alternate art 1')).toBeOnTheScreen();
    expect(photo('BT1-010, alternate art 2')).toBeOnTheScreen();
    await swipeTo(9); // Can't be, but must not break anything.
    expect(screen.getByText('Alternate art 1')).toBeOnTheScreen();
  });

  test('has buttons that go to the previous and next art', async () => {
    await show();
    expect(button('Previous art')).toBeDisabled();
    await fireEvent.press(button('Next art'));
    expect(scrollTo).toHaveBeenLastCalledWith({ x: 300, animated: true });
    await swipeTo(3);
    expect(button('Next art')).toBeDisabled();
    await fireEvent.press(button('Previous art'));
    expect(scrollTo).toHaveBeenLastCalledWith({ x: 600, animated: true });
  });

  test('stays at the opened art when the others are found', async () => {
    await show(2);
    expect(screen.getByText('Alternate art 2')).toBeOnTheScreen();
    await fireEvent(screen.getByTestId('arts'), 'contentSizeChange', 1200, 400);
    expect(scrollTo).toHaveBeenLastCalledWith({ x: 600, animated: false });
    expect(photo('BT1-010, alternate art 1')).toBeOnTheScreen();
  });

  test('says which art has no image, and still shows the others', async () => {
    await show();
    await fireEvent(photo('BT1-010')!, 'error');
    expect(screen.getByText(/No image to show/)).toBeOnTheScreen();
    expect(photo('BT1-010, alternate art 1')).toBeOnTheScreen();
  });
});

test('names arts by their own number if some are missing', async () => {
  jest.mocked(findArts).mockResolvedValue([0, 1, 2, 4]);
  await show();
  await swipeTo(3);
  expect(screen.getByText('Alternate art 4')).toBeOnTheScreen();
  expect(photo('BT1-010, alternate art 4')).toHaveProp('source', { uri: urlOf('BT1-010_P4') });
});

test('ignores arts that are found after the card was closed', async () => {
  let finish: (arts: number[]) => void;
  jest.mocked(findArts).mockReturnValue(new Promise((resolve) => (finish = resolve)));
  await show();
  await screen.unmount();
  await act(async () => finish([0, 1]));
  expect(screen.queryByRole('image')).toBeNull();
});

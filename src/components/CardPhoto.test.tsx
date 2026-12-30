import { fireEvent, render, screen } from '@testing-library/react-native';

import { CardPhoto } from './CardPhoto';

const photo = () => screen.queryByRole('image', { name: 'Image of BT1-010' });

test('loads the image of the card', async () => {
  await render(<CardPhoto card={{ number: 'BT1-010' }} />);
  expect(photo()).toHaveProp('source', {
    uri: 'https://world.digimoncard.com/images/cardlist/card/BT1-010.png',
  });
});

test('explains when there is no image', async () => {
  await render(<CardPhoto card={{ number: 'BT1-010' }} />);
  await fireEvent(photo()!, 'error');
  expect(photo()).toBeNull();
  expect(screen.getByText(/No image to show/)).toBeOnTheScreen();
});

test('shows the alternate art of a card with stars', async () => {
  await render(<CardPhoto card={{ number: 'BT17-102', stars: 1 }} />);
  expect(screen.getByLabelText('Image of BT17-102 ★')).toHaveProp('source', {
    uri: 'https://world.digimoncard.com/images/cardlist/card/BT17-102_P1.png',
  });
});

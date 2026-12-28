import { fireEvent, render, screen } from '@testing-library/react-native';

import { CardPhoto } from './CardPhoto';

const photo = () => screen.queryByRole('image', { name: 'Picture of BT1-010' });

test('loads the picture of the card', async () => {
  await render(<CardPhoto number="BT1-010" />);
  expect(photo()).toHaveProp('source', {
    uri: 'https://world.digimoncard.com/images/cardlist/card/BT1-010.png',
  });
});

test('explains when there is no picture', async () => {
  await render(<CardPhoto number="BT1-010" />);
  await fireEvent(photo()!, 'error');
  expect(photo()).toBeNull();
  expect(screen.getByText(/No picture to show/)).toBeOnTheScreen();
});

import { render, screen } from '@testing-library/react-native';

import { IdentifiedCard } from './IdentifiedCard';

test('shows the name and number of a card', async () => {
  await render(<IdentifiedCard card={{ number: 'BT1-010', name: 'Agumon' }} />);
  expect(screen.getByText('Agumon')).toBeOnTheScreen();
  expect(screen.getByText('BT1-010')).toBeOnTheScreen();
});

test('shows a hint when there is no card', async () => {
  await render(<IdentifiedCard card={null} />);
  expect(screen.getByText('Point the camera at a card number')).toBeOnTheScreen();
});

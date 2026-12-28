import { render, screen } from '@testing-library/react-native';

import { IdentifiedCard } from './IdentifiedCard';

test('shows the card and how many were scanned', async () => {
  await render(<IdentifiedCard card={{ number: 'BT1-010', name: 'Agumon' }} scanCount={3} />);
  expect(screen.getByText('Agumon')).toBeOnTheScreen();
  expect(screen.getByText('BT1-010')).toBeOnTheScreen();
  expect(screen.getByLabelText('3 scanned')).toBeOnTheScreen();
});

test('keeps showing the count when there is no card', async () => {
  await render(<IdentifiedCard card={null} scanCount={3} />);
  expect(screen.getByText('Point the camera at a card number')).toBeOnTheScreen();
  expect(screen.getByLabelText('3 scanned')).toBeOnTheScreen();
});

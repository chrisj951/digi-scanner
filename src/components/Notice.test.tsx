import { fireEvent, render, screen } from '@testing-library/react-native';

import { Notice } from './Notice';

test('shows a message without a button', async () => {
  await render(<Notice message="Loading" />);
  expect(screen.getByText('Loading')).toBeOnTheScreen();
  expect(screen.queryByRole('button')).toBeNull();
});

test('runs its action when pressed', async () => {
  const onPress = jest.fn();
  await render(<Notice message="Failed" action={{ label: 'Try again', onPress }} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

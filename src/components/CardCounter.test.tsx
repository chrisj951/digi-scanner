import { fireEvent, render, screen } from '@testing-library/react-native';

import { CardCounter } from './CardCounter';

const agumon = { number: 'BT1-010', name: 'Agumon' };
const onAdd = jest.fn();
const onRemove = jest.fn();
const addButton = () => screen.getByRole('button', { name: 'Add one Agumon' });
const removeButton = () => screen.getByRole('button', { name: 'Remove one Agumon' });

beforeEach(() => jest.clearAllMocks());

test('shows the card and its count, and changes it', async () => {
  await render(<CardCounter card={agumon} count={3} onAdd={onAdd} onRemove={onRemove} />);
  expect(screen.getByText('Agumon')).toBeOnTheScreen();
  expect(screen.getByText('BT1-010')).toBeOnTheScreen();
  expect(screen.getByLabelText('3 of Agumon')).toBeOnTheScreen();

  await fireEvent.press(addButton());
  expect(onAdd).toHaveBeenCalledTimes(1);
  expect(onRemove).not.toHaveBeenCalled();
  await fireEvent.press(removeButton());
  expect(onRemove).toHaveBeenCalledTimes(1);
});

test('cannot go below zero', async () => {
  await render(<CardCounter card={agumon} count={0} onAdd={onAdd} onRemove={onRemove} />);
  expect(removeButton()).toBeDisabled();
  expect(addButton()).toBeEnabled();
});

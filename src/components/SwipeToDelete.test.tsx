import { act, render } from '@testing-library/react-native';
import { Text } from 'react-native';
import 'react-native-gesture-handler/jestSetup'; // Must come before the library itself.
import { GestureHandlerRootView, State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';

import { SwipeToDelete } from './SwipeToDelete';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));

const onSwipe = jest.fn();

beforeEach(async () => {
  onSwipe.mockClear();
  await render(
    <GestureHandlerRootView>
      <SwipeToDelete testID="row" onSwipe={onSwipe}>
        <Text>Box 1</Text>
      </SwipeToDelete>
    </GestureHandlerRootView>,
  );
});

const swipe = (translationX: number, state: State = State.END) =>
  act(async () =>
    fireGestureHandler(getByGestureTestId('row'), [
      { state: State.BEGAN, translationX: 0 },
      { state: State.ACTIVE, translationX: 0 },
      { state: State.ACTIVE, translationX },
      { state, translationX },
    ]),
  );

test.each([-112, 112])('is swiped once the whole action shows (%d)', async (translationX) => {
  await swipe(translationX);
  expect(onSwipe).toHaveBeenCalledTimes(1);
});

test.each([-111, 111])('slides back if it is let go before that (%d)', async (translationX) => {
  await swipe(translationX);
  expect(onSwipe).not.toHaveBeenCalled();
});

test('is not swiped if something else takes over the touch', async () => {
  await swipe(200, State.CANCELLED);
  expect(onSwipe).not.toHaveBeenCalled();
});

test('leaves a finger that moves up or down to the list', () => {
  const { config } = getByGestureTestId('row') as unknown as { config: object };
  expect(config).toMatchObject({ failOffsetYStart: -10, failOffsetYEnd: 10 });
});

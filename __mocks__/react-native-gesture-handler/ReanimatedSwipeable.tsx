import { useImperativeHandle, type ReactNode } from 'react';
import { View } from 'react-native';
import type { SwipeableProps } from 'react-native-gesture-handler/ReanimatedSwipeable';

export const close = jest.fn();

/** The swipe itself runs on the native side, so tests only tell that the row was swiped open. */
export default function Swipeable({
  ref,
  renderLeftActions,
  renderRightActions,
  children,
  ...props
}: SwipeableProps) {
  useImperativeHandle(ref, () => ({ close }) as never);
  return (
    <View {...(props as object)}>
      {(renderLeftActions as () => ReactNode)()}
      {(renderRightActions as () => ReactNode)()}
      {children}
    </View>
  );
}

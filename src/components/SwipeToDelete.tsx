import { useRef, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

import { isWindowsApp } from '../platform/isWindowsApp.ts';

type Props = {
  children: ReactNode;
  /** Must ask before it deletes anything, as a swipe is easily made by accident. */
  onSwipe: () => void;
};

const ACTION_WIDTH = 112;

/**
 * How far a finger moves sideways before the row follows. The default of 10 is reached before the
 * list starts to scroll if the finger moves slightly askew, and the row then takes over the scroll.
 */
const DRAG_OFFSET = 30;

/**
 * A row that can be swiped to either side to delete it. It slides back by itself, so that it is in
 * place if the user cancels. Screen readers and mice can't swipe, so offer the same in a menu.
 */
export function SwipeToDelete({ children, onSwipe }: Props) {
  const swipeable = useRef<SwipeableMethods>(null);
  return (
    <Swipeable
      ref={swipeable}
      enabled={!isWindowsApp}
      dragOffsetFromLeft={DRAG_OFFSET}
      dragOffsetFromRight={-DRAG_OFFSET}
      // The default is half of it, which a short flick reaches, as its speed counts too.
      leftThreshold={ACTION_WIDTH}
      rightThreshold={ACTION_WIDTH}
      overshootLeft={false}
      overshootRight={false}
      renderLeftActions={renderAction}
      renderRightActions={renderAction}
      onSwipeableWillOpen={() => {
        swipeable.current?.close();
        onSwipe();
      }}
      childrenContainerStyle={styles.row}
    >
      {children}
    </Swipeable>
  );
}

const renderAction = () => (
  <View aria-hidden style={styles.action}>
    <Text style={styles.label}>Delete</Text>
  </View>
);

const styles = StyleSheet.create({
  // Hides the action until the row is moved.
  row: { backgroundColor: '#10141c' },
  action: {
    width: ACTION_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ff9a8a',
  },
  label: { color: '#10141c', fontSize: 16, fontWeight: '600' },
});

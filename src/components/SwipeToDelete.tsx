import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { isWindowsApp } from '../platform/isWindowsApp.ts';

type Props = {
  children: ReactNode;
  /** Must ask before it deletes anything, as a swipe is easily made by accident. */
  onSwipe: () => void;
  testID?: string;
};

const ACTION_WIDTH = 112;

/** How far a finger moves sideways before the row follows. */
const DRAG_OFFSET = 30;

/**
 * A finger that moves this far up or down first is scrolling, so it can't swipe until it is lifted.
 * `ReanimatedSwipeable` has no such limit: it can still take over once the list is scrolling.
 */
const SCROLL_OFFSET = 10;

/**
 * A row that can be swiped to either side to delete it. It slides back by itself, so that it is in
 * place if the user cancels. Screen readers and mice can't swipe, so offer the same in a menu.
 */
export function SwipeToDelete({ children, onSwipe, testID }: Props) {
  const offset = useSharedValue(0);
  const gesture = usePanGesture({
    testID,
    enabled: !isWindowsApp,
    activeOffsetX: [-DRAG_OFFSET, DRAG_OFFSET],
    failOffsetY: [-SCROLL_OFFSET, SCROLL_OFFSET],
    onUpdate: ({ translationX }) => {
      'worklet';
      offset.set(Math.max(-ACTION_WIDTH, Math.min(ACTION_WIDTH, translationX)));
    },
    onDeactivate: ({ translationX, canceled }) => {
      'worklet';
      offset.set(withTiming(0));
      if (!canceled && Math.abs(translationX) >= ACTION_WIDTH) scheduleOnRN(onSwipe);
    },
  });
  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: offset.get() }] }));
  // Otherwise its color could shine through at the edges of a row that is in place.
  const actionsStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.abs(offset.get())) }));

  return (
    <GestureDetector gesture={gesture} touchAction="pan-y">
      <View style={styles.container}>
        <Animated.View aria-hidden style={[styles.actions, actionsStyle]}>
          <Text style={styles.label}>Delete</Text>
          <Text style={styles.label}>Delete</Text>
        </Animated.View>
        <Animated.View style={[styles.row, rowStyle]}>{children}</Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: { overflow: 'hidden' },
  // Hides the actions until the row is moved.
  row: { backgroundColor: '#10141c' },
  actions: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ff9a8a',
  },
  label: {
    width: ACTION_WIDTH,
    color: '#10141c',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});

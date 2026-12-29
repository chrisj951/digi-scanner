import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Panel at the bottom of a screen, below its content and clear of the system navigation. */
export function BottomBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.bar, { paddingBottom: insets.bottom + 20 }]}>{children}</View>;
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 110,
    paddingTop: 20,
    paddingHorizontal: 20,
    backgroundColor: '#10141c',
  },
});

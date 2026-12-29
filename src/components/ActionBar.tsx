import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = {
  children: ReactNode;
  /** The tab bar already keeps clear of the system navigation. */
  isAboveTabs?: boolean;
};

/** Buttons below a list, clear of the system navigation. */
export function ActionBar({ children, isAboveTabs = false }: Props) {
  const insets = useSafeAreaInsets();
  const paddingBottom = 16 + (isAboveTabs ? 0 : insets.bottom);
  return <View style={[styles.bar, { paddingBottom }]}>{children}</View>;
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#2a3242',
  },
});

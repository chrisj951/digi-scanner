import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type MenuItem = { label: string; onPress: () => void; isDestructive?: boolean };

/** A point in the window. */
export type Point = { x: number; y: number };

type Props = {
  isOpen: boolean;
  items: MenuItem[];
  onClose: () => void;
  /** Where to open the menu. Without it, it drops down from the right of the top bar. */
  anchor?: Point;
};

const MENU_WIDTH = 220;
const MARGIN = 8;

/** A menu that floats above the screen. */
export function FlyoutMenu({ isOpen, items, onClose, anchor }: Props) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();

  function position() {
    if (!anchor) return { top: insets.top + MARGIN, right: insets.right + MARGIN };
    const left = Math.max(MARGIN, Math.min(anchor.x, window.width - MENU_WIDTH - MARGIN));
    // Opens towards the larger part of the screen, so that all items fit.
    return anchor.y < window.height / 2
      ? { top: anchor.y, left }
      : { bottom: window.height - anchor.y, left };
  }

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close menu"
        onPress={onClose}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.menu, position()]}>
        {items.map(({ label, onPress, isDestructive }) => (
          <TouchableOpacity
            key={label}
            accessibilityRole="button"
            onPress={() => {
              onClose();
              onPress();
            }}
            style={styles.item}
          >
            <Text style={[styles.label, isDestructive && styles.destructive]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: 'absolute',
    width: MENU_WIDTH,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3242',
    backgroundColor: '#1a202c',
    elevation: 8,
  },
  item: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 20 },
  label: { color: '#ffffff', fontSize: 16 },
  destructive: { color: '#ff9a8a' },
});

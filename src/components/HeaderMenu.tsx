import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type MenuItem = { label: string; onPress: () => void; isDestructive?: boolean };

type Props = { isOpen: boolean; items: MenuItem[]; onClose: () => void };

/** A menu that drops down from the right of the bar at the top of a screen. */
export function HeaderMenu({ isOpen, items, onClose }: Props) {
  const insets = useSafeAreaInsets();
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
      <View style={[styles.menu, { top: insets.top + 8, right: insets.right + 8 }]}>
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
    minWidth: 200,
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

import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from './Button';
import { ListRow } from './ListRow';

export type Choice = {
  key: string;
  title: string;
  detail?: string;
  note?: string;
  onPress: () => void;
};

type Props = {
  title: string;
  message: string;
  choices: Choice[];
  /** Called before the choice, and when none is made. */
  onClose: () => void;
};

/** Asks to choose one of several things, or to cancel. */
export function ChoiceDialog({ title, message, choices, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const padding = { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 };
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, padding]}>
        <View style={styles.dialog}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          <Text style={styles.message}>{message}</Text>
          <ScrollView style={styles.choices}>
            {choices.map(({ key, title, detail = '', note, onPress }) => (
              <ListRow
                key={key}
                title={title}
                detail={detail}
                note={note}
                onPress={() => {
                  onClose();
                  onPress();
                }}
              />
            ))}
          </ScrollView>
          <Button label="Cancel" variant="secondary" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  dialog: {
    flexShrink: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    padding: 20,
    gap: 8,
    borderRadius: 12,
    backgroundColor: '#1a202c',
  },
  title: { color: '#ffffff', fontSize: 20, fontWeight: '600' },
  message: { color: '#b8c0cc', fontSize: 16 },
  choices: { flexGrow: 0, flexShrink: 1, marginBottom: 8 },
});

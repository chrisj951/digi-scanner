import { StyleSheet, Text, TouchableOpacity } from 'react-native';

import type { Point } from './FlyoutMenu';

type Props = {
  title: string;
  detail: string;
  onPress: () => void;
  /** Receives where the row was pressed, to open a menu there. */
  onLongPress?: (point: Point) => void;
};

/** A row that opens something. */
export function ListRow({ title, detail, onPress, onLongPress }: Props) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      onLongPress={
        onLongPress &&
        (({ nativeEvent }) => onLongPress({ x: nativeEvent.pageX, y: nativeEvent.pageY }))
      }
      style={styles.row}
    >
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.detail}>{detail}</Text>
      <Text style={styles.arrow}>›</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#2a3242',
  },
  title: { flex: 1, color: '#ffffff', fontSize: 18 },
  detail: { color: '#ffb545', fontSize: 16, fontVariant: ['tabular-nums'] },
  arrow: { color: '#b8c0cc', fontSize: 22 },
});

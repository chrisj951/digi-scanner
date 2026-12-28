import { StyleSheet, Text, TouchableOpacity } from 'react-native';

type Props = { title: string; detail: string; onPress: () => void };

/** A row that opens something. */
export function ListRow({ title, detail, onPress }: Props) {
  return (
    <TouchableOpacity accessibilityRole="button" onPress={onPress} style={styles.row}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.detail}>{detail}</Text>
      <Text style={styles.arrow}>
        ›
      </Text>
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

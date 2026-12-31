import { StyleSheet, Text, View } from 'react-native';

import { formatCards } from './formatCount.ts';

export type Bar = { label: string; count: number; color?: string };

type Props = {
  title: string;
  /** Explains what is counted, if the title does not. */
  note?: string;
  bars: Bar[];
};

/** Compares numbers of cards, with one horizontal bar for each. */
export function BarChart({ title, note, bars }: Props) {
  const max = Math.max(...bars.map(({ count }) => count));
  return (
    <View style={styles.chart}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {note && <Text style={styles.note}>{note}</Text>}
      {bars.map(({ label, count, color = '#ffb545' }) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${label}: ${formatCards(count)}`}
          style={styles.row}
        >
          <Text style={styles.label}>{label}</Text>
          <View style={styles.track}>
            {count > 0 && (
              <View style={[styles.bar, { flex: count / max, backgroundColor: color }]} />
            )}
            <Text style={styles.count}>{count}</Text>
            <View style={{ flex: 1 - count / max }} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: 6 },
  title: { color: '#ffb545', fontSize: 16, fontWeight: '600' },
  note: { color: '#b8c0cc', fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { width: 80, color: '#b8c0cc', fontSize: 16 },
  track: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  bar: { height: 14, marginRight: 8, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  count: { minWidth: 24, color: '#ffffff', fontSize: 16, fontVariant: ['tabular-nums'] },
});
